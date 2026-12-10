import "server-only";
import { z } from "zod";
import { SocialResearchError } from "./errors";

const errorSchema = z.object({
  error: z.object({
    code: z.number().optional(),
    error_subcode: z.number().optional(),
    is_transient: z.boolean().optional(),
    fbtrace_id: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{1,100}$/)
      .optional()
      .catch(undefined),
  }),
});

/** Fixed host/paths, bounded body and timeout. Never follow provider paging URLs or log tokens. */
export async function metaResearchRequest(input: {
  version: string;
  path: string;
  token?: string;
  query?: Record<string, string>;
}): Promise<unknown> {
  if (
    !/^v\d+\.\d+$/.test(input.version) ||
    !/^[a-zA-Z0-9_\-/]+$/.test(input.path)
  )
    throw new SocialResearchError(
      "configuration",
      "Meta research is not configured correctly.",
    );
  const url = new URL(
    `https://graph.facebook.com/${input.version}/${input.path}`,
  );
  url.search = new URLSearchParams(input.query).toString();
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: input.token
        ? { Authorization: `Bearer ${input.token}` }
        : undefined,
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const reader = response.body?.getReader();
    if (!reader)
      throw new SocialResearchError(
        "unavailable",
        "Meta returned an empty response. Try again later.",
      );
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    try {
      while (true) {
        const result = await reader.read();
        if (result.done) break;
        bytes += result.value.byteLength;
        if (bytes > 1500000) {
          await reader.cancel();
          throw new Error("RESPONSE_LIMIT");
        }
        chunks.push(result.value);
      }
    } finally {
      reader.releaseLock();
    }
    const value: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const error = errorSchema.safeParse(value);
    if (!response.ok || error.success) {
      const code = error.success ? error.data.error.code : null;
      const details = error.success ? error.data.error : null;
      const reference = details?.fbtrace_id
        ? ` Support reference: ${details.fbtrace_id}`
        : "";
      if (code === 190 || code === 102 || response.status === 401)
        throw new SocialResearchError(
          "expired",
          "Meta research authorization has expired. Ask the workspace owner to reconnect research access." +
            reference,
          code ?? undefined,
        );
      if (
        response.status === 429 ||
        [4, 17, 32, 613, 80001, 80002].includes(code ?? -1)
      )
        throw new SocialResearchError(
          "rate_limit",
          "Meta has limited research requests. Wait a few minutes before trying again. Your saved research is unchanged." +
            reference,
          code ?? undefined,
        );
      if (response.status >= 500 || details?.is_transient)
        throw new SocialResearchError(
          "unavailable",
          "Meta is temporarily unavailable. Try again later; your saved research is unchanged." +
            reference,
          code ?? undefined,
        );
      if ([10, 200].includes(code ?? -1) || response.status === 403)
        throw new SocialResearchError(
          "permissions",
          "Meta has not granted access to this research request. The workspace owner should check research permissions and Page Public Content Access approval for competitor Pages. Finding or following a Page does not grant access to its posts. Reconnecting alone cannot bypass App Review." +
            reference,
          code ?? undefined,
        );
      if (
        code === 803 ||
        (code === 100 && details?.error_subcode === 33) ||
        response.status === 404
      )
        throw new SocialResearchError(
          "not_found",
          "Meta could not find or expose this Page/account. Open its public homepage to check the link and Page/professional status, then search by its displayed name. Meta can also return this response when access is restricted; it does not prove the identifier is wrong." +
            reference,
          code ?? undefined,
        );
      if (code === 100)
        throw new SocialResearchError(
          "configuration",
          "Meta rejected the research request. Please share the support reference with the workspace owner so the API fields and app configuration can be checked. Your saved research is unchanged." +
            reference,
          code,
        );
      throw new SocialResearchError(
        "unavailable",
        "Meta research is temporarily unavailable. Your previous snapshot is preserved.",
        code ?? undefined,
      );
    }
    return value;
  } catch (error) {
    if (error instanceof SocialResearchError) throw error;
    throw new SocialResearchError(
      "unavailable",
      "Meta research could not finish. Your previous snapshot is preserved; try again later.",
    );
  }
}
