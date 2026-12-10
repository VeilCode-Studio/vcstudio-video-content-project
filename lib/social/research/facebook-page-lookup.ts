import "server-only";
import { z } from "zod";
import {
  facebookResearchLookupInputSchema,
  type FacebookResearchLookupResult,
} from "@studio/contracts/social-research";
import { getResearchConnection } from "@/db/repositories/social-research.repository";
import { getPublishingEnvironment } from "@/lib/env/server";
import { enforceRateLimit } from "@/lib/rate-limit/enforce-rate-limit";
import { openResearchToken } from "./secrets";
import { SocialResearchError } from "./errors";
import { metaResearchRequest } from "./meta-client";
import {
  facebookPageLookupQuery,
  facebookPageCandidateUrl,
} from "./facebook-page-input";
import { RateLimitExceededError } from "@/lib/domain/errors";
const pageSchema = z.object({
  id: z.string().regex(/^\d{1,40}$/),
  name: z.string().min(1).max(200),
  link: z.string().max(2000).optional(),
});
/** Caller must enforce workspace membership/capability. Searches never create accounts or observations. */
export async function findFacebookResearchPages(
  workspaceId: string,
  raw: unknown,
): Promise<Extract<FacebookResearchLookupResult, { ok: true }>> {
  const input = facebookResearchLookupInputSchema.parse(raw);
  let identity: ReturnType<typeof facebookPageLookupQuery>;
  try {
    identity = facebookPageLookupQuery(input.query);
  } catch (error) {
    throw new SocialResearchError(
      "invalid_input",
      error instanceof Error
        ? error.message
        : "Use a Facebook Page homepage link or name.",
    );
  }
  const connection = await getResearchConnection(workspaceId);
  if (
    !connection?.accessTokenSealed ||
    connection.revokedAt ||
    !connection.expiresAt ||
    connection.expiresAt.getTime() <= Date.now()
  )
    throw new SocialResearchError(
      "expired",
      "Meta research authorization is missing or expired. Ask the workspace owner to reconnect research access.",
    );
  try {
    await enforceRateLimit({ workspaceId, operation: "social_research" });
  } catch (error) {
    if (error instanceof RateLimitExceededError)
      throw new SocialResearchError(
        "rate_limit",
        "This workspace has reached its research request limit. Wait before trying again.",
      );
    throw error;
  }
  const env = getPublishingEnvironment();
  const token = openResearchToken({
    workspaceId,
    sealed: connection.accessTokenSealed,
    key: env.PLATFORM_TOKEN_ENCRYPTION_KEY,
  });
  const rawResult = await metaResearchRequest({
    version: env.FACEBOOK_GRAPH_API_VERSION,
    token,
    path: identity.id ?? "pages/search",
    query: identity.id
      ? { fields: "id,name,category,link" }
      : { q: identity.query, fields: "id,name,link", limit: "10" },
  });
  // category is Page-specific: a personal profile must never pass a direct-ID lookup.
  const direct = identity.id
    ? pageSchema.extend({ category: z.string().min(1) }).safeParse(rawResult)
    : null;
  if (direct && !direct.success)
    throw new SocialResearchError(
      "not_found",
      "Meta did not verify this identifier as a Facebook Page. Search by the Page name or homepage link. Personal profiles are not supported.",
    );
  const search = !identity.id
    ? z
        .object({
          data: z.array(pageSchema).max(10),
          paging: z.object({ next: z.string().optional() }).optional(),
        })
        .safeParse(rawResult)
    : null;
  if (search && !search.success)
    throw new SocialResearchError(
      "unavailable",
      "Meta returned Page matches that could not be verified. Try again later; nothing has been saved.",
    );
  const result =
    identity.id && direct?.success
      ? { data: [direct.data], paging: undefined }
      : search?.success
        ? search.data
        : { data: [], paging: undefined };
  if (identity.id && result.data[0]?.id !== identity.id)
    throw new SocialResearchError(
      "unavailable",
      "Meta returned a different Page. Search again before saving.",
    );
  return {
    ok: true,
    pages: result.data.map((page) => ({
      id: page.id,
      name: page.name,
      url: facebookPageCandidateUrl(page.id, page.link),
    })),
    hasMore: Boolean(result.paging?.next),
  };
}
