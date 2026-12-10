import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { metaResearchRequest } from "./meta-client";
afterEach(() => vi.unstubAllGlobals());
describe("safe actionable Meta failures", () => {
  it.each([
    [190, undefined, 400, "expired"],
    [10, undefined, 400, "permissions"],
    [200, undefined, 403, "permissions"],
    [100, 33, 400, "not_found"],
    [803, undefined, 400, "not_found"],
    [100, undefined, 400, "configuration"],
    [4, undefined, 400, "rate_limit"],
    [80001, undefined, 400, "rate_limit"],
    [2, undefined, 503, "unavailable"],
  ])(
    "separates code %s/subcode %s/status %s",
    async (code, subcode, status, expected) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              error: {
                code,
                error_subcode: subcode,
                message: "raw secret token=private",
                fbtrace_id: "safe_ref-123",
              },
            }),
            { status },
          ),
        ),
      );
      try {
        await metaResearchRequest({
          version: "v25.0",
          path: "123",
          token: "private",
        });
        throw new Error("Expected a provider failure");
      } catch (error) {
        expect(error).toMatchObject({ code: expected });
        expect(error instanceof Error ? error.message : "").toContain(
          "Support reference: safe_ref-123",
        );
        expect(error instanceof Error ? error.message : "").not.toMatch(
          /raw secret|token=private/,
        );
      }
    },
  );
  it("does not repeat an unsafe provider reference or follow redirects", async () => {
    const request = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 10, fbtrace_id: "https://secret.invalid/token" },
        }),
        { status: 403 },
      ),
    );
    vi.stubGlobal("fetch", request);
    await expect(
      metaResearchRequest({ version: "v25.0", path: "pages/search" }),
    ).rejects.toMatchObject({ code: "permissions" });
    expect(request.mock.calls[0]?.[1]).toMatchObject({
      redirect: "error",
      cache: "no-store",
    });
  });
});
