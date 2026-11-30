export function estimateReadMinutes(markdown: string) {
  const words = markdown.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

export function extractHeadings(markdown: string) {
  const lines = markdown.split("\n");
  const headings: { text: string; id: string }[] = [];
  for (const line of lines) {
    const match = /^##\s+(.+)$/.exec(line.trim());
    if (match) {
      const text = match[1].trim();
      const id = slugify(text);
      headings.push({ text, id });
    }
  }
  return headings;
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/** Splits markdown right before its nth "## " heading (1-based). Without one, everything stays in the first part. */
export function splitBeforeH2(md: string, n: number): [string, string] {
  let seen = 0;
  let offset = 0;
  for (const line of md.split("\n")) {
    if (/^## /.test(line) && ++seen === n) return [md.slice(0, offset), md.slice(offset)];
    offset += line.length + 1;
  }
  return [md, ""];
}
