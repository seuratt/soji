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

/** "30 vagas · ordenadas por compatibilidade · marca até 3 para comparar" (the last part only when rows can be ticked). */
export function jobsCaption(c: C, n: number, opts: { byFit: boolean; selectable: boolean }): string {
  const count = n === 1 ? c.v2.countOne : c.v2.count.replace("{n}", String(n));
  return [count, opts.byFit ? c.v2.byFit : c.v2.byNew, opts.selectable ? c.v2.compareHint : null].filter(Boolean).join(" · ");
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
};

/**
 * Jobs list v2 (APP-515): caption, one `List` of `JobRow` entering with `.v2-stagger`, "Mostrar mais" by pages of 30,
 * empty state per view (illustration `jobs-saved`) and loading skeleton (6 rows, only after 300 ms).
 */
export function JobsList({ jobs, c, locale, now, byFit, locked, selectable, selected, onSelectedChange, onOpen, loading = false, empty = "none", emptyAction }: JobsListProps) {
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
    const primary = emptyAction ? ("href" in emptyAction ? { label: e.cta, href: emptyAction.href } : { label: e.cta, onClick: emptyAction.onClick }) : undefined;
    return (
      <List>
        <EmptyState illustration="jobs-saved" title={e.title} body={e.body} primary={primary} />
      </List>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="v2-caption num px-0.5">{jobsCaption(c, jobs.length, { byFit, selectable: selectable && !locked })}</p>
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
            onSelectedChange={onSelectedChange}
            onOpen={onOpen}
          />
        ))}
      </List>
      {left > 0 && (
        <div className="flex justify-center pt-2">
          <Button variant="secondary" onClick={() => setLimit((n) => n + JOBS_PAGE)}>
            {c.v2.more.replace("{n}", String(Math.min(left, JOBS_PAGE)))}
          </Button>
        </div>
      )}
    </div>
  );
}
