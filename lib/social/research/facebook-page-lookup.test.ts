import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  connection: vi.fn(),
  request: vi.fn(),
  limit: vi.fn(),
  open: vi.fn(),
}));
vi.mock("@/db/repositories/social-research.repository", () => ({
  getResearchConnection: m.connection,
}));
vi.mock("@/lib/env/server", () => ({
  getPublishingEnvironment: () => ({
    FACEBOOK_GRAPH_API_VERSION: "v25.0",
    PLATFORM_TOKEN_ENCRYPTION_KEY: "test",
  }),
}));
vi.mock("@/lib/rate-limit/enforce-rate-limit", () => ({
  enforceRateLimit: m.limit,
}));
vi.mock("./meta-client", () => ({ metaResearchRequest: m.request }));
vi.mock("./secrets", () => ({ openResearchToken: m.open }));
import { findFacebookResearchPages } from "./facebook-page-lookup";
beforeEach(() => {
  vi.clearAllMocks();
  m.connection.mockResolvedValue({
    accessTokenSealed: "sealed",
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60000),
  });
  m.open.mockReturnValue("private-token");
  m.request.mockResolvedValue({
    data: [{ id: "123", name: "Studio" }],
    paging: { next: "https://evil.test/never-follow" },
  });
});
describe("workspace Facebook Page search", () => {
  it("uses only fixed Meta search, scoped credentials and bounded fields; never follows paging", async () => {
    const result = await findFacebookResearchPages("workspace", {
      query: "https://www.facebook.com/Studio?token=secret",
    });
    expect(m.connection).toHaveBeenCalledWith("workspace");
    expect(m.limit).toHaveBeenCalledWith({
      workspaceId: "workspace",
      operation: "social_research",
    });
    expect(m.request).toHaveBeenCalledExactlyOnceWith({
      version: "v25.0",
      token: "private-token",
      path: "pages/search",
      query: { q: "Studio", fields: "id,name,link", limit: "10" },
    });
    expect(result).toEqual({
      ok: true,
      pages: [
        { id: "123", name: "Studio", url: "https://www.facebook.com/123" },
      ],
      hasMore: true,
    });
    expect(JSON.stringify(result)).not.toMatch(
      /secret|private-token|sealed|evil/,
    );
  });
  it("verifies a numeric identity as a Page, not a personal profile", async () => {
    m.request
      .mockResolvedValueOnce({
        id: "123",
        name: "Studio",
        category: "Software",
      })
      .mockResolvedValueOnce({ id: "123", name: "Person" });
    expect(
      (await findFacebookResearchPages("workspace", { query: "123" })).pages[0]
        ?.id,
    ).toBe("123");
    await expect(
      findFacebookResearchPages("workspace", { query: "123" }),
    ).rejects.toMatchObject({ code: "not_found" });
  });
  it("rejects changed provider identity and malformed/oversized responses", async () => {
    m.request.mockResolvedValueOnce({
      id: "456",
      name: "Different",
      category: "Software",
    });
    await expect(
      findFacebookResearchPages("workspace", { query: "123" }),
    ).rejects.toMatchObject({ code: "unavailable" });
    m.request.mockResolvedValue({
      data: Array.from({ length: 11 }, () => ({ id: "123", name: "Studio" })),
    });
    await expect(
      findFacebookResearchPages("workspace", { query: "Studio" }),
    ).rejects.toMatchObject({ code: "unavailable" });
  });
  it("treats an empty result as no matches, not proof the Page does not exist", async () => {
    m.request.mockResolvedValue({ data: [] });
    expect(
      await findFacebookResearchPages("workspace", { query: "Studio" }),
    ).toEqual({ ok: true, pages: [], hasMore: false });
  });
  it("rejects expired/revoked grants and malformed input before any provider call", async () => {
    await expect(
      findFacebookResearchPages("workspace", {
        query: "https://evil.test/Studio",
      }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(m.connection).not.toHaveBeenCalled();
    m.connection.mockResolvedValue({
      accessTokenSealed: "sealed",
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
    });
    await expect(
      findFacebookResearchPages("workspace", { query: "Studio" }),
    ).rejects.toMatchObject({ code: "expired" });
    expect(m.request).not.toHaveBeenCalled();
  });
});
