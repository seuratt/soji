"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { BellRing, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Button } from "@/components/app/v2/ui/button";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { SojiJob } from "@/lib/app/jobs-feed";
import {
  applyJobsQuery,
  hasForYou,
  JOBS_Q_MAX,
  jobsFilterCount,
  jobsViews,
  parseJobsQuery,
  writeJobsQuery,
  type JobsQuery,
  type JobsQueryCtx,
  type JobsView,
} from "@/lib/app/jobs-query";
import { parseCompare, toggleCompare, writeCompare } from "@/lib/app/jobs-compare";
import { useUrlLayer } from "@/components/app/v2/hooks/use-url-layer";
import { JobsList, type JobsEmptyKind } from "./jobs-list";
import { JobsToolbar, type JobsAlerts } from "./jobs-toolbar";
import { CompareBar, CompareDialog } from "./compare";

type C = (typeof JOBS_COPY)["en"];
type AlertFreq = "DAILY" | "WEEKLY" | "OFF";

export const JOBS_SEARCH_DEBOUNCE = 250;

export type JobsScreenProps = {
  jobs: SojiJob[];
  c: C;
  locale: string;
  now: string;
  /** Paid plan (Pro or trial): eligibility, order by fit, compare, Para ti, Preparadas. */
  scored: boolean;
  hasProfile: boolean;
  /** Job slug → AI preparation state (paid plans), for the Preparadas view. */
  prepared?: Record<string, string>;
  /** Job alerts (paid plans that can edit them). Absent: no Alertas button. */
  alerts?: { value: AlertFreq; onChange: (v: AlertFreq) => void };
  /** A locked Pro tool was chosen on the free plan (opens the plan page). */
  onLocked: () => void;
  onOpen: (slug: string) => void;
  /** "Verificar uma proposta" in the page ⋯ (the v1 section tab leaves once Vagas v2 is live, APP-518). */
  scamHref?: string;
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
    more: (q: string, fresh: boolean) => void;
    busy: boolean;
    done: boolean;
    key: string;
    mixed: boolean;
    pending: ReadonlySet<string>;
  };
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
export function JobsScreen({ jobs, c, locale, now, scored, hasProfile, prepared = {}, alerts, onLocked, onOpen, scamHref, onOpenFromCompare, world, whereUnknown = false }: JobsScreenProps) {
  const params = useSearchParams();
  const ctx: JobsQueryCtx = React.useMemo(() => ({ scored, forYou: hasForYou(jobs, scored, hasProfile) }), [jobs, scored, hasProfile]);
  const query = React.useMemo(() => parseJobsQuery(params, ctx), [params, ctx]);
  const views = jobsViews(ctx);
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
    (next: JobsQuery, mode: "push" | "replace") => setUrl(writeJobsQuery(window.location.search, next, ctx), mode),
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
  const onFilters = (patch: Partial<Pick<JobsQuery, "can" | "fresh" | "origin">>) => commit({ ...current(), q: typed.current, ...patch }, "push");
  const clearFilters = () => commit({ ...current(), q: typed.current, can: false, fresh: false, origin: null }, "push");
  /** Empty-state actions: clear search and filters, optionally moving to another view (one history entry). */
  const clearAll = (view?: JobsView) => {
    if (timer.current) clearTimeout(timer.current);
    setSearch("");
    typed.current = "";
    const now = current();
    focusAfter.current = true;
    commit({ ...now, view: view ?? now.view, q: "", can: false, fresh: false, origin: null }, "push");
  };

  const { inView, rows } = React.useMemo(() => applyJobsQuery(jobs, query, { now: new Date(now), prepared }), [jobs, query, now, prepared]);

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
  const filterCount = jobsFilterCount(query, ctx);
  // APP-549 · counts per origin for the Filtros menu (QA I3): what each origin would show with the current view, filters
  // and search. Pelo mundo in Todas (without "Só as que posso") counts in the database with the same search and "Novas",
  // since "Ver mais" reaches all of them; elsewhere it counts the loaded rows like the other origins.
  const worldKey = `${query.q}|${query.fresh}`;
  const requestCount = world?.requestCount;
  const dbWorld = query.view === "all" && !query.can;
  React.useEffect(() => {
    if (dbWorld) requestCount?.(query.q, query.fresh);
  }, [dbWorld, requestCount, query.q, query.fresh]);
  const originCounts = React.useMemo(() => {
    const all = applyJobsQuery(jobs, { ...query, origin: null }, { now: new Date(now), prepared }).rows;
    const n = (o: SojiJob["source"]) => all.filter((j) => j.source === o).length;
    const loadedWorld = n("world");
    const db = dbWorld ? world?.counts[worldKey] : undefined;
    return {
      soji: n("soji"),
      tech: n("tech"),
      world: db ? Math.max(db.n, loadedWorld) : loadedWorld,
      worldAtLeast: !!db?.atLeast,
      worldOn: (world?.total ?? 0) > 0 || jobs.some((j) => j.source === "world"),
    };
  }, [jobs, query, now, prepared, dbWorld, world?.counts, world?.total, worldKey]);
  const narrowed = filterCount > 0 || query.q !== "";

  // Empty: the view's own state (nothing saved / prepared yet) only when the view itself is empty; otherwise "no results".
  const viewEmpty = inView.length === 0 && (query.view === "saved" || query.view === "prepared");
  // By cause (QA M1): search only → "Nenhuma vaga com «q»" + "Limpar pesquisa"; any filter → "… limpa os filtros" + "Limpar filtros".
  // QA I2: Para ti with one origin and no fit of that origin → its own state ("Ainda não há vagas pelo mundo para o teu
  // perfil · Ver todas pelo mundo"), never "no results for this search" when nothing was searched.
  const originEmpty = query.view === "foryou" && query.origin !== null && inView.length === 0 && !query.q;
  const empty: JobsEmptyKind = viewEmpty
    ? (query.view as "saved" | "prepared")
    : originEmpty
      ? (`foryou-${query.origin}` as JobsEmptyKind)
      : filterCount === 0 && query.q
        ? "search"
        : "none";
  const firstView = views[0];
  const emptyAction = viewEmpty
    ? { onClick: () => clearAll(firstView) }
    : originEmpty
      ? { onClick: () => commit({ ...current(), q: typed.current, view: "all" }, "push") }
      : narrowed
        ? { onClick: () => clearAll() }
        : undefined;
  // "Ver vagas para ti" only makes sense when Para ti exists; otherwise "Ver todas as vagas".
  const emptyLabel = viewEmpty && firstView !== "foryou" ? t.allCta : undefined;

  // The selection to compare (APP-518) lives in the URL (`?cmp=a,b,c`): global across views and filters (APP-516 QA I3),
  // kept on reload and in shared links. Only roles of this list count; the free plan has no compare (no checkboxes).
  const known = React.useMemo(() => new Set(jobs.map((j) => j.slug)), [jobs]);
  // QA B1: Worldwide refs still being fetched (a compare link to roles that came with "Ver mais") stay in the URL.
  const pending = world?.pending;
  const allowed = React.useCallback((s: string) => known.has(s) || !!pending?.has(s), [known, pending]);
  const picked = React.useMemo(() => (scored ? parseCompare(params, allowed) : []), [params, allowed, scored]);
  const selected: ReadonlySet<string> = React.useMemo(() => new Set(picked), [picked]);
  const pickedJobs = React.useMemo(() => picked.map((s) => jobs.find((j) => j.slug === s)).filter((j): j is SojiJob => Boolean(j)), [picked, jobs]);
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
        description={c.introAll}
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
        menu={scamHref ? [{ label: c.v2.scamCheck, icon: <ShieldCheck />, href: scamHref }] : undefined}
      />
      <div ref={bodyRef} className="flex flex-col gap-3">
        <JobsToolbar
          c={c}
          views={views}
          query={query}
          search={search}
          onSearch={onSearch}
          onView={onView}
          onFilters={onFilters}
          onClearFilters={clearFilters}
          filterCount={filterCount}
          scored={scored}
          onLocked={onLocked}
          hasTech={jobs.some((j) => j.source === "tech")}
          origins={originCounts}
          locale={locale}
          alerts={alertChoices}
        />
        <JobsList
          jobs={rows}
          c={c}
          locale={locale}
          now={now}
          // QA I1 (V9): "ordenadas por compatibilidade" only when the rows shown carry a score; otherwise they are the newest.
          byFit={scored && hasProfile && rows.some((j) => j.score != null)}
          locked={!scored}
          selectable={scored}
          selected={selected}
          onSelectedChange={onSelectedChange}
          onOpen={onOpen}
          empty={empty}
          emptyAction={emptyAction}
          emptyLabel={emptyLabel}
          emptyQuery={query.q}
          captionNote={world?.mixed && query.origin === "world" ? t.worldMixed : undefined}
        />
        {/* APP-549 · with "Pelo mundo" chosen, the next Worldwide roles come from the database (beyond the ones loaded). */}
        {world && query.origin === "world" && query.view === "all" && (originCounts.world > rows.length || (world.done && world.key === worldKey)) && (
          <div className="flex flex-col items-start gap-1">
            {world.done && world.key === worldKey ? (
              <p className="v2-caption" role="status">{t.worldEnd}</p>
            ) : (
              <Button variant="secondary" loading={world.busy} loadingLabel={t.worldMoreLoading} onClick={() => world.more(query.q, query.fresh)}>
                {t.worldMore}
              </Button>
            )}
          </div>
        )}
        {scored && (
          <CompareBar jobs={pickedJobs} c={c} onUntick={untick} onClear={clearSelection} onCompare={() => compareLayer.open("1")} compareRef={compareRef} />
        )}
      </div>
      {scored && <CompareDialog open={compareOpen} onOpenChange={compareLayer.onOpenChange} jobs={pickedJobs} c={c} locale={locale} onOpenJob={openFromCompare} whereUnknown={whereUnknown} />}
    </>
  );
}
