import { MAX_RESUME_BYTES, MIN_TEXT_CHARS } from "@/lib/cv/constants";
import type { ExtractResult } from "@/lib/cv/extract";

/**
 * Same-site guard for the match routes: a browser sends Sec-Fetch-Site and, on a POST, Origin. Anything another site makes the
 * visitor's browser send is refused. A request with neither header (a script) still goes through, under the rate limits.
 */
export function sameSite(headers: Headers, env: NodeJS.ProcessEnv = process.env): boolean {
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = headers.get("origin");
  if (!origin) return true;
  let host: string;
  try {
    host = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }
  const own = new Set(
    [headers.get("x-forwarded-host"), headers.get("host"), (() => { try { return new URL(env.NEXTAUTH_URL ?? "").host; } catch { return ""; } })()]
      .flatMap((h) => (h ?? "").split(","))
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
  );
  return own.has(host);
}

export type CvSource = { text: string } | { error: "short" | "file" | "size" | "scanned" };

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
        else if (r.text.trim().length >= MIN_TEXT_CHARS) return { text: r.text };
        else fileError = "file";
      } catch {
        fileError = "file";
      }
    }
  }
  const text = pasted.trim() ? paste(pasted).text : "";
  if (text.trim().length >= MIN_TEXT_CHARS) return { text };
  return { error: fileError ?? "short" };
}
