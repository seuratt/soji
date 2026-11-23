export function safeAuthNext(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith("/") || raw.length > 300 || /[\\\s\x00-\x1f\x7f]|\/\//.test(raw)) return null;
  const url = new URL(raw, "http://localhost");
  if (url.origin !== "http://localhost" || !/^\/(?:(?:pt|es)\/)?(?:app|academy)(?:\/|$)/.test(url.pathname)) return null;
  if (/%2f|%5c|%25/i.test(url.pathname)) return null;
  return url.pathname + url.search + url.hash;
}

/** Restrict the shared callback allowlist to the App for its own login form. */
export function safeNext(raw: string | null | undefined): string | null {
  const path = typeof raw === "string" ? safeAuthNext(raw.trim()) : null;
  return path && /^\/(?:(?:pt|es)\/)?app(?:[/?#]|$)/.test(path) ? path : null;
}
