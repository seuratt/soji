import { MIN_N, platformOf, type PayIndex, type PayStat } from "@/lib/pay-index";

/**
 * "Pay against the market" on a job page (SEO-10). The role's listed hourly pay next to the Pay Index median of its field,
 * or of its platform when no field has enough priced roles. Below MIN_N roles, or when the role lists no hourly USD pay,
 * there is nothing honest to compare and the block is not shown.
 */
export type PayRole = {
  company: string;
  /** Field slugs in priority order (the first one is the job's primary field). */
  categories: string[];
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  /** Job meta; `payCadence: "per_task"` is not an hourly rate and is never compared with hourly medians. */
  meta?: unknown;
};

export type PayComparison = {
  low: number;
  high: number;
  stat: PayStat;
} & ({ basis: "field"; slug: string } | { basis: "platform"; name: string });

/** The role's hourly USD range, or null when it shows none (or is paid per task). */
export function hourlyRange(role: Pick<PayRole, "salaryMin" | "salaryMax" | "salaryCurrency" | "meta">) {
  if (role.salaryCurrency !== "USD") return null;
  const meta = role.meta && typeof role.meta === "object" ? (role.meta as { payCadence?: unknown }) : {};
  if (meta.payCadence === "per_task") return null;
  const a = role.salaryMin ?? role.salaryMax;
  const b = role.salaryMax ?? role.salaryMin;
  if (!a || !b) return null;
  return { low: Math.min(a, b), high: Math.max(a, b) };
}

/** Field first (in the job's own order), then platform, then nothing. */
export function payComparison(role: PayRole, index: Pick<PayIndex, "fields" | "platforms">): PayComparison | null {
  const range = hourlyRange(role);
  if (!range) return null;
  for (const slug of role.categories) {
    const field = index.fields.find((f) => f.category.slug === slug);
    if (field && field.stat.n >= MIN_N) return { ...range, stat: field.stat, basis: "field", slug };
  }
  const name = platformOf(role.company);
  const platform = index.platforms.find((p) => p.name === name);
  if (platform && platform.stat.n >= MIN_N) return { ...range, stat: platform.stat, basis: "platform", name };
  return null;
}

/** Positions (0–100 %) for the simple bar: the market's middle half, its median and the role's own range on one scale. */
export function payBar(c: Pick<PayComparison, "low" | "high" | "stat">) {
  const raw = Math.max(c.high, c.stat.p75, c.stat.median) * 1.1;
  // Hourly pay rounds to $25 steps; yearly or monthly pay (Worldwide roles) to a round step of its size ($250,000, not $242,025).
  const step = raw <= 500 ? 25 : 5 * 10 ** (Math.floor(Math.log10(raw)) - 1);
  const scale = Math.ceil(raw / step) * step || 1;
  const pct = (n: number) => Math.min(100, Math.max(0, (n / scale) * 100));
  return {
    scale,
    market: { left: pct(c.stat.p25), width: Math.max(pct(c.stat.p75) - pct(c.stat.p25), 1) },
    median: pct(c.stat.median),
    role: { left: pct(c.low), width: Math.max(pct(c.high) - pct(c.low), 1) },
  };
}

/** "The median for {field} roles on SOJI is $95/h (n=42, 29 November 2026)." — shared by the pay block and the job FAQ. */
export function payContextText(
  c: PayComparison,
  t: (key: string, values?: Record<string, string | number>) => string,
  label: string,
  date: string,
) {
  const values = { median: `$${Math.round(c.stat.median)}`, n: c.stat.n, date };
  return c.basis === "field" ? t("payField", { ...values, field: label }) : t("payPlatform", { ...values, platform: label });
}
