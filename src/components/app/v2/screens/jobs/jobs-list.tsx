"use client";

import * as React from "react";
import { List } from "@/components/app/v2/ui/list";
import { Button } from "@/components/app/v2/ui/button";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { LoadingStatus, RowSkeleton } from "@/components/app/v2/ui/skeleton";
import { useDelayedFlag } from "@/components/app/v2/hooks/use-delayed-flag";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { SojiJob } from "@/lib/app/jobs-feed";
import { COMPARE_MAX } from "@/lib/app/jobs-compare";
import { JobRow, type JobRowLevels } from "./job-row";
import { useFlip } from "@/components/app/v2/hooks/use-flip";
import { useSkeletonSwap } from "@/components/app/v2/hooks/use-skeleton-swap";
import { useTipProps } from "@/components/app/v2/hooks/tips";

type C = (typeof JOBS_COPY)["en"];

/** Which empty state the list shows when it has no rows (APP-516 picks the view; "none" = search/filters). */
export type JobsEmptyKind = "saved" | "prepared" | "ai" | "remote" | "search" | "none" | "foryou-soji" | "foryou-tech" | "foryou-world";

export const JOBS_PAGE = 30;
export { COMPARE_MAX };

/**
 * How many rows to show after the list changed (APP-515 paging, APP-549 QA I1): a new list (another first row, or fewer
 * rows: a filter, a search) starts at the first page; the same list growing at the end ("Ver mais vagas pelo mundo")
 * never shrinks and shows every row loaded so far.
 */
export function nextListLimit(prev: { first: string | null; length: number }, next: { first: string | null; length: number }, limit: number): number {
  const grew = prev.first === next.first && next.length > prev.length;
  return grew ? Math.max(limit, next.length) : JOBS_PAGE;
}

/**
 * "30 vagas · ordenadas por compatibilidade · marca até 3 para comparar" (the last part only when rows can be ticked).
 * With 3 of 3 ticked the hint becomes the reason the other boxes are unavailable: "3 de 3 marcadas · desmarca uma para
 * trocar" (QA I5; the boxes point at this caption with aria-describedby).
 */
export function jobsCaption(c: C, n: number, opts: { byFit: boolean; selectable: boolean; selected?: number; locale?: string }): string {
  // Round 2 N7: digits grouped by language ("104 636 vagas"), like the panel.
  const fmt = new Intl.NumberFormat(opts.locale === "pt" ? "pt-PT" : opts.locale === "es" ? "es-ES" : "en");
  const count = n === 1 ? c.v2.countOne : c.v2.count.replace("{n}", fmt.format(n));
  const k = opts.selected ?? 0;
  // The selection is global across views (APP-516 QA I3): ticked roles hidden by the view or a filter still count.
  const hint = !opts.selectable ? null : k >= COMPARE_MAX ? c.v2.compareFull : k > 0 ? (k === 1 ? c.v2.selectedOne : c.v2.selected.replace("{n}", String(k))) : c.v2.compareHint;
  return [count, opts.byFit ? c.v2.byFit : c.v2.byNew, hint].filter(Boolean).join(" · ");
}

export type JobsListProps = {
  /** Pedro 14/12: a block placed after the first `after` rows (the blurred strong matches in the free "Para ti"). */
  insert?: { after: number; node: React.ReactNode } | null;
  jobs: SojiJob[];
  c: C;
  locale: string;
  now: string;
  /** Rows come sorted by fit (paid plan with a profile) or newest first; only changes the caption. */
  byFit: boolean;
  locked: boolean;
  /** Onda A · free plan: the level words for fits (see JobRow). */
  levels?: JobRowLevels;
  selectable: boolean;
  selected: ReadonlySet<string>;
  onSelectedChange: (slug: string, selected: boolean) => void;
  onOpen: (slug: string) => void;
  loading?: boolean;
  empty?: JobsEmptyKind;
  /** Primary action of the empty state; its label comes from the copy ("Ver vagas para ti", "Limpar filtros"). */
  emptyAction?: { href: string } | { onClick: () => void };
  /** Overrides the copy's label of that action (Guardadas without Para ti: "Ver todas as vagas"). */
  emptyLabel?: string;
  /** The search, for the "search" empty state title ("Nenhuma vaga com «q»"). */
  emptyQuery?: string;
  /** 04/12: no empty state although there are no rows (more pages remain; the control below the list says so). */
  emptyPending?: boolean;
  /** "Limpar seleção" next to the caption while roles are ticked (in every view). */
  onClearSelection?: () => void;
  /** APP-549 QA M5: added to the caption ("de vários países"). */
  captionNote?: string;
  /** APP-553 L1/L7: every role the list can reach with these filters (Worldwide beyond the loaded rows); "N+" with `totalAtLeast`. */
  total?: number;
  totalAtLeast?: boolean;
};

/**
 * Jobs list v2 (APP-515): caption, one `List` of `JobRow` entering with `.v2-stagger`, "Mostrar mais" by pages of 30,
 * empty state per view (illustration `jobs-saved`) and loading skeleton (6 rows, only after 300 ms).
 */
export function JobsList({ jobs, c, locale, now, byFit, locked, levels, selectable, selected, onSelectedChange, onOpen, loading = false, empty = "none", emptyAction, emptyLabel, emptyQuery = "", emptyPending = false, onClearSelection, captionNote, total, totalAtLeast, insert }: JobsListProps) {
  const [limit, setLimit] = React.useState(JOBS_PAGE);
  const showSkeleton = useDelayedFlag(loading);
  const fromSkeleton = useSkeletonSwap(showSkeleton); // motion M8
  // APP-536: first visit to Vagas with ≥ 3 jobs that can be ticked → "compare up to 3" on the first row's checkbox.
  const compareTip = useTipProps("compare-jobs", locale, { jobsVisible: loading ? 0 : jobs.length, jobsSelectable: !!selectable && !locked });
  // A new list (filters, search) starts at the first page again. APP-549 QA I1: the same list growing at the end (more
  // Worldwide roles, asked for with "Ver mais vagas pelo mundo") never shrinks: every row loaded so far shows.
  const [seen, setSeen] = React.useState({ first: jobs[0]?.slug ?? null, length: jobs.length });
  const first = jobs[0]?.slug ?? null;
  if (seen.first !== first || seen.length !== jobs.length) {
    const prev = seen;
    setSeen({ first, length: jobs.length });
    setLimit((n) => nextListLimit(prev, { first, length: jobs.length }, n));
  }
  const full = selected.size >= COMPARE_MAX;
  const captionId = React.useId();
  const listRef = React.useRef<HTMLDivElement>(null);
  useFlip(listRef, "data-job"); // motion M5: rows that stay slide to their new place when filters or order change
  // "Mostrar mais": focus moves to the first new row's title, so keyboard users continue where the list grew (QA I4).
  const focusFrom = React.useRef<number | null>(null);
  React.useEffect(() => {
    const from = focusFrom.current;
    if (from == null) return;
    focusFrom.current = null;
    listRef.current?.querySelectorAll<HTMLElement>(".v2-row-hit")[from]?.focus();
  }, [limit]);
  const page = jobs.slice(0, limit);
  const left = jobs.length - page.length;

  const canTick = selectable && !locked;
  const e = jobs.length === 0 && !loading && !emptyPending ? c.v2.empty[empty] : null;
  const emptyTitle = e ? e.title.replace("{q}", emptyQuery) : "";
  // One live region, always mounted (QA I2): "N vagas · …" over the list; with no rows it says "0 vagas · <empty title>"
  // for screen readers only (the EmptyState below is not live, so nothing is announced twice). Empty while loading.
  const caption = loading ? "" : e ? `${c.v2.count.replace("{n}", "0")} · ${emptyTitle}` : [jobsCaption(c, Math.max(total ?? 0, jobs.length), { byFit, selectable: canTick, selected: selected.size, locale }).replace(/^([\d\s.,\u00a0\u202f]+)/, (m) => (totalAtLeast && (total ?? 0) > jobs.length ? `${m.trim()}+ ` : m)), captionNote].filter(Boolean).join(" · ");
  const head = (
    <div className={e ? "sr-only" : "flex flex-wrap items-baseline gap-x-3 gap-y-1 px-0.5"}>
      <p id={captionId} className="v2-caption num" aria-live="polite">
        {caption}
      </p>
      {/* No "·" before the link: when it wraps it would start the line (separators never dangle). */}
      {!e && canTick && selected.size > 0 && onClearSelection && (
        <Button variant="link" size="sm" onClick={onClearSelection}>
          {c.v2.clearSelection}
        </Button>
      )}
    </div>
  );

  const label = e ? (emptyLabel ?? e.cta) : "";
  const primary = e && emptyAction ? ("href" in emptyAction ? { label, href: emptyAction.href } : { label, onClick: emptyAction.onClick }) : undefined;

  // One structure for every state, so the live caption is never unmounted and re-created.
  return (
    <div className="flex flex-col gap-2">
      {head}
      {loading ? (
        <>
          <LoadingStatus loading={showSkeleton} label={c.v2.loading} />
          {showSkeleton && (
            <List aria-busy>
              <RowSkeleton count={6} />
            </List>
          )}
        </>
      ) : e ? (
        <List>
          <EmptyState illustration="jobs-saved" title={emptyTitle} body={e.body} primary={primary} />
        </List>
      ) : (
        <>
      <div ref={listRef} data-v2-loaded={fromSkeleton ? "" : undefined}>
      <List className="v2-stagger">
        {page.map((j, i) => (
          <React.Fragment key={j.slug}>
          {insert && i === Math.min(insert.after, page.length) && insert.node}
          <JobRow
            selectTip={i === 0 ? compareTip : undefined}
            job={j}
            c={c}
            locale={locale}
            now={now}
            locked={locked}
            levels={levels}
            selectable={selectable}
            selected={selected.has(j.slug)}
            selectDisabled={full}
            selectReasonId={captionId}
            onSelectedChange={onSelectedChange}
            onOpen={onOpen}
          />
          </React.Fragment>
        ))}
        {insert && insert.after >= page.length && insert.node}
      </List>
      </div>
      {left > 0 && (
        <div className="flex justify-center pt-2">
          <Button
            variant="secondary"
            onClick={() => {
              focusFrom.current = page.length;
              setLimit((n) => n + JOBS_PAGE);
            }}
          >
            {c.v2.more.replace("{n}", String(Math.min(left, JOBS_PAGE)))}
          </Button>
        </div>
      )}
        </>
      )}
    </div>
  );
}
