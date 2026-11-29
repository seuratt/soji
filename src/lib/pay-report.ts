/**
 * Monthly "AI training pay report" (SEO-31): an immutable snapshot of AI training pay for one calendar month (UTC), stored as
 * one PayReport row per month and shown at /reports/ai-training-pay/{YYYY-MM}.
 *
 * - The final edition of a month is written once, after the month has closed (cron /api/cron/pay-report on day 1, or the script).
 *   A month that already has a final edition is never rewritten.
 * - A preview (`--preview`, never in production) uses the data up to the run date, is stored with `preview: true`, shown with a
 *   banner, kept out of the index and the sitemap, and is replaced by the final edition.
 * Every number comes from the job catalogue at generation time; nothing is estimated.
 */
import { JOB_CATEGORIES } from "./job-taxonomy";
import { MIN_N, PAY_COUNTRIES, payByCountry, platformOf, priceJobs, statOf, type PayJob, type PayStat } from "./pay-index";

export const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export type ReportStat = Pick<PayStat, "n" | "median" | "p25" | "p75">;
export type PayReportData = {
  month: string;
  /** Data up to this moment (ISO). For a final edition: when it was generated, after the month closed. */
  asOf: string;
  preview: boolean;
  openRoles: number;
  overall: ReportStat | null;
  fields: { slug: string; stat: ReportStat }[];
  platforms: { name: string; stat: ReportStat }[];
  countries: { slug: string; iso: string; open: number; stat: ReportStat | null }[];
  /** Fields with the most open roles (demand), at most five. */
  topFields: { slug: string; open: number }[];
  newRoles: number;
  closedRoles: number;
  /** Against the previous month's final edition, when there is one. */
  vsPrevious: { month: string; median: number | null; openRoles: number } | null;
};

/** [start, end) of a month in UTC. */
export function monthBounds(month: string) {
  const m = MONTH_RE.exec(month);
  if (!m) throw new Error(`bad month ${month}`);
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  return { start: new Date(Date.UTC(y, mo, 1)), end: new Date(Date.UTC(y, mo + 1, 1)) };
}

/** The month before `now` (UTC), e.g. 2026-12-01 → "2026-11". */
export function previousMonth(now: Date) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export const monthClosed = (month: string, now: Date) => now >= monthBounds(month).end;

const slim = (s: PayStat | null): ReportStat | null => (s ? { n: s.n, median: s.median, p25: s.p25, p75: s.p75 } : null);

/** A job of the catalogue for the new/closed counts (every job, open or not). */
export type FlowJob = { createdAt: Date; updatedAt: Date; active: boolean; expiresAt: Date | null };

/**
 * Pure snapshot. `open`: roles open at generation time (the Pay Index population). `all`: every job, for the roles added and
 * closed during the month (closed = archived or expired, dated by its expiry or its last update).
 */
export function buildPayReport(input: { month: string; asOf: Date; preview: boolean; open: PayJob[]; all: FlowJob[]; previous: PayReportData | null }): PayReportData {
  const { start, end } = monthBounds(input.month);
  const inMonth = (d: Date | null) => !!d && d >= start && d < end;
  const { items } = priceJobs(input.open);
  const overall = slim(statOf(items));
  const fields = JOB_CATEGORIES.map((c) => ({ slug: c.slug, stat: slim(statOf(items.filter((i) => i.job.categories.includes(c.slug)))) }))
    .filter((f): f is { slug: string; stat: ReportStat } => !!f.stat && f.stat.n >= MIN_N)
    .sort((a, b) => b.stat.median - a.stat.median);
  const byPlatform = new Map<string, typeof items>();
  for (const i of items) byPlatform.set(platformOf(i.job.company), [...(byPlatform.get(platformOf(i.job.company)) ?? []), i]);
  const platforms = [...byPlatform.entries()]
    .map(([name, list]) => ({ name, stat: slim(statOf(list))! }))
    .filter((p) => p.stat.n >= MIN_N)
    .sort((a, b) => b.stat.n - a.stat.n);
  const countries = PAY_COUNTRIES.map((c) => {
    const p = payByCountry(input.open, c.iso);
    return { slug: c.slug, iso: c.iso, open: p.open, stat: p.indexable ? slim(p.overall) : null };
  });
  const topFields = JOB_CATEGORIES.map((c) => ({ slug: c.slug, open: input.open.filter((j) => j.categories.includes(c.slug)).length }))
    .filter((f) => f.open > 0)
    .sort((a, b) => b.open - a.open)
    .slice(0, 5);
  const closed = input.all.filter((j) => (!j.active && inMonth(j.updatedAt)) || (j.active && inMonth(j.expiresAt))).length;
  const prev = input.previous && !input.previous.preview ? input.previous : null;
  return {
    month: input.month,
    asOf: input.asOf.toISOString(),
    preview: input.preview,
    openRoles: input.open.length,
    overall,
    fields,
    platforms,
    countries,
    topFields,
    newRoles: input.all.filter((j) => inMonth(j.createdAt)).length,
    closedRoles: closed,
    vsPrevious: prev ? { month: prev.month, median: prev.overall?.median ?? null, openRoles: prev.openRoles } : null,
  };
}

/** One CSV table of the report (CC BY 4.0, like the open data). A preview says so on its first row. */
export function reportCsv(r: PayReportData, fieldName: (slug: string) => string): string {
  const q = (v: string | number) => (typeof v === "number" ? String(Math.round(v * 100) / 100) : /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const rows: (string | number)[][] = [["section", "label", "roles", "median_usd_hour", "p25_usd_hour", "p75_usd_hour"]];
  if (r.preview) rows.push(["note", `PREVIEW with data up to ${r.asOf}; not the final edition`, "", "", "", ""]);
  const stat = (section: string, label: string, s: ReportStat | null, roles?: number) => rows.push([section, label, roles ?? s?.n ?? 0, s?.median ?? "", s?.p25 ?? "", s?.p75 ?? ""]);
  stat("overall", "All roles with hourly pay", r.overall);
  for (const f of r.fields) stat("field", fieldName(f.slug), f.stat);
  for (const p of r.platforms) stat("platform", p.name, p.stat);
  for (const c of r.countries) stat("country", c.iso, c.stat, c.stat ? undefined : c.open);
  rows.push(["flow", "open_roles", r.openRoles, "", "", ""], ["flow", "new_roles_in_month", r.newRoles, "", "", ""], ["flow", "closed_roles_in_month", r.closedRoles, "", "", ""]);
  rows.push(["source", `SOJI AI training pay report, ${r.month}. CC BY 4.0. https://hiring.sojistudio.com/reports/ai-training-pay/${r.month}`, "", "", "", ""]);
  return `${rows.map((row) => row.map(q).join(",")).join("\n")}\n`;
}

/* ------------------------------------------ storage ------------------------------------------ */

export async function getPayReport(month: string): Promise<PayReportData | null> {
  if (!MONTH_RE.test(month)) return null;
  const { prisma } = await import("@/lib/prisma");
  const row = await prisma.payReport.findUnique({ where: { month } }).catch(() => null);
  return row ? (row.data as unknown as PayReportData) : null;
}

/** Every stored edition, newest first (previews included; pages and sitemap decide what to show). */
export async function listPayReports(): Promise<PayReportData[]> {
  const { prisma } = await import("@/lib/prisma");
  const rows = await prisma.payReport.findMany({ orderBy: { month: "desc" } }).catch(() => []);
  return rows.map((r) => r.data as unknown as PayReportData);
}

export type GenerateResult = { status: "created" | "exists" | "not-closed" | "preview"; month: string };

/**
 * Writes the edition of `month`. Final: only after the month has closed, and a no-op when a final edition exists (a preview is
 * replaced). Preview: refused in production, never overwrites a final edition.
 */
export async function generatePayReport(opts: { month: string; now?: Date; preview?: boolean }): Promise<GenerateResult> {
  const now = opts.now ?? new Date();
  const { month } = opts;
  monthBounds(month);
  if (opts.preview && process.env.NODE_ENV === "production") throw new Error("previews are local only");
  const existing = await getPayReport(month);
  if (existing && !existing.preview) return { status: "exists", month };
  if (!opts.preview && !monthClosed(month, now)) return { status: "not-closed", month };
  const [{ prisma }, { getActiveJobs }] = await Promise.all([import("@/lib/prisma"), import("@/lib/jobs")]);
  const [open, all, previous] = await Promise.all([
    getActiveJobs("en"),
    prisma.job.findMany({ select: { createdAt: true, updatedAt: true, active: true, expiresAt: true } }),
    getPayReport(previousMonth(monthBounds(month).start)),
  ]);
  const data = buildPayReport({ month, asOf: now, preview: !!opts.preview, open, all, previous });
  const json = JSON.parse(JSON.stringify(data));
  await prisma.payReport.upsert({ where: { month }, create: { month, data: json }, update: { data: json, createdAt: now } });
  return { status: opts.preview ? "preview" : "created", month };
}
