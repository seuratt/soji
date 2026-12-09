import { decodeEntities, str } from "@/lib/cv/market/text";

/**
 * Employer HTML (Greenhouse escapes it once more) to plain text that keeps the structure: paragraphs separated by a blank
 * line, list items as "• item", headings as their own paragraph. The page renders it with React, so no employer HTML is
 * ever injected. Nothing is cut: the page and JobPosting must show the whole posting.
 */
export function htmlToStructuredText(html: unknown): string {
  let s = str(html);
  if (!s.includes("<") && /&lt;/i.test(s)) s = decodeEntities(s);
  s = s
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\s*li[^>]*>/gi, "\n• ")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*\/(p|div|h[1-6]|ul|ol|section|article|blockquote|table|tr)\s*>/gi, "\n\n")
    .replace(/<\s*(p|div|h[1-6]|ul|ol|section|article|blockquote|table|tr)(\s[^>]*)?>/gi, "\n\n")
    .replace(/<[^>]+>/g, " ");
  s = decodeEntities(s);
  const lines = s.split("\n").map((l) => l.replace(/[ \t ]+/g, " ").trim());
  const out: string[] = [];
  for (const line of lines) {
    if (!line || line === "•") { if (out.length && out[out.length - 1] !== "") out.push(""); continue; }
    out.push(line);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export const wordCount = (text: string) => (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;

export type Block = { kind: "p" | "list"; lines: string[] };

/** Splits stored text back into paragraphs and bullet lists for rendering. */
export function toBlocks(text: string): Block[] {
  return text.split(/\n{2,}/).flatMap((chunk): Block[] => {
    const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return [];
    if (lines.every((l) => l.startsWith("• "))) return [{ kind: "list", lines: lines.map((l) => l.slice(2)) }];
    const blocks: Block[] = [];
    for (const line of lines) {
      const bullet = line.startsWith("• ");
      const last = blocks[blocks.length - 1];
      if (bullet && last?.kind === "list") last.lines.push(line.slice(2));
      else if (bullet) blocks.push({ kind: "list", lines: [line.slice(2)] });
      else if (last?.kind === "p") last.lines.push(line);
      else blocks.push({ kind: "p", lines: [line] });
    }
    return blocks;
  });
}

/** A remote role's place without the word "Remote" ("Remote - Canada" → "Canada"; a bare "Remote" → "Global"). */
export const placeOnly = (location: string) => {
  let s = location.trim();
  const paren = /^(fully\s+)?remote\s*\(([^)]*)\)$/i.exec(s);
  if (paren) s = paren[2];
  // "·" and "•" too: "Remote · Argentina" read "Remoto · · Argentina" on the cards (Onda 1).
  s = s.replace(/^(fully\s+)?remote\b\s*[-–—,:/|·•]*\s*/i, "").replace(/\s*[-–—,/|·•]\s*remote$/i, "").replace(/^[\s·•,|/-]+|[\s·•,|/-]+$/g, "").trim();
  return s || "Global";
};
