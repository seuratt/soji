"use client";

import * as React from "react";
import { List } from "@/components/app/v2/ui/list";
import { Button } from "@/components/app/v2/ui/button";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { LoadingStatus, RowSkeleton } from "@/components/app/v2/ui/skeleton";
import { useDelayedFlag } from "@/components/app/v2/hooks/use-delayed-flag";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { SojiJob } from "@/lib/app/jobs-feed";
import { JobRow } from "./job-row";

type C = (typeof JOBS_COPY)["en"];

/** Which empty state the list shows when it has no rows (APP-516 picks the view; "none" = search/filters). */
export type JobsEmptyKind = "saved" | "prepared" | "none";

export const JOBS_PAGE = 30;
export const COMPARE_MAX = 3;

/**
 * "30 vagas · ordenadas por compatibilidade · marca até 3 para comparar" (the last part only when rows can be ticked).
 * With 3 of 3 ticked the hint becomes the reason the other boxes are unavailable: "3 de 3 marcadas · desmarca uma para
 * trocar" (QA I5; the boxes point at this caption with aria-describedby).
 */
export function jobsCaption(c: C, n: number, opts: { byFit: boolean; selectable: boolean; full?: boolean }): string {
  const count = n === 1 ? c.v2.countOne : c.v2.count.replace("{n}", String(n));
  const hint = opts.selectable ? (opts.full ? c.v2.compareFull : c.v2.compareHint) : null;
  return [count, opts.byFit ? c.v2.byFit : c.v2.byNew, hint].filter(Boolean).join(" · ");
}

export type JobsListProps = {
  jobs: SojiJob[];
  c: C;
  locale: string;
  now: string;
  /** Rows come sorted by fit (paid plan with a profile) or newest first; only changes the caption. */
  byFit: boolean;
  locked: boolean;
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
};

/**
 * Jobs list v2 (APP-515): caption, one `List` of `JobRow` entering with `.v2-stagger`, "Mostrar mais" by pages of 30,
 * empty state per view (illustration `jobs-saved`) and loading skeleton (6 rows, only after 300 ms).
 */
export function JobsList({ jobs, c, locale, now, byFit, locked, selectable, selected, onSelectedChange, onOpen, loading = false, empty = "none", emptyAction, emptyLabel }: JobsListProps) {
  const [limit, setLimit] = React.useState(JOBS_PAGE);
  const showSkeleton = useDelayedFlag(loading);
  // A new list (filters, search) starts at the first page again.
  const key = jobs.length > 0 ? `${jobs.length}:${jobs[0].slug}` : "0";
  const [seen, setSeen] = React.useState(key);
  if (seen !== key) {
    setSeen(key);
    setLimit(JOBS_PAGE);
  }
  const full = selected.size >= COMPARE_MAX;
  const captionId = React.useId();
  const listRef = React.useRef<HTMLDivElement>(null);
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

  if (loading) {
    return (
      <>
        <LoadingStatus loading={showSkeleton} label={c.v2.loading} />
        {showSkeleton && (
          <List aria-busy>
            <RowSkeleton count={6} />
          </List>
        )}
      </>
    );
  }

  if (jobs.length === 0) {
    const e = c.v2.empty[empty];
    const label = emptyLabel ?? e.cta;
    const primary = emptyAction ? ("href" in emptyAction ? { label, href: emptyAction.href } : { label, onClick: emptyAction.onClick }) : undefined;
    return (
      <List>
        <EmptyState illustration="jobs-saved" title={e.title} body={e.body} primary={primary} />
      </List>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p id={captionId} className="v2-caption num px-0.5" aria-live="polite">
        {jobsCaption(c, jobs.length, { byFit, selectable: selectable && !locked, full })}
      </p>
      <div ref={listRef}>
      <List className="v2-stagger">
        {page.map((j) => (
          <JobRow
            key={j.slug}
            job={j}
            c={c}
            locale={locale}
            now={now}
            locked={locked}
            selectable={selectable}
            selected={selected.has(j.slug)}
            selectDisabled={full}
            selectReasonId={captionId}
            onSelectedChange={onSelectedChange}
            onOpen={onOpen}
          />
        ))}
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
    </div>
  );
}
