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
/** Separator inside a meta group, same look as the Row's own "·" (18 px gap, centred dot). */
function Sep() {
  return (
    <span className="relative ml-[18px]" aria-hidden>
      <span className="v2-row-dot">·</span>
    </span>
  );
}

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
        {job.source === "tech" && (
          <Chip size="sm">
            <span className="sr-only">{c.source.tech}</span>
            <span className="v2-hide-narrow" aria-hidden>
              {c.source.tech}
            </span>
            <span className="v2-show-narrow" aria-hidden>
              {c.v2.techShort}
            </span>
          </Chip>
        )}
      </span>
    ) : null;
  const age = fmtRelative(job.createdAt, locale, { now: at });
  // Server-computed (page.tsx) so the HTML and the hydrated row agree; computed here only as a fallback.
  const where = job.where ?? jobWhere(job, locale, c.v2);

  // Two meta groups so the row reads in at most two lines on a phone (Lead review 26/11):
  // A = company · pay, B = region · age + chips. On a wide row both sit on one line, separated by the Row's "·";
  // on a narrow one B starts the second line (the Row clips its leading "·"). Inside a group the "·" reuses the Row's
  // separator style. The chips may wrap below B only as a last resort.
  const meta: React.ReactNode[] = [
    // Only the company shrinks (ellipsis); the pay never gets cut. A long Tech free text is capped (formatPay, 40
    // characters) and, as a last guard, at 10rem (160 px) with an ellipsis, never a hard clip.
    <span key="a" className="flex w-full min-w-0">
      <span className="min-w-0 shrink truncate" title={job.company}>
        {job.company}
      </span>
      <Sep />
      {pay ? (
        <span className="num max-w-[10rem] shrink-0 truncate font-[550] text-v2-fg-2" title={pay}>
          {pay}
        </span>
      ) : (
        <span className="shrink-0 whitespace-nowrap">{c.v2.payNone}</span>
      )}
    </span>,
    <span key="b" className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 whitespace-normal">
      <span className="inline-flex whitespace-nowrap">
        <span title={where.full ?? undefined}>{where.label}</span>
        <Sep />
        <span>{age}</span>
      </span>
      {chips && <span className="inline-flex">{chips}</span>}
    </span>,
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
