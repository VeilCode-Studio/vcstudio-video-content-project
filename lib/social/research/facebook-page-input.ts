/** Parse a Page identity without fetching user-supplied URLs or following redirects. */
export function facebookPageLookupQuery(raw: string): {
  query: string;
  id: string | null;
} {
  const value = raw.trim();
  if (/^\d{1,40}$/.test(value)) return { query: value, id: value };
  if (
    /^(?:https?:\/\/|(?:www\.|m\.|mbasic\.)?facebook\.com\/|fb\.com\/)/i.test(
      value,
    )
  ) {
    const url = new URL(
      /^https?:\/\//i.test(value) ? value : `https://${value}`,
    );
    if (
      ![
        "facebook.com",
        "www.facebook.com",
        "m.facebook.com",
        "mbasic.facebook.com",
        "fb.com",
        "www.fb.com",
      ].includes(url.hostname.toLowerCase()) ||
      url.username ||
      url.password ||
      url.port ||
      url.protocol !== "https:"
    )
      throw new Error(
        "Paste an HTTPS Facebook Page link, not a link from another website.",
      );
    const parts = url.pathname
      .split("/")
      .filter(Boolean)
      .map(decodeURIComponent);
    if (
      parts[0] === "profile.php" &&
      parts.length === 1 &&
      /^\d{1,40}$/.test(url.searchParams.get("id") ?? "")
    ) {
      const id = url.searchParams.get("id")!;
      return { query: id, id };
    }
    if (
      ["pages", "people"].includes(parts[0]) &&
      parts.length === 3 &&
      /^\d{1,40}$/.test(parts[2])
    )
      return { query: parts[2], id: parts[2] };
    const legacyId =
      parts.length === 1 ? parts[0]?.match(/-(\d{5,40})$/)?.[1] : undefined;
    if (legacyId) return { query: legacyId, id: legacyId };
    if (
      parts.length !== 1 ||
      /^(share|sharer|watch|reel|reels|groups|events|people|photo|photos|posts|login|profile\.php|pages|search)$/i.test(
        parts[0] ?? "",
      ) ||
      !/^[a-z0-9.]{2,100}$/i.test(parts[0] ?? "")
    )
      throw new Error(
        "Use the Page homepage link or search by its name. Shared-post, video, group and shortened links are not Page links.",
      );
    return {
      query: parts[0],
      id: /^\d{1,40}$/.test(parts[0]) ? parts[0] : null,
    };
  }
  if (
    /[/:?#\\]/.test(value) ||
    /[\u0000-\u001f]/.test(value) ||
    value.length > 160
  )
    throw new Error(
      "Enter a Facebook Page name, @username or full Page homepage link.",
    );
  return { query: value.replace(/^@/, ""), id: null };
}

/** Provider links are display-only, never fetch targets. Strip tracking/credential material. */
export function facebookPageCandidateUrl(id: string, link?: string): string {
  if (link) {
    try {
      const url = new URL(link);
      if (
        url.protocol === "https:" &&
        ["facebook.com", "www.facebook.com", "m.facebook.com"].includes(
          url.hostname.toLowerCase(),
        ) &&
        !url.username &&
        !url.password &&
        !url.port &&
        url.pathname !== "/" &&
        !/\.php$/i.test(url.pathname)
      ) {
        return `https://www.facebook.com${url.pathname}`;
      }
    } catch {
      /* Use the verified numeric identity when Meta omits a usable public link. */
    }
  }
  return `https://www.facebook.com/${id}`;
}
