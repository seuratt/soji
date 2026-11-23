import { prisma } from "@/lib/prisma";

/** Admin numbers for CV Review, all from the database (GA4 is only a comparison). Volumes are small, so rows are counted in code. */

export const PERIODS = [7, 28, 90] as const;
const DAY = 86_400_000;

export type OriginType = "direct" | "popup" | "jobs_list" | "job" | "blog" | "applied" | "other";
export function originType(src: string | null): OriginType {
  if (!src) return "direct";
  if (src === "popup" || src.startsWith("popup")) return "popup";
  if (src === "jobs") return "jobs_list";
  if (src.startsWith("job:") || src.startsWith("jobs:")) return "job";
  if (src.startsWith("article") || src.startsWith("blog")) return "blog";
  if (src === "applied") return "applied";
  return "other";
}
export const ORIGIN_LABEL: Record<OriginType, string> = { direct: "Direct", popup: "Popup", jobs_list: "Jobs list", job: "Job page", blog: "Blog", applied: "After applying", other: "Other" };

export type ScoreBand = "low" | "mid" | "high";
export const scoreBand = (s: number | null): ScoreBand | null => (s === null ? null : s >= 85 ? "high" : s >= 70 ? "mid" : "low");
export const BAND_LABEL: Record<ScoreBand, string> = { low: "< 70", mid: "70–84", high: "≥ 85" };

export type Row = {
  id: string;
  createdAt: Date;
  status: string;
  score: number | null;
  targetField: string;
  country: string;
  priceTier: string;
  src: string | null;
  goal: string | null;
  matchCount: number | null;
  freeViewedAt: Date | null;
  offerViewedAt: Date | null;
  offerClickedAt: Date | null;
  paidAt: Date | null;
  tier: number | null;
  amountCents: number | null;
  refundedAt: Date | null;
  refundRequestedAt: Date | null;
  consentNewsletterAt: Date | null;
  emailConfirmedAt: Date | null;
  helpful: boolean | null;
  injectionSuspected: boolean;
  /** Plans the person clicked (from PLAN_CLICK events). */
  plans: Set<1 | 2>;
  checkout: boolean;
};

const SELECT = {
  id: true, createdAt: true, status: true, score: true, targetField: true, country: true, priceTier: true, src: true, goal: true, matchCount: true,
  freeViewedAt: true, offerViewedAt: true, offerClickedAt: true, paidAt: true, tier: true, amountCents: true, refundedAt: true, refundRequestedAt: true,
  consentNewsletterAt: true, emailConfirmedAt: true, helpful: true, injectionSuspected: true,
} as const;

/** Submissions created in [from, to), with their plan clicks and checkouts. */
export async function loadRows(from: Date, to: Date): Promise<Row[]> {
  const rows = await prisma.cvReview.findMany({ where: { createdAt: { gte: from, lt: to } }, orderBy: { createdAt: "desc" }, select: SELECT });
  const events = rows.length
    ? await prisma.cvEvent.findMany({ where: { cvId: { in: rows.map((r) => r.id) }, to: { in: ["PLAN_CLICK", "CHECKOUT"] } }, select: { cvId: true, to: true, note: true } })
    : [];
  const byCv = new Map<string, { plans: Set<1 | 2>; checkout: boolean }>();
  for (const e of events) {
    const x = byCv.get(e.cvId) ?? { plans: new Set<1 | 2>(), checkout: false };
    if (e.to === "CHECKOUT") x.checkout = true;
    const m = e.note?.match(/plan:(1|2)/);
    if (e.to === "PLAN_CLICK" && m) x.plans.add(Number(m[1]) as 1 | 2);
    byCv.set(e.cvId, x);
  }
  return rows.map((r) => ({ ...r, plans: byCv.get(r.id)?.plans ?? new Set(), checkout: byCv.get(r.id)?.checkout ?? false }));
}

/** Landing visits and wizard counters (PageHit) in [from, to). */
export async function loadHits(from: Date, to: Date) {
  const hits = await prisma.pageHit.findMany({
    where: { day: { gte: from, lt: to }, OR: [{ path: "/cv-review" }, { path: { startsWith: "event/cv/" } }] },
    select: { path: true, count: true },
  });
  const sum = (p: string) => hits.filter((h) => h.path === p).reduce((n, h) => n + h.count, 0);
  return {
    visits: sum("/cv-review"),
    wizardOpen: sum("event/cv/wizard_open"),
    wizardSkip: sum("event/cv/wizard_skip"),
    steps: Array.from({ length: 9 }, (_, i) => sum(`event/cv/wizard_step_${i}`)),
  };
}

export function windowOf(days: number, now = Date.now()) {
  const to = new Date(now);
  const from = new Date(now - days * DAY);
  const prevFrom = new Date(now - 2 * days * DAY);
  return { from, to, prevFrom };
}

export type Metrics = ReturnType<typeof metrics>;
/** The funnel, plan mix and quality numbers for a set of rows. */
export function metrics(rows: Row[]) {
  const seen = rows.filter((r) => r.freeViewedAt);
  const sawPlans = rows.filter((r) => r.offerViewedAt);
  // a payment implies a click on a plan, also for rows from before clicks were logged
  const clicked = rows.filter(clickedAny);
  // A request paid with a course voucher has an amount of 0: it is not a sale and never counts as revenue.
  const paidAll = rows.filter((r) => r.paidAt);
  const paid = paidAll.filter((r) => r.amountCents !== 0);
  const vouchers = paidAll.filter((r) => r.amountCents === 0);
  const net = paid.filter((r) => !r.refundedAt);
  const scores = rows.map((r) => r.score).filter((s): s is number => s !== null).sort((a, b) => a - b);
  const median = scores.length ? (scores.length % 2 ? scores[(scores.length - 1) / 2] : Math.round((scores[scores.length / 2 - 1] + scores[scores.length / 2]) / 2)) : null;
  return {
    submitted: rows.length,
    answered: rows.filter((r) => r.goal && ["ai_training", "remote_general", "both", "unsure"].includes(r.goal)).length,
    withMatch: rows.filter((r) => (r.matchCount ?? 0) > 0).length,
    avgMatches: (() => {
      const a = rows.filter((r) => r.matchCount !== null);
      return a.length ? Math.round((a.reduce((n, r) => n + (r.matchCount ?? 0), 0) / a.length) * 10) / 10 : null;
    })(),
    seen: seen.length,
    sawPlans: sawPlans.length,
    clicked: clicked.length,
    interest1: rows.filter((r) => wantsPlan(r, 1) && !r.paidAt).length,
    interest2: rows.filter((r) => wantsPlan(r, 2) && !r.paidAt).length,
    interestUnspecified: clicked.filter((r) => r.plans.size === 0 && !r.paidAt).length,
    // a payment always went through checkout, also for rows from before checkouts were logged
    checkout: rows.filter((r) => r.checkout || r.paidAt).length,
    freeOnly: seen.filter((r) => !r.paidAt && !r.offerClickedAt && r.plans.size === 0).length,
    paid: paid.length,
    voucher: vouchers.length,
    paid1: paid.filter((r) => (r.tier ?? 1) === 1).length,
    paid2: paid.filter((r) => r.tier === 2).length,
    revenueCents: net.reduce((n, r) => n + (r.amountCents ?? 0), 0),
    refundRequested: rows.filter((r) => r.refundRequestedAt).length,
    refunded: rows.filter((r) => r.refundedAt).length,
    newsletter: rows.filter((r) => r.consentNewsletterAt).length,
    emailConfirmed: rows.filter((r) => r.emailConfirmedAt).length,
    helpfulYes: rows.filter((r) => r.helpful === true).length,
    helpfulNo: rows.filter((r) => r.helpful === false).length,
    scores,
    median,
    avg: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    high: scores.filter((s) => s >= 85).length,
  };
}

/** Clicked a plan (a payment implies it). */
export const clickedAny = (r: Row) => !!(r.offerClickedAt || r.plans.size > 0 || r.paidAt);
/** Interest in one plan: a click on it, or a payment for it. */
export const wantsPlan = (r: Row, plan: 1 | 2) => r.plans.has(plan) || (!!r.paidAt && (r.tier ?? 1) === plan);

/** Flow state of one submission, in words. */
export function flowState(r: Row): string {
  if (r.refundedAt) return "Refunded";
  if (r.paidAt && r.amountCents === 0) return r.status === "DELIVERED_PAID" ? "Voucher · delivered" : "Voucher";
  if (r.paidAt) return r.status === "DELIVERED_PAID" ? "Paid · delivered" : "Paid";
  if (r.checkout) return "Checkout";
  if (r.offerClickedAt || r.plans.size) return "Clicked a plan";
  if (r.offerViewedAt) return "Saw plans";
  if (r.freeViewedAt) return "Result seen";
  if (r.status === "PURGED") return "Deleted";
  return "Submitted";
}

export function planOfInterest(r: Row): "€15" | "€9" | "Clicked" | "Free" {
  if (r.paidAt) return r.tier === 2 ? "€15" : "€9";
  if (r.plans.has(2)) return "€15";
  if (r.plans.has(1)) return "€9";
  if (r.offerClickedAt) return "Clicked";
  return "Free";
}

export type Filters = { plan?: string; band?: string; country?: string; origin?: string; field?: string; q?: string };
export function applyFilters(rows: Row[], f: Filters) {
  return rows.filter((r) => {
    if (f.plan) {
      const p = planOfInterest(r);
      if (f.plan === "free" && p !== "Free") return false;
      if (f.plan === "1" && p !== "€9") return false;
      if (f.plan === "2" && p !== "€15") return false;
      if (f.plan === "paid" && !r.paidAt) return false;
    }
    if (f.band && scoreBand(r.score) !== f.band) return false;
    if (f.country && r.country !== f.country) return false;
    if (f.origin && originType(r.src) !== f.origin) return false;
    if (f.field && r.targetField !== f.field) return false;
    if (f.q && !`${r.id} ${r.src ?? ""} ${r.targetField} ${r.country}`.toLowerCase().includes(f.q.toLowerCase())) return false;
    return true;
  });
}
