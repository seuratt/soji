"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { BellRing } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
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
import { COMPARE_MAX, JobsList, type JobsEmptyKind } from "./jobs-list";
import { JobsToolbar, type JobsAlerts } from "./jobs-toolbar";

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
export function JobsScreen({ jobs, c, locale, now, scored, hasProfile, prepared = {}, alerts, onLocked, onOpen }: JobsScreenProps) {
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
  const narrowed = filterCount > 0 || query.q !== "";

  // Empty: the view's own state (nothing saved / prepared yet) only when the view itself is empty; otherwise "no results".
  const viewEmpty = inView.length === 0 && (query.view === "saved" || query.view === "prepared");
  // By cause (QA M1): search only → "Nenhuma vaga com «q»" + "Limpar pesquisa"; any filter → "… limpa os filtros" + "Limpar filtros".
  const empty: JobsEmptyKind = viewEmpty ? (query.view as "saved" | "prepared") : filterCount === 0 && query.q ? "search" : "none";
  const firstView = views[0];
  const emptyAction = viewEmpty
    ? { onClick: () => clearAll(firstView) }
    : narrowed
      ? { onClick: () => clearAll() }
      : undefined;
  // "Ver vagas para ti" only makes sense when Para ti exists; otherwise "Ver todas as vagas".
  const emptyLabel = viewEmpty && firstView !== "foryou" ? t.allCta : undefined;

  // The selection to compare is global across views and filters (Lead decision, QA I3): hidden ticked roles still count.
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(() => new Set());
  const clearSelection = () => {
    setSelected(new Set());
    requestAnimationFrame(focusList);
  };
  const onSelectedChange = React.useCallback((slug: string, on: boolean) => {
    setSelected((prev) => {
      if (on === prev.has(slug) || (on && prev.size >= COMPARE_MAX)) return prev;
      const next = new Set(prev);
      if (on) next.add(slug);
      else next.delete(slug);
      return next;
    });
  }, []);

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
        description={c.intro}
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
          alerts={alertChoices}
        />
        <JobsList
          jobs={rows}
          c={c}
          locale={locale}
          now={now}
          byFit={scored && hasProfile}
          locked={!scored}
          selectable={scored}
          selected={selected}
          onSelectedChange={onSelectedChange}
          onOpen={onOpen}
          empty={empty}
          emptyAction={emptyAction}
          emptyLabel={emptyLabel}
          emptyQuery={query.q}
          onClearSelection={clearSelection}
        />
      </div>
    </>
  );
}
