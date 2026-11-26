"use client";

import * as React from "react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { SojiJob } from "@/lib/app/jobs-feed";
import { COMPARE_MAX, JobsList } from "./jobs-list";

type C = (typeof JOBS_COPY)["en"];

export type JobsScreenProps = {
  jobs: SojiJob[];
  c: C;
  locale: string;
  now: string;
  /** Paid plan (Pro or trial): eligibility, order by fit, compare. */
  scored: boolean;
  hasProfile: boolean;
  onOpen: (slug: string) => void;
};

/**
 * Vagas v2 (APP-515): page header and the list. The filter bar (APP-516), the panel (APP-517) and the compare bar
 * (APP-518) plug in here. The selection to compare (max 3) lives here so the compare bar can read it.
 */
export function JobsScreen({ jobs, c, locale, now, scored, hasProfile, onOpen }: JobsScreenProps) {
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(() => new Set());
  const onSelectedChange = React.useCallback((slug: string, on: boolean) => {
    setSelected((prev) => {
      if (on === prev.has(slug) || (on && prev.size >= COMPARE_MAX)) return prev;
      const next = new Set(prev);
      if (on) next.add(slug);
      else next.delete(slug);
      return next;
    });
  }, []);
  return (
    <>
      <PageHeader title={c.title} description={c.intro} />
      <JobsList
        jobs={jobs}
        c={c}
        locale={locale}
        now={now}
        byFit={scored && hasProfile}
        locked={!scored}
        selectable={scored}
        selected={selected}
        onSelectedChange={onSelectedChange}
        onOpen={onOpen}
      />
    </>
  );
}
