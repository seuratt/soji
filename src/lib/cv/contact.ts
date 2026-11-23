/** Contact details and profile links read from the person's own CV, so the rebuilt CV never asks them to type them again. */

const NAME_RE = /^[\p{L}][\p{L}'’.-]*(?:\s+[\p{L}][\p{L}'’.-]*){1,4}$/u;
const PHONE_RE = /(?:\+|00)?\d[\d\s().-]{7,}\d/g;
const PROFILE_RE =
  /\b(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/(?:in|company)\/|github\.com\/|behance\.net\/|dribbble\.com\/|medium\.com\/@?)[\w\-.%/@]+|\b[a-z0-9-]+\.(?:framer\.website|framer\.app|vercel\.app|netlify\.app|notion\.site|webflow\.io|carrd\.co|wixsite\.com|github\.io)\b[\w\-./%]*/gi;

export const normalizeLink = (u: string) => u.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[/.,;)]+$/, "");

/** Name = the first line when it looks like a name; phone = a number of 9-15 digits in the header lines. */
export function contactFromText(text: string | null | undefined) {
  const lines = (text ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 12);
  const first = lines[0] ?? "";
  const name = first.length <= 60 && NAME_RE.test(first) ? first : undefined;
  const phone = lines.join("\n").match(PHONE_RE)?.map((m) => m.trim()).find((m) => {
    const n = m.replace(/\D/g, "").length;
    return n >= 9 && n <= 15;
  });
  return { name, phone };
}

/** Portfolio and social profile links written in the CV, with or without "https://". */
export function profileLinks(text: string | null | undefined) {
  const seen = new Map<string, string>();
  for (const m of (text ?? "").match(PROFILE_RE) ?? []) {
    const clean = m.replace(/[.,;)]+$/, "");
    const key = normalizeLink(clean);
    if (key && !seen.has(key)) seen.set(key, clean);
  }
  return [...seen.values()].slice(0, 6);
}
