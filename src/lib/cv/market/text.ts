const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—",
  rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", bull: "•", middot: "·", copy: "©",
};

export function decodeEntities(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : " ";
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

export const str = (v: unknown): string => (typeof v === "string" ? v.trim() : typeof v === "number" && Number.isFinite(v) ? String(v) : "");
export const strList = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** HTML (possibly escaped twice, as Greenhouse does) to plain text, cut at `max` characters. */
export function htmlToText(html: unknown, max = 6000): string {
  let s = str(html);
  if (!s.includes("<") && /&lt;/i.test(s)) s = decodeEntities(s);
  s = s
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\s*(?:br|\/p|\/li|\/div|\/h\d)\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  s = decodeEntities(s).replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

/** ISO date from an ISO string, a date string, or epoch seconds/milliseconds; null when unusable. */
export function toIso(v: unknown): string | null {
  let d: Date;
  if (typeof v === "number" && Number.isFinite(v)) d = new Date(v < 1e11 ? v * 1000 : v);
  else if (typeof v === "string" && v.trim()) {
    const s = v.trim();
    d = new Date(/^\d{4}-\d\d-\d\dT[\d:.]+$/.test(s) ? `${s}Z` : s);
  } else return null;
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function salaryText(min: unknown, max: unknown, currency: unknown, period?: unknown): string | undefined {
  const lo = typeof min === "number" && min > 0 ? min : 0;
  const hi = typeof max === "number" && max > 0 ? max : 0;
  if (!lo && !hi) return undefined;
  const n = (x: number) => x.toLocaleString("en-US");
  const range = lo && hi && lo !== hi ? `${n(lo)}-${n(hi)}` : n(hi || lo);
  const cur = str(currency);
  const per = str(period);
  return `${cur ? `${cur} ` : ""}${range}${per ? ` / ${per}` : ""}`;
}
