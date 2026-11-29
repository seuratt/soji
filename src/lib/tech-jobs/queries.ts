import { canonicalCodes } from "@/lib/location";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { toBlocks } from "./text";

export const TECH_PAGE_SIZE = 30;
/** Role pages are indexed only with a real description (spec §9/§15). */
export const MIN_INDEX_WORDS = 150;

const cardSelect = { id: true, slug: true, title: true, company: true, location: true, postedAt: true, firstSeenAt: true, lastSeenAt: true, source: true, description: true } as const;

export type TechFilters = { q: string; area?: string; region?: string };

export async function listTechJobs(f: TechFilters, page: number) {
  const term = f.q.trim().slice(0, 80);
  const where: Prisma.TechJobWhereInput = {
    closedAt: null,
    ...(term && { OR: [{ title: { contains: term } }, { company: { contains: term } }] }),
    ...(f.area && { area: f.area }),
    // A worldwide role is open to every region.
    ...(f.region && { AND: [{ OR: [{ regions: { contains: `,${f.region},` } }, { regions: { contains: ",WW," } }] }] }),
  };
  const [total, rows] = await Promise.all([
    prisma.techJob.count({ where }),
    prisma.techJob.findMany({ where, select: cardSelect, orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }], skip: (page - 1) * TECH_PAGE_SIZE, take: TECH_PAGE_SIZE }),
  ]);
  const jobs = rows.map(({ description, ...j }) => ({ ...j, summary: summaryOf(description) }));
  return { total, jobs, totalPages: Math.max(1, Math.ceil(total / TECH_PAGE_SIZE)) };
}

let lastChecked: { at: number; v: Date | null } | null = null;
/** When the newest open role was last confirmed on the company's site (SEO-08 "Updated"). Kept 10 minutes. */
export async function techLastChecked(): Promise<Date | null> {
  if (lastChecked && Date.now() - lastChecked.at < 600_000) return lastChecked.v;
  const r = await prisma.techJob.aggregate({ where: { closedAt: null }, _max: { lastSeenAt: true } });
  lastChecked = { at: Date.now(), v: r._max.lastSeenAt };
  return lastChecked.v;
}

/** Open roles in the whole section (the number the unfiltered list shows). */
export const openTechCount = () => prisma.techJob.count({ where: { closedAt: null } });

/** Regions the traffic plan puts first (P1, 25/11): SOJI's public is mostly outside the US. Lower = shown first. */
export const HIGHLIGHT_REGIONS = ["WW", "LATAM", "EU"] as const;

/** Rank of a role for the highlight: open anywhere first, then Latin America, then Europe; null when it is none of them. */
export function highlightRank(regions: string): number | null {
  const i = HIGHLIGHT_REGIONS.findIndex((r) => regions.includes(`,${r},`));
  return i < 0 ? null : i;
}

/** Newest open roles open to any country, Latin America or Europe, for the block above the full list (no filter, page 1). */
export async function listHighlightedTechJobs(limit = 6) {
  const rows = await prisma.techJob.findMany({
    where: { closedAt: null, OR: HIGHLIGHT_REGIONS.map((r) => ({ regions: { contains: `,${r},` } })) },
    select: { ...cardSelect, regions: true },
    orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }],
    take: 60,
  });
  return rows
    .map((r, i) => ({ r, i, rank: highlightRank(r.regions) ?? 9 }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .slice(0, limit)
    .map(({ r }) => {
      const { description, regions, ...j } = r;
      void regions;
      return { ...j, summary: summaryOf(description) };
    });
}

/** Open roles per area and per region (a worldwide role counts in every region), for the filter menus. */
export async function techFacetCounts() {
  const [areas, regionRows] = await Promise.all([
    prisma.techJob.groupBy({ by: ["area"], where: { closedAt: null }, _count: true }),
    prisma.techJob.groupBy({ by: ["regions"], where: { closedAt: null }, _count: true }),
  ]);
  const area = Object.fromEntries(areas.map((a) => [a.area, a._count]));
  const region: Record<string, number> = {};
  const ww = regionRows.filter((r) => r.regions.includes(",WW,")).reduce((n, r) => n + r._count, 0);
  for (const r of regionRows) for (const code of r.regions.split(",").filter(Boolean)) if (code !== "WW") region[code] = (region[code] ?? 0) + r._count;
  for (const code of Object.keys(region)) region[code] += ww;
  region.WW = ww;
  return { area, region };
}

/** First real sentence(s) of the posting for the card (headings and bullets skipped). */
export function summaryOf(text: string) {
  const para = toBlocks(text).find((b) => b.kind === "p" && b.lines.join(" ").length > 80)?.lines.join(" ") ?? text.replace(/\s+/g, " ");
  return para.length > 200 ? `${para.slice(0, 197).trimEnd()}…` : para;
}

export const getTechJob = (slug: string) => prisma.techJob.findUnique({ where: { slug } });

/** Stored countries with old ISO codes read as the current ones ("FX" → "FR", QA FINAL_2 F-1). */
export const countryList = (raw: unknown): string[] => (Array.isArray(raw) ? canonicalCodes(raw.filter((c): c is string => typeof c === "string")) : []);

export function countryNames(codes: string[], locale: string) {
  const names = new Intl.DisplayNames([locale === "pt" ? "pt-PT" : locale], { type: "region" });
  return codes.filter((c) => /^[A-Z]{2}$/i.test(c)).map((c) => { try { return names.of(c.toUpperCase()) ?? c; } catch { return c; } });
}

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
/** The same text the page shows, as simple HTML for JobPosting.description. */
export const descriptionHtml = (text: string) =>
  toBlocks(text).map((b) => (b.kind === "list" ? `<ul>${b.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : `<p>${b.lines.map(esc).join("<br>")}</p>`)).join("");
