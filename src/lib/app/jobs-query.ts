/**
 * Vagas v2 bar state (APP-516, PLANO_REDESIGN_UX_UI.md §6 Vagas): view, search and filters, all in the URL so a link
 * opens the same list and "back" undoes a change.
 *
 * - `view` (`?view=`): `foryou` (Para ti) · `all` (Todas) · `saved` (Guardadas) · `prepared` (Preparadas). Which views
 *   exist depends on the plan (`jobsViews`); the default is the first one, and the default is never written in the URL.
 * - `q` (`?q=`): title or company, accent and case insensitive, trimmed, at most 80 characters.
 * - `f` (`?f=can,new,tech`): `can` (Só as que posso, paid plans only), `new` (Novas esta semana) and one origin,
 *   `soji` (IA), `tech` (Tech & Startups) or `world` (Pelo mundo, APP-549). The origin is a single choice; more than one
 *   at once means "every origin" and is dropped.
 *
 * Pure functions, shared by the screen and the tests. Unknown values are dropped, never thrown.
 */
import { pickForYou } from "./for-you-pick";

export type JobsView = "foryou" | "all" | "saved" | "prepared";
export type JobsFilter = "can" | "new" | "soji" | "tech" | "world";
export const JOBS_ORIGINS = ["soji", "tech", "world"] as const;
export type JobsOrigin = (typeof JOBS_ORIGINS)[number] | null;

export type JobsQuery = { view: JobsView; q: string; can: boolean; fresh: boolean; origin: JobsOrigin };

export type JobsQueryCtx = {
  /** Paid plan (Pro or trial): For you, Preparadas and "Só as que posso" exist. */
  scored: boolean;
  /** Paid plan with target roles and at least one pick: "Para ti" exists and is the default view. */
  forYou: boolean;
};

/** "Novas esta semana": the same 7 days as the v1 "New this week" filter (`NEW_DAYS` in jobs-feed.ts). */
export const JOBS_NEW_DAYS = 7;
export const JOBS_Q_MAX = 80;

/** The views of the segmented control, in order. Free: Todas · Guardadas (no score, no AI preparation). */
export function jobsViews(ctx: JobsQueryCtx): JobsView[] {
  if (!ctx.scored) return ["all", "saved"];
  return ctx.forYou ? ["foryou", "all", "saved", "prepared"] : ["all", "saved", "prepared"];
}

export function defaultJobsView(ctx: JobsQueryCtx): JobsView {
  return jobsViews(ctx)[0];
}

type ParamsLike = { get(name: string): string | null };

/** Reads `view`, `q` and `f`; anything unknown or not allowed for the plan falls back to the default. */
export function parseJobsQuery(params: ParamsLike, ctx: JobsQueryCtx): JobsQuery {
  const views = jobsViews(ctx);
  const v = params.get("view");
  const view = views.includes(v as JobsView) ? (v as JobsView) : views[0];
  const q = (params.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, JOBS_Q_MAX);
  const f = new Set((params.get("f") ?? "").split(",").map((s) => s.trim()));
  const origins = JOBS_ORIGINS.filter((o) => f.has(o));
  return { view, q, can: ctx.scored && f.has("can"), fresh: f.has("new"), origin: origins.length === 1 ? origins[0] : null };
}

/**
 * Writes the query back into `base` (keeps every other parameter, e.g. `job` or `v2ready`) and returns the search
 * string without "?" ("" when nothing is left). Defaults are removed, so the clean URL is the default list.
 */
export function writeJobsQuery(base: string | URLSearchParams, query: JobsQuery, ctx: JobsQueryCtx): string {
  const p = new URLSearchParams(base);
  if (query.view === defaultJobsView(ctx)) p.delete("view");
  else p.set("view", query.view);
  const q = query.q.trim();
  if (q) p.set("q", q.slice(0, JOBS_Q_MAX));
  else p.delete("q");
  const f = jobsFilterList(query, ctx);
  if (f.length) p.set("f", f.join(","));
  else p.delete("f");
  return p.toString().replace(/%2C/gi, ",");
}

/** Active filters in URL order (`can`, `new`, origin). */
export function jobsFilterList(query: JobsQuery, ctx: Pick<JobsQueryCtx, "scored">): JobsFilter[] {
  const out: JobsFilter[] = [];
  if (query.can && ctx.scored) out.push("can");
  if (query.fresh) out.push("new");
  if (query.origin) out.push(query.origin);
  return out;
}

/** "Filtros · 2": how many filters are on (the search is not a filter; it has its own × button). */
export function jobsFilterCount(query: JobsQuery, ctx: Pick<JobsQueryCtx, "scored">): number {
  return jobsFilterList(query, ctx).length;
}

/** Folds case and accents, so "avaliacao" finds "Avaliação". */
export function foldSearch(s: string): string {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export type JobsQueryRow = {
  slug: string;
  title: string;
  company: string;
  createdAt: string;
  source: "soji" | "tech" | "world";
  status: string | null;
  matched: boolean;
  score: number | null;
  elig: { status: string } | null;
  /** APP-546 B: eligibility from the wizard answers (paid plans); false = goes last, hidden by "Só as que posso". */
  fit?: { eligible: boolean; reasons: { blocking: boolean }[] } | null;
};

export type JobsQueryResult<T> = {
  /** Rows of the view before search and filters (decides between the view's empty state and "no results"). */
  inView: T[];
  rows: T[];
};

/**
 * The rows to show: the view first (Para ti = the week's 10 best fits, `pickForYou`, of the chosen origin when there is one; Guardadas = on the board as
 * SAVED; Preparadas = an AI preparation exists), then search and filters. Order is kept as the server sorted it.
 */
export function applyJobsQuery<T extends JobsQueryRow>(jobs: T[], query: JobsQuery, opts: { now: Date; prepared: Record<string, string> }): JobsQueryResult<T> {
  let inView: T[];
  if (query.view === "foryou") {
    // APP-549 QA I2: with one origin chosen, Para ti is that origin's best fits (the week's 10 best of all origins
    // rarely include a Worldwide role, which left "Pelo mundo" empty).
    const pool = query.origin ? jobs.filter((j) => j.source === query.origin) : jobs;
    const top = new Set(pickForYou(pool).map((j) => j.slug));
    inView = jobs.filter((j) => top.has(j.slug));
  } else if (query.view === "saved") inView = jobs.filter((j) => j.status === "SAVED");
  else if (query.view === "prepared") inView = jobs.filter((j) => Boolean(opts.prepared[j.slug]));
  else inView = jobs;

  const needle = foldSearch(query.q.trim());
  const since = opts.now.getTime() - JOBS_NEW_DAYS * 86_400_000;
  const rows = inView.filter(
    (j) =>
      (!needle || foldSearch(`${j.title} ${j.company}`).includes(needle)) &&
      // APP-546 B: "Só as que posso" also hides roles the wizard answers rule out (workplace, country, visa).
      (!query.can || (j.elig?.status !== "no" && j.fit?.eligible !== false)) &&
      (!query.fresh || new Date(j.createdAt).getTime() >= since) &&
      (!query.origin || j.source === query.origin),
  );
  return { inView, rows };
}

/** Whether "Para ti" can exist for this list (paid plan, target roles, at least one pick). */
export function hasForYou<T extends JobsQueryRow>(jobs: T[], scored: boolean, hasProfile: boolean): boolean {
  return scored && hasProfile && pickForYou(jobs).length > 0;
}
