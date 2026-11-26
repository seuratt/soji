"use client";

import * as React from "react";
import { Row } from "@/components/app/v2/ui/row";
import { Chip } from "@/components/app/v2/ui/chip";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { EligibilityIcon, type EligibilityStatus } from "@/components/app/v2/ui/eligibility-icon";
import { fmtRelative } from "@/lib/app/format";
import { formatPay } from "@/lib/app/format-pay";
import { isFreshJob, jobWhere } from "@/lib/app/job-row";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { SojiJob } from "@/lib/app/jobs-feed";

type C = (typeof JOBS_COPY)["en"];

const ELIG: Record<"ok" | "check" | "no", EligibilityStatus> = { ok: "ok", check: "warn", no: "no" };

export type JobRowProps = {
  job: SojiJob;
  c: C;
  locale: string;
  /** Request time (ISO), so server and browser agree on "Nova" and "há 2 dias". */
  now: string;
  /** Free plan: lock instead of eligibility, never a compare checkbox (PLANO §7.6). */
  locked?: boolean;
  /** Pro and trial: compare checkbox on the left (APP-518 uses the selection). */
  selectable?: boolean;
  selected?: boolean;
  /** The selection is full (3) and this row is not in it. */
  selectDisabled?: boolean;
  onSelectedChange?: (slug: string, selected: boolean) => void;
  /** Opens the job panel (`?job=slug`, APP-517). */
  onOpen: (slug: string) => void;
};

/**
 * Job row v2 (APP-515, decision R3.1): what helps to choose, in one line of meta.
 * Title (one line, ellipsis) · company · pay (fg-2, 550) · mode and region · age, then the chips "Nova" or "Acesso
 * antecipado" (brand, at most one) and "Tech & Startups" (neutral). The score lives in the panel, never on the row.
 * Right: eligibility icon (lock on the free plan) and chevron. Row pattern: stretched title, so the checkbox never
 * opens the panel.
 */
export function JobRow({ job, c, locale, now, locked, selectable, selected, selectDisabled, onSelectedChange, onOpen }: JobRowProps) {
  const at = new Date(now);
  const pay = formatPay(job, locale);
  const early = job.earlyUntil && new Date(job.earlyUntil).getTime() > at.getTime();
  const fresh = !early && isFreshJob(job.createdAt, at);
  const chips =
    early || fresh || job.source === "tech" ? (
      <span className="inline-flex items-center gap-1.5">
        {early ? (
          <Chip tone="brand" size="sm">
            {c.v2.early}
          </Chip>
        ) : fresh ? (
          <Chip tone="brand" size="sm">
            {c.isNew}
          </Chip>
        ) : null}
        {job.source === "tech" && <Chip size="sm">{c.source.tech}</Chip>}
      </span>
    ) : null;
  const age = fmtRelative(job.createdAt, locale, { now: at });

  const meta: React.ReactNode[] = [
    job.company,
    pay ? (
      <span key="pay" className="num font-[550] text-v2-fg-2">
        {pay}
      </span>
    ) : (
      <span key="pay">{c.v2.payNone}</span>
    ),
    jobWhere(job, locale, c.v2),
    // The chips ride with the age so the "·" never sits in front of a chip.
    chips ? (
      <span key="age" className="inline-flex items-center gap-2">
        {age}
        {chips}
      </span>
    ) : (
      age
    ),
  ];

  const trailing = locked ? (
    <EligibilityIcon status="locked" label={c.v2.eligLocked} />
  ) : job.elig ? (
    <EligibilityIcon status={ELIG[job.elig.status]} label={c.elig[job.elig.status]} />
  ) : null;

  const leading =
    selectable && !locked ? (
      <Checkbox
        checked={!!selected}
        disabled={selectDisabled && !selected}
        aria-label={c.v2.compare.replace("{title}", job.title)}
        title={selectDisabled && !selected ? c.v2.compareFull : undefined}
        onCheckedChange={(v) => onSelectedChange?.(job.slug, v === true)}
      />
    ) : undefined;

  return (
    <Row
      title={job.title}
      meta={meta}
      leading={leading}
      trailing={trailing}
      chevron
      onClick={() => onOpen(job.slug)}
      data-job={job.slug}
    />
  );
}
