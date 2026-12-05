import { MAX_RESUME_BYTES, MIN_TEXT_CHARS } from "@/lib/cv/constants";
import type { ExtractResult } from "@/lib/cv/extract";
import { SITE_URL } from "@/lib/site";

/** Hosts this site is served from: the canonical site URL, the auth/public URLs when set, and the host the request came in on. */
export function ownHosts(headers: Headers, env: NodeJS.ProcessEnv = process.env): Set<string> {
  const host = (u: string | undefined) => {
    try {
      return u ? new URL(u).host : "";
    } catch {
      return "";
    }
  };
  return new Set(
    [host(SITE_URL), host(env.NEXT_PUBLIC_SITE_URL), host(env.NEXTAUTH_URL), headers.get("x-forwarded-host"), headers.get("host")]
      .flatMap((h) => (h ?? "").split(","))
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
  );
}

/**
 * Where a request comes from, by the headers a browser sets itself (a page cannot forge them):
 * - "same": Sec-Fetch-Site is same-origin, or (older browsers without it) Origin is one of this site's hosts.
 * - "cross": another site, a sandboxed frame (Origin "null") or an unknown origin.
 * - "none": neither header (a script, not a browser page on this site).
 * The canonical site URL is always on the list, so a proxy that rewrites Host to an internal name cannot turn real visitors away.
 */
export function requestSite(headers: Headers, env: NodeJS.ProcessEnv = process.env): "same" | "cross" | "none" {
  const site = headers.get("sec-fetch-site");
  if (site) return site === "same-origin" ? "same" : "cross";
  const origin = headers.get("origin");
  if (!origin) return "none";
  try {
    return ownHosts(headers, env).has(new URL(origin).host.toLowerCase()) ? "same" : "cross";
  } catch {
    return "cross";
  }
}

/** Same-site guard for the match routes: only pages of this site, in a browser, are served (and can use the shared limits). */
export const sameSite = (headers: Headers, env: NodeJS.ProcessEnv = process.env) => requestSite(headers, env) === "same";

export type CvSource = { text: string; from: "file" | "paste" } | { error: "short" | "file" | "size" | "scanned" };

/**
 * Which text to check: the uploaded file when it can be read, else the pasted text when there is enough of it. A file problem
 * (too big, unreadable, a scanned PDF with no text) is reported only when there is no usable pasted text either.
 */
export async function pickCvText(
  pasted: string,
  file: { size: number; read: () => Promise<Uint8Array> } | null,
  extract: (bytes: Uint8Array) => Promise<ExtractResult>,
  paste: (raw: string) => ExtractResult,
): Promise<CvSource> {
  let fileError: "file" | "size" | "scanned" | null = null;
  if (file && file.size > 0) {
    if (file.size > MAX_RESUME_BYTES) fileError = "size";
    else {
      try {
        const r = await extract(await file.read());
        if (r.flags.includes("scanned_pdf") && r.text.trim().length < MIN_TEXT_CHARS) fileError = "scanned";
        else if (r.text.trim().length >= MIN_TEXT_CHARS) return { text: r.text, from: "file" };
        else fileError = "file";
      } catch {
        fileError = "file";
      }
    }
  }
  const text = pasted.trim() ? paste(pasted).text : "";
  if (text.trim().length >= MIN_TEXT_CHARS) return { text, from: "paste" };
  return { error: fileError ?? "short" };
}
