/**
 * Vagas v2 bar state (APP-516, PLANO_REDESIGN_UX_UI.md §6 Vagas): view, search and filters, all in the URL so a link
 * opens the same list and "back" undoes a change.
 *
 * - `view` (`?view=`): `foryou` (Para ti) · `all` (Todas) · `ai` (Vagas IA) · `remote` (Remotas) · `saved` (Guardadas) ·
 *   `prepared` (Preparadas). Which views exist depends on the plan (`jobsViews`); the default is the first one, and the
 *   default is never written in the URL. 04/12: `ai` and `remote` exist on every plan (`isAiJob`, `isRemoteJob`).
 * - View and origin never contradict each other (`jobsOriginFor`): Vagas IA has no origin (it is its own set: the SOJI
 *   board plus AI-training roles of the other origins), and Remotas has no "Pelo mundo" (the App's Worldwide rows are
 *   hybrid / on-site; remote Worldwide roles are the Tech & Startups ones). A dropped origin is never written back.
 * - `q` (`?q=`): title or company, accent and case insensitive, trimmed, at most 80 characters.
 * - `f` (`?f=can,new,tech`): `can` (Só as que posso, paid plans only), `new` (Novas esta semana) and one origin,
 *   `soji` (IA), `tech` (Tech & Startups) or `world` (Pelo mundo, APP-549). The origin is a single choice; more than one
 *   at once means "every origin" and is dropped.
 *
 * Pure functions, shared by the screen and the tests. Unknown values are dropped, never thrown.
 */
import { pickForYou } from "./for-you-pick";

export type JobsView = "foryou" | "all" | "ai" | "remote" | "saved" | "prepared";
export type JobsFilter = "can" | "new" | "soji" | "tech" | "world";
export const JOBS_ORIGINS = ["soji", "tech", "world"] as const;
export type JobsOrigin = (typeof JOBS_ORIGINS)[number] | null;

export type JobsQuery = { view: JobsView; q: string; can: boolean; fresh: boolean; origin: JobsOrigin };

export type JobsQueryCtx = {
  /** Paid plan (Pro or trial): For you, Preparadas and "Só as que posso" exist. */
  scored: boolean;
  /** Paid plan with target roles and at least one pick: "Para ti" exists and is the default view. */
  forYou: boolean;
  /** Onda A · free plan with match levels: "Para ti" exists (by level), nothing else of the paid views. */
  teaser?: boolean;
};

/** "Novas esta semana": the same 7 days as the v1 "New this week" filter (`NEW_DAYS` in jobs-feed.ts). */
export const JOBS_NEW_DAYS = 7;
export const JOBS_Q_MAX = 80;

/** The views of the segmented control, in order. Free: Todas · IA · Remotas · Guardadas (no score, no AI preparation). */
export function jobsViews(ctx: JobsQueryCtx): JobsView[] {
  if (!ctx.scored) return ctx.teaser && ctx.forYou ? ["foryou", "all", "ai", "remote", "saved"] : ["all", "ai", "remote", "saved"];
  return ctx.forYou ? ["foryou", "all", "ai", "remote", "saved", "prepared"] : ["all", "ai", "remote", "saved", "prepared"];
}

/**
 * The origin a view allows (04/12): Vagas IA → none (the view is its own set of origins); Remotas → SOJI or Tech &
 * Startups only (no Worldwide row in the App is remote); every other view keeps the chosen origin.
 */
export function jobsOriginFor(view: JobsView, origin: JobsOrigin): JobsOrigin {
  if (view === "ai") return null;
  if (view === "remote" && origin === "world") return null;
  return origin;
}

/** The origins the Origem section offers in a view (Vagas IA: none, so the section hides). */
export function jobsOriginsFor(view: JobsView): readonly NonNullable<JobsOrigin>[] {
  return JOBS_ORIGINS.filter((o) => jobsOriginFor(view, o) === o);
}

/** The row fields the IA and Remotas views read (the APP-553 facets, computed on the server per source). */
export type JobsKindRow = {
  source: "soji" | "tech" | "world";
  remote?: boolean | null;
  facets?: { modes: readonly string[]; areas: readonly string[] } | null;
};

/**
 * Vagas IA (04/12): every role of the SOJI board (`source` "soji", the AI-training and AI jobs board), plus Tech &
 * Startups and Worldwide roles whose title is AI-training work (facet area `ai_training`, area-concepts.ts: trainer,
 * annotator, rater, evaluator next to an AI word; never AI engineering).
 */
export function isAiJob(j: JobsKindRow): boolean {
  return j.source === "soji" || !!j.facets?.areas.includes("ai_training");
}

/**
 * Remotas (04/12): the work mode facet says remote (the same rule as the panel's "Remoto" filter, `matchesGroup`). Rows
 * without facets: the row's `remote` flag (Worldwide rows in the App are never remote).
 */
export function isRemoteJob(j: JobsKindRow): boolean {
  if (j.facets) return j.facets.modes.includes("remote");
  return j.source !== "world" && j.remote === true;
}

/** Filters no remote role can match (a city, or work modes without "remote"): the server returns no page without reading. */
export function remoteImpossible(f: { city: string | null; modes: readonly string[] } | undefined): boolean {
  return !!f && (!!f.city || (f.modes.length > 0 && !f.modes.includes("remote")));
}

/**
 * How Remotas reaches the world store's remote roles (04/12): `off` outside Remotas or with one origin chosen (most remote
 * pages are Worldwide rows, so an origin keeps the loaded rows); `auto` = the first page loads by itself (a search, "Novas"
 * or a panel filter: the loaded rows alone would be a handful); `button` = "Ver mais vagas remotas" asks.
 */
export function remotePaging(query: Pick<JobsQuery, "view" | "origin" | "q" | "fresh">, panelFilters: number): "off" | "auto" | "button" {
  if (query.view !== "remote" || jobsOriginFor(query.view, query.origin) !== null) return "off";
  return panelFilters > 0 || query.q.trim() !== "" || query.fresh ? "auto" : "button";
}

/**
 * The Remotas caption total when no search or filter narrows the list (04/12): every remote role of the world store (the
 * facets snapshot; the Tech rows are its mirrors) plus the SOJI board's remote roles shown, which live elsewhere. null =
 * count the rows shown: while paging by itself (search, "Novas", panel filters), before the snapshot answers, and with
 * "Só as que posso" (the snapshot knows nothing of the person's eligibility).
 */
export function remoteCaptionTotal(o: { paging: "off" | "auto" | "button"; can: boolean; total: number | null; sojiShown: number }): number | null {
  return o.paging === "button" && !o.can && o.total != null ? o.total + o.sojiShown : null;
}

/**
 * Todas's caption total (04/12, product owner: remote roles are part of every role): the exact count Todas already had (SOJI
 * and Tech rows here + every Worldwide hybrid / on-site role from the cube) with the loaded Tech rows swapped for every remote
 * role of the world store (facets snapshot; the Tech rows are its mirrors, so they are not counted twice). null = no exact
 * total: no exact Worldwide count, no snapshot yet, a search, "Novas" or panel filters (the snapshot has no filters), or
 * "Só as que posso" (the snapshot knows nothing of the person's eligibility, as in Remotas).
 */
export function allCaptionTotal(o: { worldExact: number | null; localTech: number; remoteTotal: number | null; narrowed: boolean; can: boolean; origin?: string | null }): number | null {
  // An origin chosen (Pelo mundo): the snapshot's remote total also counts the Tech mirrors, which that origin hides.
  if (o.worldExact == null || o.remoteTotal == null || o.narrowed || o.can || o.origin) return null;
  return Math.max(o.worldExact, o.worldExact - o.localTech + o.remoteTotal);
}

/**
 * Whether Remotas may page the world store (04/12): the remote total from the facets snapshot decides once it arrives
 * (0 = section off, database unavailable or no remote role); until then, the signal Todas uses (Worldwide roles known).
 */
export function remoteAvailable(total: number | null, worldOn: boolean): boolean {
  return total != null ? total > 0 : worldOn;
}

/** "Só as que posso" in Remotas: automatic pages per click, while fewer than this many new rows show. */
export const REMOTE_AUTO_PAGES = 3;
export const REMOTE_AUTO_MIN = 10;
/** One click of "Ver mais vagas remotas": its pages' key, the rows shown when it started, automatic pages left. */
export type RemoteChain = { key: string; base: number; left: number };

/**
 * After a Remotas page (04/12, pure): with "Só as que posso" the server does not filter eligibility, so a page may show few
 * rows. While the click's pages show fewer than REMOTE_AUTO_MIN new rows, load the next one by itself ("next"), at most
 * REMOTE_AUTO_PAGES times; then "stalled" (the button says "Continuar a procurar"). "idle" otherwise.
 */
export function remoteChainStep(s: { chain: RemoteChain | null; key: string; pagesKey: string; busy: boolean; done: boolean; slow: boolean; can: boolean; visible: number }): "next" | "stalled" | "idle" {
  const c = s.chain;
  if (!c || !s.can || c.key !== s.key || s.pagesKey !== s.key || s.busy || s.done || s.slow) return "idle";
  if (s.visible - c.base >= REMOTE_AUTO_MIN) return "idle";
  return c.left > 0 ? "next" : "stalled";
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
  return { view, q, can: ctx.scored && f.has("can"), fresh: f.has("new"), origin: jobsOriginFor(view, origins.length === 1 ? origins[0] : null) };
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

/** Active filters in URL order (`can`, `new`, origin). An origin the view does not allow is left out (`jobsOriginFor`). */
export function jobsFilterList(query: JobsQuery, ctx: Pick<JobsQueryCtx, "scored">): JobsFilter[] {
  const out: JobsFilter[] = [];
  if (query.can && ctx.scored) out.push("can");
  if (query.fresh) out.push("new");
  const origin = jobsOriginFor(query.view, query.origin);
  if (origin) out.push(origin);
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

export type JobsQueryRow = JobsKindRow & {
  slug: string;
  title: string;
  company: string;
  createdAt: string;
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
 * SAVED; Preparadas = an AI preparation exists; Vagas IA = `isAiJob`; Remotas = `isRemoteJob`), then search and filters.
 * Order is kept as the server sorted it.
 */
export function applyJobsQuery<T extends JobsQueryRow>(jobs: T[], query: JobsQuery, opts: { now: Date; prepared: Record<string, string> }): JobsQueryResult<T> {
  let inView: T[];
  const origin = jobsOriginFor(query.view, query.origin);
  if (query.view === "foryou") {
    // APP-549 QA I2: with one origin chosen, Para ti is that origin's best fits (the week's 10 best of all origins
    // rarely include a Worldwide role, which left "Pelo mundo" empty).
    const pool = query.origin ? jobs.filter((j) => j.source === query.origin) : jobs;
    const top = new Set(pickForYou(pool).map((j) => j.slug));
    inView = jobs.filter((j) => top.has(j.slug));
  } else if (query.view === "saved") inView = jobs.filter((j) => j.status === "SAVED");
  else if (query.view === "prepared") inView = jobs.filter((j) => Boolean(opts.prepared[j.slug]));
  else if (query.view === "ai") inView = jobs.filter(isAiJob);
  else if (query.view === "remote") inView = jobs.filter(isRemoteJob);
  else inView = jobs;

  const needle = foldSearch(query.q.trim());
  const since = opts.now.getTime() - JOBS_NEW_DAYS * 86_400_000;
  const rows = inView.filter(
    (j) =>
      (!needle || foldSearch(`${j.title} ${j.company}`).includes(needle)) &&
      // APP-546 B: "Só as que posso" also hides roles the wizard answers rule out (workplace, country, visa).
      (!query.can || (j.elig?.status !== "no" && j.fit?.eligible !== false)) &&
      (!query.fresh || new Date(j.createdAt).getTime() >= since) &&
      (!origin || j.source === origin),
  );
  return { inView, rows };
}

/** Whether "Para ti" can exist for this list (paid plan, target roles, at least one pick). */
export function hasForYou<T extends JobsQueryRow>(jobs: T[], scored: boolean, hasProfile: boolean, teaser = false): boolean {
  return ((scored && hasProfile) || teaser) && pickForYou(jobs).length > 0;
}
