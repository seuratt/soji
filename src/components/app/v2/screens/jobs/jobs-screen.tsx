"use client";

import { LockedStrong } from "./locked-strong";
import { STRONG_FREE } from "@/lib/app/onda-a";
import * as React from "react";
import { ONDA_A_COPY } from "@/lib/app/copy-onda-a";
import { useSearchParams } from "next/navigation";
import { BellRing } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Button } from "@/components/app/v2/ui/button";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { SojiJob } from "@/lib/app/jobs-feed";
import {
  applyJobsQuery,
  hasForYou,
  JOBS_Q_MAX,
  jobsFilterCount,
  jobsOriginsFor,
  jobsViews,
  remotePaging,
  remoteCaptionTotal,
  allCaptionTotal,
  remoteAvailable,
  remoteChainStep,
  type RemoteChain,
  parseJobsQuery,
  writeJobsQuery,
  type JobsQuery,
  type JobsQueryCtx,
  type JobsView,
} from "@/lib/app/jobs-query";
import { parseCompare, toggleCompare, writeCompare } from "@/lib/app/jobs-compare";
import { useUrlLayer } from "@/components/app/v2/hooks/use-url-layer";
import { JobsList, type JobsEmptyKind } from "./jobs-list";
import { barKind, JobsToolbar, type JobsAlerts, type JobsKind, type JobsQuickFilters } from "./jobs-toolbar";
import { CompareBar, CompareDialog } from "./compare";
import { JobsFilters } from "./jobs-filters";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { FilterChips, FilterOption, FilterSection } from "@/components/app/v2/ui/filter-panel";
import { activeChips, addCounts, EMPTY_FILTERS, facetCounts, jobFiltersCount, matchesFilters, parseJobFilters, writeJobFilters, WORLDWIDE, type FacetCounts, type FilterChip, type JobFilters } from "@/lib/app/job-filters";
import { JOB_FILTERS_COPY, type JobFiltersCopy } from "@/lib/app/copy-job-filters";
import { appLocale } from "@/lib/app/copy";
import { useAppWidth } from "@/components/app/v2/hooks/use-app-width";
import { worldBusyText } from "@/lib/world/busy-copy";

type C = (typeof JOBS_COPY)["en"];
type AlertFreq = "DAILY" | "WEEKLY" | "OFF";

export const JOBS_SEARCH_DEBOUNCE = 250;
/** Countries listed in the bar's País menu (the panel has them all). */
const QUICK_COUNTRIES = 12;

export type JobsScreenProps = {
  jobs: SojiJob[];
  c: C;
  locale: string;
  now: string;
  /** Paid plan (Pro or trial): eligibility, order by fit, compare, Para ti, Preparadas. */
  scored: boolean;
  /** Onda A · free plan with match levels: "Para ti" by level, the level on each fit's row (the % stays Pro). */
  teaser?: boolean;
  /** Pedro 14/12: strong matches past the best 2 (free plan), shown blurred in "Para ti" after the 2. */
  lockedStrong?: number;
  billingHref?: string;
  hasProfile: boolean;
  /** Job slug → AI preparation state (paid plans), for the Preparadas view. */
  prepared?: Record<string, string>;
  /** Job alerts (paid plans that can edit them). Absent: no Alertas button. */
  alerts?: { value: AlertFreq; onChange: (v: AlertFreq) => void };
  /** A locked Pro tool was chosen on the free plan (opens the plan page). */
  onLocked: () => void;
  onOpen: (slug: string) => void;
  /** "Abrir" in the compare dialog: the client pushes the panel entry (QA M7). Defaults to `onOpen`. */
  onOpenFromCompare?: (slug: string) => void;
  /**
   * APP-549 · Worldwide roles: database counts per "q|fresh" (QA I3; `requestCount` asks for a missing one), "Ver mais"
   * (next database page for the current search and "Novas"; `key` = the "q|fresh" the pages belong to), `mixed` (free
   * plan without a known country, QA M5) and `pending` (compare refs still being fetched, QA B1).
   */
  /** QA M1: paid plan without the wizard's "Onde e como" answers. */
  whereUnknown?: boolean;
  world?: {
    /** Roles the account can reach at all (no search, no filter): 0 hides "Pelo mundo". */
    total: number;
    counts: Record<string, { n: number; atLeast: boolean }>;
    requestCount: (q: string, fresh: boolean) => void;
    more: (q: string, fresh: boolean, filters?: string, origin?: "world" | null) => void;
    busy: boolean;
    done: boolean;
    /** The last page was cut short by the time limit (or failed): the list says so and offers to keep going. */
    slow?: boolean;
    key: string;
    mixed: boolean;
    pending: ReadonlySet<string>;
    /** APP-553: Worldwide counts per "filters|q|fresh" (snapshot cube) and the call that asks for a missing one. */
    facets?: Record<string, { counts: FacetCounts | null; cities: { city: string; n: number }[] }>;
    requestFacets?: (filters: string, q: string, fresh: boolean) => void;
  };
  /** APP-553: countries the person may work in without a visa (null: none in the profile; the visa filter invites). */
  visaRights?: string[] | null;
  profileWhereHref?: string;
  worldBusy?: boolean;
  onRetryWorld?: () => void;
  /**
   * 04/12 · Vagas › Remotas: the world store's remote roles, page by page ("Ver mais vagas remotas"; `key` = the
   * "q|fresh|filters" the pages belong to) and their total from the facets snapshot (null until it arrives).
   */
  remote?: { total: number | null; requestTotal: () => void; more: (q: string, fresh: boolean, filters?: string, how?: { base?: number; auto?: boolean }) => void; busy: boolean; done: boolean; slow: boolean; key: string; chain?: RemoteChain | null };
  /** 02/12: more scored Worldwide rows on the server (fits first); `left` = how many are not loaded yet. */
  fitMore?: { left: number; busy: boolean; failed: boolean; done: boolean; more: () => void };
};

/**
 * Updates the URL without a server round trip: Next keeps `useSearchParams` in sync with `history.pushState` /
 * `replaceState`, and the list is filtered on the client. View and filter changes push (back undoes them); typing replaces.
 */
function setUrl(search: string, mode: "push" | "replace") {
  const url = `${window.location.pathname}${search ? `?${search}` : ""}`;
  if (url === `${window.location.pathname}${window.location.search}`) return;
  if (mode === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

/**
 * Vagas v2: page header (+ Alertas from 900 px), the bar (APP-516: view, search, Filtros; state in the URL) and the
 * list (APP-515). The panel (APP-517) and the compare bar (APP-518) plug in here. The selection to compare (max 3)
 * lives here so the compare bar can read it.
 */
export function JobsScreen({ jobs: allJobs, c, locale, now, scored, teaser = false, lockedStrong = 0, billingHref = "", hasProfile, prepared = {}, alerts, onLocked, onOpen, onOpenFromCompare, world, whereUnknown = false, visaRights = null, profileWhereHref = "", worldBusy = false, onRetryWorld, fitMore, remote }: JobsScreenProps) {
  const params = useSearchParams();
  const jobs = allJobs;
  const ctx: JobsQueryCtx = React.useMemo(() => ({ scored, teaser, forYou: hasForYou(jobs, scored, hasProfile, teaser) }), [jobs, scored, hasProfile, teaser]);
  const query = React.useMemo(() => parseJobsQuery(params, ctx), [params, ctx]);
  const levelCopy = React.useMemo(() => {
    const o = ONDA_A_COPY[appLocale(locale)];
    return { text: o.levelShort, label: o.level, locked: o.lockedPctLabel, caption: o.forYouCaption, o };
  }, [locale]);
  // APP-553: the filters of the panel (country, city, mode, kind, area, sector, level, salary, visa), also in the URL.
  const filters = React.useMemo(() => parseJobFilters(params), [params]);
  const filtersQS = React.useMemo(() => writeJobFilters("", filters), [filters]);
  const v = JOB_FILTERS_COPY[appLocale(locale)];
  // Distill 2026-12-13 (Pedro): three views. Vagas IA and Remotas stay lists of their own underneath (paging, empty
  // states) but read as Todas + a toggle in the bar; Preparadas moved to Candidaturas (page.tsx redirects old links).
  const views = jobsViews(ctx).filter((x) => x !== "ai" && x !== "remote" && x !== "prepared");
  const t = c.v2.bar;

  // The box shows what is typed at once; the URL (and the list) follow 250 ms later.
  const [search, setSearch] = React.useState(query.q);
  const typed = React.useRef(query.q);
  React.useEffect(() => {
    // Back/forward or a link changed q: the box follows, unless it is what was just typed.
    if (query.q !== typed.current.replace(/\s+/g, " ").trim().slice(0, JOBS_Q_MAX)) {
      typed.current = query.q;
      setSearch(query.q);
    }
  }, [query.q]);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const commit = React.useCallback(
    (next: JobsQuery, mode: "push" | "replace", nextFilters?: JobFilters) => {
      const search = writeJobsQuery(window.location.search, next, ctx);
      setUrl(nextFilters ? writeJobFilters(search, nextFilters) : search, mode);
    },
    [ctx],
  );
  // Every change starts from the URL as it is now, not from the last render: Next applies history updates in a
  // transition, so two quick clicks in the Filtros menu would otherwise drop the first one.
  const current = React.useCallback(() => parseJobsQuery(new URLSearchParams(window.location.search), ctx), [ctx]);
  const onSearch = (text: string) => {
    setSearch(text);
    typed.current = text;
    if (timer.current) clearTimeout(timer.current);
    const run = () => commit({ ...current(), q: text }, "replace");
    if (!text) run(); // clearing is instant (× and Esc)
    else timer.current = setTimeout(run, JOBS_SEARCH_DEBOUNCE);
  };
  // Changing the view keeps the search and the filters (acceptance criterion).
  const onView = (view: JobsView) => commit({ ...current(), q: typed.current, view }, "push");
  /** Vagas IA / Remotas toggles: one at a time; off = Todas. Keeps the search and the filters. */
  const onKind = (kind: JobsKind | null) => commit({ ...current(), q: typed.current, view: kind ?? "all" }, "push");
  const onFilters = (patch: Partial<Pick<JobsQuery, "can" | "fresh" | "origin">>) => commit({ ...current(), q: typed.current, ...patch }, "push");
  const clearFilters = () => commit({ ...current(), q: typed.current, can: false, fresh: false, origin: null }, "push", EMPTY_FILTERS);
  /** APP-553: one change in the panel (a history entry, so "back" undoes it). */
  const onPanelFilters = (next: JobFilters) => commit({ ...current(), q: typed.current }, "push", next);
  /** Empty-state actions: clear search and filters, optionally moving to another view (one history entry). */
  const clearAll = (view?: JobsView) => {
    if (timer.current) clearTimeout(timer.current);
    setSearch("");
    typed.current = "";
    const now = current();
    focusAfter.current = true;
    commit({ ...now, view: view ?? now.view, q: "", can: false, fresh: false, origin: null }, "push", EMPTY_FILTERS);
  };

  const { inView, rows: queried } = React.useMemo(() => applyJobsQuery(jobs, query, { now: new Date(now), prepared }), [jobs, query, now, prepared]);
  const rows = React.useMemo(() => queried.filter((j) => matchesFilters(j, filters)), [queried, filters]);

  // The empty state's button (or "Limpar seleção") disappears with what it cleared; focus moves to the first row's
  // title when there are rows, otherwise to the checked view (QA I1). Runs once the new list has rendered.
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const focusAfter = React.useRef(false);
  const focusList = React.useCallback(() => {
    const root = bodyRef.current;
    const target = root?.querySelector<HTMLElement>(".v2-row-hit") ?? root?.querySelector<HTMLElement>('[data-slot="v2-seg-item"][data-state="on"]');
    target?.focus();
  }, []);
  React.useEffect(() => {
    if (!focusAfter.current) return;
    focusAfter.current = false;
    focusList();
  }, [rows, focusList]);
  const panelCount = jobFiltersCount(filters);
  const filterCount = jobsFilterCount(query, ctx) + panelCount;
  // "Filtros · N" counts only what lives behind the button: the quick filters in the bar (País, Novas, IA, Remotas) show
  // their own pressed state.
  const hiddenCount = jobFiltersCount({ ...filters, countries: [], city: null }) + (query.can ? 1 : 0) + (query.origin ? 1 : 0) + (barKind(query.view) ? 1 : 0);
  // APP-549 · counts per origin for the Filtros menu (QA I3): what each origin would show with the current view, filters
  // and search. Pelo mundo in Todas (without "Só as que posso") counts in the database with the same search and "Novas",
  // since "Ver mais" reaches all of them; elsewhere it counts the loaded rows like the other origins.
  const worldKey = `${query.q}|${query.fresh}`;
  const requestCount = world?.requestCount;
  // 04/12: Todas's "Ver mais" pages the Worldwide hybrid / on-site roles AND the remote roles, merged on the server
  // (`moreAllForAccount`); Remotas pages the remote roles alone (`remote`, below); Vagas IA filters the loaded rows.
  const dbWorld = query.view === "all" && !query.can;
  React.useEffect(() => {
    if (dbWorld) requestCount?.(query.q, query.fresh);
  }, [dbWorld, requestCount, query.q, query.fresh]);
  // APP-553 · Worldwide with the panel filters: the next database pages carry the filters (never only the loaded rows), and
  // the counts come from the snapshot cube. Only in Todas without "Só as que posso" (as the Origem counts), and when the
  // origin includes Worldwide.
  const pageKey = `${query.q}|${query.fresh}|${filtersQS}`;
  const worldViaDb = dbWorld && (query.origin === null || query.origin === "world") && (world?.total ?? 0) + jobs.filter((j) => j.source === "world").length > 0;
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const facetKey = `${filtersQS}|${query.q}|${query.fresh}`;
  const requestFacets = world?.requestFacets;
  React.useEffect(() => {
    // L1/I1: always, so the totals (caption, panel, Origem) include every Worldwide role, not the loaded ones.
    if (worldViaDb) requestFacets?.(filtersQS, query.q, query.fresh);
  }, [worldViaDb, filtersOpen, panelCount, requestFacets, filtersQS, query.q, query.fresh]);
  const worldFacets = worldViaDb ? world?.facets?.[facetKey] : undefined;
  const moreWorld = world?.more;
  // 04/12: Todas's pages per origin ("Pelo mundo" skips the Tech mirrors on the server), so the origin is in their key.
  const worldOrigin = query.origin === "world" ? "world" : null;
  const worldPageKey = `${pageKey}|${worldOrigin ?? ""}`;
  React.useEffect(() => {
    if (worldViaDb && panelCount > 0) void moreWorld?.(query.q, query.fresh, filtersQS, worldOrigin);
    // Only when the filters, search, "Novas" or origin change (a new key restarts the pages).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worldViaDb, panelCount > 0, filtersQS, query.q, query.fresh, worldOrigin]);
  // 04/12 · Remotas pages the world store's remote roles (every origin but SOJI's own board; with one origin chosen the
  // list stays on the loaded rows, since most remote pages are Worldwide rows). With a search, "Novas" or panel filters the
  // first page loads by itself (the loaded rows alone would be a handful); otherwise "Ver mais vagas remotas" asks.
  // Hidden when the world store is off or unavailable (`remoteAvailable`: the snapshot's remote total, or Todas's signal).
  const remoteOn = !!remote && remoteAvailable(remote.total, (world?.total ?? 0) > 0 || allJobs.some((j) => j.source === "world"));
  const paging = remoteOn ? remotePaging(query, panelCount) : "off";
  const remoteView = paging !== "off";
  const remoteAuto = paging === "auto";
  const requestRemoteTotal = remote?.requestTotal;
  const inRemotas = query.view === "remote";
  // 04/12 · Todas's "Ver mais" pages the remote roles too (merged with the Worldwide ones on the server), so its total needs
  // the remote snapshot as well.
  const remoteInAll = query.view === "all" && worldViaDb && remoteOn;
  React.useEffect(() => {
    if (inRemotas || remoteInAll) requestRemoteTotal?.();
  }, [inRemotas, remoteInAll, requestRemoteTotal]);
  const moreRemote = remote?.more;
  const remoteMine = remote?.key === pageKey;
  const remoteDone = remoteMine && !!remote?.done;
  // One click (or the first page that loads by itself) = one chain: with "Só as que posso" up to REMOTE_AUTO_PAGES more
  // pages load by themselves while it shows fewer than REMOTE_AUTO_MIN new rows (`remoteChainStep`, state in JobsClient).
  const startRemote = () => void moreRemote?.(query.q, query.fresh, filtersQS, { base: rows.length });
  // The first page loads by itself with a search, "Novas" or panel filters, and whenever Remotas shows no row yet (never
  // the "no remote role" state while pages remain). Cached pages of the same key are kept (switching views reloads nothing).
  const remoteKick = remoteView && (remoteAuto || rows.length === 0) && !remoteMine;
  React.useEffect(() => {
    if (remoteKick) void moreRemote?.(query.q, query.fresh, filtersQS, { base: rows.length });
    // Only when the key changes (a new search, "Novas" or filters restart the pages).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remoteKick, pageKey]);
  const chainStep = remoteView ? remoteChainStep({ chain: remote?.chain ?? null, key: pageKey, pagesKey: remote?.key ?? "", busy: !!remote?.busy, done: !!remote?.done, slow: !!remote?.slow, can: query.can, visible: rows.length }) : "idle";
  React.useEffect(() => {
    if (chainStep === "next") void moreRemote?.(query.q, query.fresh, filtersQS, { auto: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chainStep]);
  const counts: FacetCounts = React.useMemo(() => {
    const exact = worldFacets?.counts ?? null;
    const local = exact ? queried.filter((j) => j.source !== "world") : queried;
    return addCounts(facetCounts(local, filters), exact);
  }, [queried, filters, worldFacets]);
  const noWorldCount = worldViaDb && !!worldFacets && !worldFacets.counts;
  const cities = React.useMemo(() => {
    const m = new Map<string, number>();
    for (const [city, n] of Object.entries(counts.city)) m.set(city, n);
    for (const x of worldFacets?.cities ?? []) if (!worldFacets?.counts) m.set(x.city, Math.max(m.get(x.city) ?? 0, x.n));
    return [...m.entries()].map(([city, n]) => ({ city, n })).sort((a, b) => b.n - a.n).slice(0, 60);
  }, [counts.city, worldFacets]);
  const rights = React.useMemo(() => (visaRights ? new Set(visaRights) : null), [visaRights]);
  // L1/L7: the real total with these filters: SOJI/Tech rows here + every Worldwide role (cube) when that count is exact.
  const worldExact = worldViaDb && !!worldFacets?.counts;
  // Remotas without search or filters: the snapshot's remote roles plus the SOJI board's (`remoteCaptionTotal`).
  const remoteAll = remoteCaptionTotal({ paging, can: query.can, total: remote?.total ?? null, sojiShown: rows.filter((j) => j.source === "soji").length });
  // Todas: the exact total with every remote role (`allCaptionTotal`); with a search or filters the remote part is unknown,
  // so the caption says "N+" until the pages end.
  const allTotal = remoteInAll ? allCaptionTotal({ worldExact: worldExact ? counts.total : null, localTech: queried.filter((j) => j.source === "tech").length, remoteTotal: remote?.total ?? null, narrowed: panelCount > 0 || query.q !== "" || query.fresh, can: query.can, origin: query.origin }) : null;
  const listTotal = allTotal != null ? Math.max(allTotal, rows.length) : worldExact ? counts.total : remoteAll != null ? Math.max(remoteAll, rows.length) : rows.length;
  const pageLoaded = !worldViaDb || world?.key === worldPageKey || panelCount === 0;
  const totalAtLeast = worldViaDb && !(world?.done && world.key === worldPageKey) && (!worldExact || (remoteInAll && allTotal == null));
  const narrow = useAppWidth() !== "wide";
  const intl = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en";
  const regionNames = React.useMemo(() => new Intl.DisplayNames([intl], { type: "region" }), [intl]);
  const countryName = React.useCallback((code: string) => (code === WORLDWIDE ? v.worldwide : regionNames.of(code) ?? code), [regionNames, v.worldwide]);
  const nfmt = React.useMemo(() => new Intl.NumberFormat(intl), [intl]);
  const fmtN = (n: number) => nfmt.format(n);
  const chips = React.useMemo(() => activeChips(filters).map((ch) => ({ key: `${ch.group}:${ch.value}`, label: chipLabel(ch, v, countryName, nfmt, filters), remove: () => onPanelFilters(ch.remove()) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filters, v, countryName, nfmt]);

  const originCounts = React.useMemo(() => {
    const all = applyJobsQuery(jobs, { ...query, origin: null }, { now: new Date(now), prepared }).rows;
    const n = (o: SojiJob["source"]) => all.filter((j) => j.source === o).length;
    const loadedWorld = n("world");
    const db = dbWorld ? world?.counts[worldKey] : undefined;
    // APP-553: with panel filters, the Worldwide count is the cube's (all filters applied), when it can be exact.
    const filtered = worldFacets?.counts ? worldFacets.counts.total : panelCount > 0 ? null : undefined;
    const n2 = (o: SojiJob["source"]) => (panelCount > 0 ? all.filter((j) => j.source === o && matchesFilters(j, filters)).length : n(o));
    return {
      soji: n2("soji"),
      tech: n2("tech"),
      world: filtered != null ? Math.max(filtered, n2("world")) : filtered === null ? n2("world") : db ? Math.max(db.n, loadedWorld) : loadedWorld,
      worldAtLeast: !!db?.atLeast,
      worldOn: (world?.total ?? 0) > 0 || jobs.some((j) => j.source === "world"),
    };
  }, [jobs, query, now, prepared, dbWorld, world?.counts, world?.total, worldKey, panelCount, worldFacets, filters]);
  // The Origem section shows when more than one origin has roles (or when Tech exists, as before APP-549). 04/12: the
  // view decides which origins make sense (`jobsOriginsFor`): none in Vagas IA, no "Pelo mundo" in Remotas.
  const viewOrigins = jobsOriginsFor(query.view);
  const showOrigins = viewOrigins.length > 1 && (originCounts.worldOn || jobs.some((j) => j.source === "tech") || [originCounts.soji, originCounts.tech].filter((n) => n > 0).length > 1);
  const narrowed = filterCount > 0 || query.q !== "";

  // Empty: the view's own state (nothing saved / prepared yet, no AI or remote role open) only when the view itself is
  // empty; otherwise "no results".
  // 04/12: Remotas says "no remote role" only once the server has no more pages (or cannot page at all).
  const remotePending = remoteView && !remoteDone;
  const viewEmpty = inView.length === 0 && (query.view === "saved" || query.view === "prepared" || query.view === "ai" || (query.view === "remote" && !remotePending));
  // By cause (QA M1): search only → "Nenhuma vaga com «q»" + "Limpar pesquisa"; any filter → "… limpa os filtros" + "Limpar filtros".
  // QA I2: Para ti with one origin and no fit of that origin → its own state ("Ainda não há vagas pelo mundo para o teu
  // perfil · Ver todas pelo mundo"), never "no results for this search" when nothing was searched.
  const originEmpty = query.view === "foryou" && query.origin !== null && inView.length === 0 && !query.q;
  const empty: JobsEmptyKind = viewEmpty
    ? (query.view as "saved" | "prepared" | "ai" | "remote")
    : originEmpty
      ? (`foryou-${query.origin}` as JobsEmptyKind)
      : filterCount === 0 && query.q
        ? "search"
        : "none";
  const firstView = views[0];
  // Vagas IA and Remotas empty → Todas (the first view could be Para ti, which is narrower still).
  const emptyAction = viewEmpty
    ? { onClick: () => clearAll(query.view === "ai" || query.view === "remote" ? "all" : firstView) }
    : originEmpty
      ? { onClick: () => commit({ ...current(), q: typed.current, view: "all" }, "push") }
      : narrowed
        ? { onClick: () => clearAll() }
        : undefined;
  // "Ver vagas para ti" only makes sense when Para ti exists; otherwise "Ver todas as vagas".
  const emptyLabel = viewEmpty && (query.view === "saved" || query.view === "prepared") && firstView !== "foryou" ? t.allCta : undefined;

  // The selection to compare (APP-518) lives in the URL (`?cmp=a,b,c`): global across views and filters (APP-516 QA I3),
  // kept on reload and in shared links. Only roles of this list count; the free plan has no compare (no checkboxes).
  const known = React.useMemo(() => new Set(allJobs.map((j) => j.slug)), [allJobs]);
  // QA B1: Worldwide refs still being fetched (a compare link to roles that came with "Ver mais") stay in the URL.
  const pending = world?.pending;
  const allowed = React.useCallback((s: string) => known.has(s) || !!pending?.has(s), [known, pending]);
  const picked = React.useMemo(() => (scored ? parseCompare(params, allowed) : []), [params, allowed, scored]);
  const selected: ReadonlySet<string> = React.useMemo(() => new Set(picked), [picked]);
  const pickedJobs = React.useMemo(() => picked.map((s) => allJobs.find((j) => j.slug === s)).filter((j): j is SojiJob => Boolean(j)), [picked, allJobs]);
  // Ticking replaces the URL (no history entry per tick); read the live URL, not the last render.
  const livePicked = React.useCallback(() => parseCompare(new URLSearchParams(window.location.search), allowed), [allowed]);
  const writePicked = React.useCallback((next: string[]) => setUrl(writeCompare(window.location.search, next), "replace"), []);
  const clearSelection = () => {
    writePicked([]);
    requestAnimationFrame(focusList);
  };
  const onSelectedChange = React.useCallback(
    (slug: string, on: boolean) => {
      if (!scored) return;
      writePicked(toggleCompare(livePicked(), slug, on));
    },
    [scored, livePicked, writePicked],
  );
  const compareRef = React.useRef<HTMLButtonElement>(null);
  const untick = (slug: string) => {
    const next = toggleCompare(livePicked(), slug, false);
    writePicked(next);
    // The chip and its × disappear: focus moves to Comparar, or to the list when nothing is left.
    requestAnimationFrame(() => (next.length ? compareRef.current?.focus() : focusList()));
  };

  // The compare dialog is a URL layer (`?compare=1`): the back button closes it. "Abrir" replaces it with the panel in a
  // new history entry (QA M7): back from the panel reopens the dialog; Esc just closes the panel.
  const compareLayer = useUrlLayer("compare", { shallow: true });
  // The panel wins over the dialog (QA M6): never both, also before the URL is tidied.
  const compareOpen = compareLayer.isOpen && !params.get("job") && pickedJobs.length >= 2;
  const openFromCompare = (slug: string) => (onOpenFromCompare ?? onOpen)(slug);

  // QA M3/M6: tidy the URL once on load (replaceState, no history entry): invalid or unknown cmp items out, cmp with
  // literal commas, a stray or unusable `compare` out, and a link with both `job` and `compare` keeps the panel.
  const tidied = React.useRef(false);
  React.useEffect(() => {
    if (tidied.current) return;
    tidied.current = true;
    const clean = (q: URLSearchParams) => q.toString().replace(/%2C/gi, ",").replace(/%3A/gi, ":");
    const p = new URLSearchParams(window.location.search);
    const before = clean(p);
    const list = scored ? parseCompare(p, allowed) : [];
    if (list.length) p.set("cmp", list.join(","));
    else p.delete("cmp");
    if (p.has("compare") && (p.has("job") || p.get("compare") !== "1" || list.length < 2)) p.delete("compare");
    const after = clean(p);
    if (after !== before) window.history.replaceState(null, "", `${window.location.pathname}${after ? `?${after}` : ""}`);
  }, [scored, allowed]);

  // Distill 2026-12-13 · the quick filters of the bar. País lists the countries with roles under the current view, search
  // and filters (most first), plus any chosen one; "Mais países…" opens the panel (city, several countries).
  const quick: JobsQuickFilters = {
    country: {
      label: v.sections.country,
      value: filters.countries.length === 1 ? filters.countries[0]! : null,
      multi: filters.countries.length,
      options: (() => {
        const top = Object.entries(counts.country)
          .filter(([, n]) => n > 0)
          .sort((a, b) => b[1] - a[1])
          .slice(0, QUICK_COUNTRIES)
          .map(([code]) => code);
        for (const code of filters.countries) if (!top.includes(code)) top.push(code);
        return top.map((code) => ({ value: code, label: countryName(code), count: fmtN(counts.country[code] ?? 0) }));
      })(),
      onChange: (code) => onPanelFilters({ ...filters, countries: code ? [code] : [], city: null }),
    },
    onFresh: (on) => onFilters({ fresh: on }),
    onKind,
  };

  const alertChoices: JobsAlerts | undefined = alerts
    ? {
        value: alerts.value,
        options: (["DAILY", "WEEKLY", "OFF"] as const).map((v) => ({ value: v, label: t.alertOptions[v] })),
        onChange: (v) => alerts.onChange(v as AlertFreq),
      }
    : undefined;

  return (
    <>
      <PageHeader
        title={c.title}
        secondary={
          alertChoices
            ? {
                label: t.alertsButton.replace("{f}", t.alertShort[alerts!.value]),
                icon: <BellRing />,
                mobile: "hide",
                choices: { heading: t.alertsHeading, ...alertChoices },
              }
            : undefined
        }
      />
      {/* data-compare: every row shows its compare box while one is ticked (job-row.tsx). */}
      <div ref={bodyRef} className="flex flex-col gap-3" data-compare={picked.length ? "on" : undefined}>
        <JobsToolbar c={c} views={views} query={query} search={search} onSearch={onSearch} onView={onView} filterCount={hiddenCount} onOpenFilters={() => setFiltersOpen(true)} quick={quick} />
        {/* APP-553: the active filters, each removable, above the list. */}
        <FilterChips
          items={chips.map((ch) => ({ key: ch.key, label: ch.label }))}
          ariaLabel={v.activeLabel}
          removeLabel={(l) => v.removeChip.replace("{f}", l)}
          clearLabel={v.clearAll}
          onClear={() => {
            clearFilters();
            requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-filters-open]")?.focus());
          }}
          onRemove={(_key, i) => {
            chips[i].remove();
            // Focus the chip that takes its place, or Filtros when none is left.
            requestAnimationFrame(() => {
              const left = document.querySelectorAll<HTMLElement>("[data-chip]");
              (left[Math.min(i, left.length - 1)] ?? document.querySelector<HTMLElement>("[data-filters-open]"))?.focus();
            });
          }}
        />
        {worldBusy && query.origin !== "soji" && query.origin !== "tech" && query.view !== "remote" && (
          // Round 3 N3-5: never omit Worldwide roles silently when the one App connection was busy.
          <p className="v2-caption flex flex-wrap items-baseline gap-x-2" role="status">
            <span>{v.worldBusyList}</span>
            {onRetryWorld && (
              <Button variant="link" size="sm" onClick={onRetryWorld}>
                {v.retry}
              </Button>
            )}
          </p>
        )}
        <JobsList
          jobs={rows}
          c={c}
          locale={locale}
          now={now}
          // QA I1 (V9): "ordenadas por compatibilidade" only when the rows shown carry a score; otherwise they are the newest.
          byFit={(scored && hasProfile && rows.some((j) => j.score != null)) || (teaser && query.view === "foryou")}
          locked={!scored}
          levels={teaser ? levelCopy : undefined}
          selectable={scored}
          selected={selected}
          onSelectedChange={onSelectedChange}
          onOpen={onOpen}
          empty={empty}
          emptyAction={emptyAction}
          emptyLabel={emptyLabel}
          emptyQuery={query.q}
          captionNote={teaser && query.view === "foryou" ? levelCopy.caption : world?.mixed && query.origin === "world" ? t.worldMixed : undefined}
          total={listTotal}
          totalAtLeast={totalAtLeast}
          // I6: a shared or reloaded link shows the skeleton until the first filtered Worldwide page arrives (never "0 vagas").
          // N3-10: also while the first page of a new key is on its way (the key changes as the request starts).
          loading={rows.length === 0 && (!pageLoaded || (worldViaDb && panelCount > 0 && !!world?.busy && world.key === worldPageKey && !world.done) || (remotePending && (!remoteMine || !!remote!.busy || chainStep === "next")))}
          // Remotas with pages left: no empty state, the "Ver mais vagas remotas" / "Continuar a procurar" below says what to do.
          emptyPending={remotePending}
          insert={
            teaser && lockedStrong > 0 && query.view === "foryou" && !query.q && filterCount === 0
              ? { after: STRONG_FREE, node: <LockedStrong count={lockedStrong} href={billingHref} copy={levelCopy.o.panel} /> }
              : null
          }
        />
        {/* 02/12 · ONE "Ver mais" at the end of the list (Lead): first the person's remaining Worldwide fits (the server's
            5-minute set, the same fits the wizard counts), then the newest Worldwide roles from the database with the same
            search and filters (APP-549/553: it stays while the keyset says there is more; a slow page says so with the
            BUSY wording shared with /jobs/worldwide). Rows already in the list are never added twice (by slug). */}
        {(() => {
          if (remoteView) {
            const r = remote!;
            const mine = r.key === pageKey;
            return (
              <div className="flex flex-col items-start gap-1">
                {mine && r.done ? (
                  <p className="v2-caption" role="status">{t.remoteEnd}</p>
                ) : (
                  <>
                    {mine && r.slow && !r.busy && <p className="v2-caption" role="status">{worldBusyText(locale)}</p>}
                    <Button variant="secondary" loading={r.busy || chainStep === "next"} loadingLabel={t.worldMoreLoading} onClick={startRemote}>
                      {(mine && r.slow) || chainStep === "stalled" ? v.keepLooking : t.remoteMore}
                    </Button>
                  </>
                )}
              </div>
            );
          }
          const fitsMode = !!fitMore && !fitMore.done && fitMore.left > 0 && query.view === "all" && query.origin !== "soji" && query.origin !== "tech" && panelCount === 0 && !query.q && !query.fresh;
          // 04/12: the pages also bring remote roles, so they stay while the remote store has any.
          const dbMode = !!world && worldViaDb && query.view === "all" && (world.key === worldPageKey || originCounts.world > rows.filter((j) => j.source === "world").length || (remoteInAll && (remote?.total ?? 0) > 0));
          if (!fitsMode && !dbMode) return null;
          const nf = new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en");
          if (fitsMode)
            return (
              <div className="flex flex-col items-start gap-1">
                {fitMore!.failed && <p className="v2-caption" role="status">{v.worldBusyList}</p>}
                <Button variant="secondary" loading={fitMore!.busy} loadingLabel={t.worldMoreLoading} onClick={fitMore!.more}>
                  {v.fitMore.replace("{n}", nf.format(fitMore!.left))}
                </Button>
              </div>
            );
          return (
            <div className="flex flex-col items-start gap-1">
              {world!.key === worldPageKey && world!.done ? (
                <p className="v2-caption" role="status">{t.worldEnd}</p>
              ) : (
                <>
                  {world!.key === worldPageKey && world!.slow && !world!.busy && <p className="v2-caption" role="status">{worldBusyText(locale)}</p>}
                  <Button variant="secondary" loading={world!.busy} loadingLabel={t.worldMoreLoading} onClick={() => world!.more(query.q, query.fresh, filtersQS, worldOrigin)}>
                    {world!.key === worldPageKey && world!.slow ? v.keepLooking : t.worldMore}
                  </Button>
                </>
              )}
            </div>
          );
        })()}
        {scored && (
          <CompareBar jobs={pickedJobs} c={c} onUntick={untick} onClear={clearSelection} onCompare={() => compareLayer.open("1")} compareRef={compareRef} />
        )}
      </div>
      <JobsFilters
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        filters={filters}
        onChange={onPanelFilters}
        onClear={clearFilters}
        counts={counts}
        cities={cities}
        total={listTotal}
        totalAtLeast={totalAtLeast}
        noWorldCount={noWorldCount}
        worldIncluded={worldViaDb}
        rights={rights}
        profileHref={profileWhereHref}
        v={v}
        locale={locale}
        countryName={countryName}
        top={
          <>
            <FilterSection title={v.show} active={(query.can ? 1 : 0) + (barKind(query.view) ? 1 : 0)}>
              {/* Pedro 2026-12-14: Vagas IA and Remotas live here (one at a time, each its own list underneath). */}
              {/* Origem already lists "Vagas IA" when it shows; no second checkbox with the same name. */}
              {(!showOrigins || barKind(query.view) === "ai") && (
                <FilterOption label={t.views.ai} checked={barKind(query.view) === "ai"} onCheckedChange={(on) => onKind(on ? "ai" : null)} />
              )}
              <FilterOption label={t.views.remote} checked={barKind(query.view) === "remote"} onCheckedChange={(on) => onKind(on ? "remote" : null)} />
              {scored ? (
                <FilterOption label={t.can} checked={query.can} onCheckedChange={(on) => onFilters({ can: on })} />
              ) : (
                <div className="p-1">
                  <Button variant="link" size="sm" onClick={onLocked}>
                    {t.can} · {t.canLocked}
                  </Button>
                </div>
              )}
            </FilterSection>
            {showOrigins && (
              <FilterSection title={t.origin} active={query.origin ? 1 : 0}>
                {viewOrigins
                  .filter((o) => o === "soji" || (o === "tech" ? originCounts.tech > 0 || jobs.some((j) => j.source === "tech") : originCounts.worldOn))
                  .map((o) => (
                    <FilterOption
                      key={o}
                      label={o === "soji" ? t.originSoji : c.source[o]}
                      count={fmtN(originCounts[o]) + (o === "world" && originCounts.worldAtLeast ? "+" : "")}
                      checked={query.origin === o}
                      onCheckedChange={(on) => onFilters({ origin: on ? o : null })}
                    />
                  ))}
              </FilterSection>
            )}
          </>
        }
        bottom={
          alertChoices && narrow ? (
            <FilterSection title={t.alertsHeading} active={0} defaultOpen={false}>
              <div className="p-1">
                <Segmented ariaLabel={t.alertsHeading} block size="sm" value={alertChoices.value} onChange={alertChoices.onChange} options={alertChoices.options} />
              </div>
            </FilterSection>
          ) : null
        }
      />
      {scored && <CompareDialog open={compareOpen} onOpenChange={compareLayer.onOpenChange} jobs={pickedJobs} c={c} locale={locale} onOpenJob={openFromCompare} whereUnknown={whereUnknown} />}
    </>
  );
}

/** APP-553 · The words of an active filter chip ("Portugal", "Híbrido", "≥ 50 000 EUR por ano", "Visto · patrocina"). */
function chipLabel(ch: FilterChip, v: JobFiltersCopy, countryName: (c: string) => string, nf: Intl.NumberFormat, f: JobFilters): string {
  switch (ch.group) {
    case "country":
      return countryName(ch.value);
    case "city":
      return ch.value;
    case "mode":
      return v.modes[ch.value as keyof JobFiltersCopy["modes"]];
    case "kind":
      return v.kinds[ch.value as keyof JobFiltersCopy["kinds"]];
    case "area":
      return v.areas[ch.value as keyof JobFiltersCopy["areas"]];
    case "sector":
      return v.sectors[ch.value as keyof JobFiltersCopy["sectors"]];
    case "level":
      return v.levels[ch.value as keyof JobFiltersCopy["levels"]];
    case "pay":
      return ch.value === "any" ? v.chip.payAny : v.chip.payMin.replace("{v}", `${nf.format(f.min ?? 0)} ${f.cur} ${v.payPer[f.per]}`);
    case "visa":
      return v.visaStates[ch.value as keyof JobFiltersCopy["visaStates"]];
  }
}
