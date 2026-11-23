export type ClarityMetric = {
  metricName: string;
  information: Record<string, string>[];
};

export async function fetchClarityMetrics(
  numOfDays: 1 | 2 | 3,
  dimensions: string[] = [],
): Promise<ClarityMetric[] | null> {
  const token = process.env.CLARITY_API_TOKEN;
  if (!token) return null;

  const params = new URLSearchParams({ numOfDays: String(numOfDays) });
  dimensions.forEach((dim, i) => params.set(`dimension${i + 1}`, dim));

  const res = await fetch(
    `https://www.clarity.ms/export-data/api/v1/project-live-insights?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      next: { revalidate: 21600 },
    },
  );

  if (!res.ok) return null;
  const data = (await res.json()) as ClarityMetric[];
  return Array.isArray(data) ? data : null;
}

// --- Helpers for turning Clarity's raw shape into plain-language data -----
//
// Clarity's API returns metricName values in SCREAMING_CASE / camelCase
// (e.g. "DeadClickCount", "sessionsWithMetricPercentage") with no
// human-readable labels attached. These helpers find the right rows and
// numbers defensively (case-insensitive, tolerant of unexpected keys) so the
// page can translate them into plain English instead of guessing exact key
// casing everywhere it reads a value.

/** Find a metric entry by name, case-insensitively. */
export function findMetric(
  metrics: ClarityMetric[] | null | undefined,
  name: string,
): ClarityMetric | undefined {
  return metrics?.find((m) => m.metricName.toLowerCase() === name.toLowerCase());
}

/** First data row for a metric, or an empty object if missing. */
export function metricRow(
  metrics: ClarityMetric[] | null | undefined,
  name: string,
): Record<string, string> {
  return findMetric(metrics, name)?.information[0] ?? {};
}

/** Parse a Clarity numeric string field, defaulting to 0. */
export function num(value: string | undefined): number {
  if (value === undefined) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Format a duration in seconds as "Xm Ys" (or "Xs" under a minute). */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  if (minutes === 0) return `${secs}s`;
  return `${minutes}m ${secs}s`;
}

/** Format a 0-100 percentage string/number as "N%" (rounded). */
export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

// Keys on a dimension-breakdown row (e.g. Country, PageTitle, Device) that
// hold counts/metadata rather than the dimension's label itself.
const DIMENSION_META_KEYS = new Set([
  "sessionscount",
  "sessionswithmetricpercentage",
  "sessionswithoutmetricpercentage",
  "sessionspercentage",
  "pagesviews",
  "subtotal",
  "distinctusercount",
  "totalsessioncount",
  "totalbotsessioncount",
]);

export type DimensionRow = { label: string; count: number };

/**
 * Turn dimension-breakdown rows (Country, PageTitle, Browser, Device, OS...)
 * into { label, count } pairs, sorted by count descending. The dimension's
 * own key name isn't assumed (Clarity may key it by the dimension name, or
 * by "name") — we just take whichever non-numeric, non-metadata field is
 * present as the label, and whichever count-like field is present as count.
 */
export function toDimensionRows(rows: Record<string, string>[]): DimensionRow[] {
  return rows
    .map((row) => {
      let label: string | undefined;
      let count = 0;
      for (const [key, value] of Object.entries(row)) {
        const lower = key.toLowerCase();
        if (lower === "sessionscount" || lower === "count") {
          count = num(value);
        } else if (!DIMENSION_META_KEYS.has(lower) && value && Number.isNaN(Number(value))) {
          label = label ?? value;
        }
      }
      return label ? { label, count } : null;
    })
    .filter((row): row is DimensionRow => row !== null)
    .sort((a, b) => b.count - a.count);
}

/** The top (highest-count) label from a dimension breakdown, if any. */
export function topDimensionLabel(
  metrics: ClarityMetric[] | null | undefined,
  name: string,
): string | undefined {
  const rows = toDimensionRows(findMetric(metrics, name)?.information ?? []);
  return rows[0]?.label;
}

/**
 * How many sessions showed a behaviour (dead clicks, rage clicks...). In the metric rows `sessionsCount` is the number of sessions
 * measured, not the number that showed the behaviour: that is `sessionsWithMetricPercentage` of them. Reading `sessionsCount` as
 * "sessions with the problem" reported every signal as affecting every session.
 */
export function sessionsWithMetric(row: Record<string, string>): number {
  const measured = num(row.sessionsCount);
  const pct = Math.min(100, Math.max(0, num(row.sessionsWithMetricPercentage)));
  return Math.round((measured * pct) / 100);
}
