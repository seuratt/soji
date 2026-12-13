"use client";

import * as React from "react";
import { openWithSharedTitle } from "@/components/app/v2/ui/shared-title";
import { cutTitle } from "../../ui/cut-title";
import { Row } from "@/components/app/v2/ui/row";
import { Chip } from "@/components/app/v2/ui/chip";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { Tip } from "@/components/app/v2/ui/tip";
import type { TipBinding } from "@/components/app/v2/hooks/tips";
import { EligibilityIcon, type EligibilityStatus } from "@/components/app/v2/ui/eligibility-icon";
import { FitScore } from "@/components/app/v2/ui/fit-score";
import { MatchLevel } from "@/components/app/v2/ui/match-level";
import type { MatchLevel as Level } from "@/lib/app/onda-a";

export type JobRowLevels = { text: Record<Level, string>; label: Record<Level, string>; locked: string };
import { fitBand, fitPercent } from "@/lib/app/fit-band";
import { fmtRelative } from "@/lib/app/format";
import { formatPay } from "@/lib/app/format-pay";
import { isFreshJob, jobWhere } from "@/lib/app/job-row";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { SojiJob } from "@/lib/app/jobs-feed";
import { VisaTag } from "@/components/app/v2/ui/visa-tag";
import { JOB_FILTERS_COPY } from "@/lib/app/copy-job-filters";
import { appLocale } from "@/lib/app/copy";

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
  /** Onda A · free plan: a fit shows its level in words (forte / bom / fraco) with a lock, never the %. */
  levels?: JobRowLevels;
  /** Pro and trial: compare checkbox on the left (APP-518 uses the selection). */
  selectable?: boolean;
  /** APP-536: the "compare up to 3" tip, pointing at this row's checkbox (first row only). */
  selectTip?: TipBinding;
  selected?: boolean;
  /** The selection is full (3) and this row is not in it. */
  selectDisabled?: boolean;
  /** Id of the visible caption that explains the full selection ("3 de 3 marcadas · desmarca uma para trocar"). */
  selectReasonId?: string;
  onSelectedChange?: (slug: string, selected: boolean) => void;
  /** Opens the job panel (`?job=slug`, APP-517). */
  onOpen?: (slug: string) => void;
  /** A link instead of `onOpen` (Hoje › Vagas para ti, APP-522: the row goes to Vagas with the panel open). */
  href?: string;
};

/**
 * Job row v2 (APP-515, decision R3.1): what helps to choose, in one line of meta.
 * Title (one line, ellipsis) · company · pay (fg-2, 550) · mode and region · age, then the chip "Nova" or "Acesso
 * antecipado" (brand, at most one). Distill 2026-12-13: no origin chip (Tech / Pelo mundo) and no "Tarifa não indicada".
 * Right: on a fit (Pro and trial) the compatibility % in place of the tick (APP-551, `FitScore`), with the warn icon
 * beside it when there is something to confirm; otherwise, on paid plans, only a warn or "no" icon (QA I9: no green tick; the
 * eligibility is in the panel) and on the free plan the lock; then the chevron. Row pattern: stretched title, so the checkbox never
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

export function JobRow({ job, c, locale, now, locked, levels, selectable, selectTip, selected, selectDisabled, selectReasonId, onSelectedChange, onOpen, href }: JobRowProps) {
  const at = new Date(now);
  const pay = formatPay(job, locale);
  const early = job.earlyUntil && new Date(job.earlyUntil).getTime() > at.getTime();
  const fresh = !early && isFreshJob(job.createdAt, at);
  const brandChip = early ? c.v2.early : fresh ? c.isNew : null;
  const age = fmtRelative(job.createdAt, locale, { now: at });
  // Server-computed (page.tsx) so the HTML and the hydrated row agree; computed here only as a fallback.
  const where = job.where ?? jobWhere(job, locale, c.v2);
  const visa = job.visa ?? null;
  const vc = JOB_FILTERS_COPY[appLocale(locale)];
  const visaTagged = !!visa && (visa.state === "sponsors" || visa.state === "no");

  // Two meta groups, never more than two lines on a phone (Lead review + QA 26/11), down to 320 px without a hard clip:
  // A = company · pay: only the company shrinks (ellipsis); the pay stays whole. A long Tech free text is capped
  //     (formatPay, 40 characters) and, as a last guard, at 10rem with an ellipsis.
  // B = region · age + chips: only the region shrinks (ellipsis, full list in title); the age and the chips stay whole.
  //     "Nova"/"Acesso antecipado" always; "Tech & Startups" only from 560 px (Lead decision: the origin stays visible in
  //     the panel and the filter, APP-516/517).
  // On a wide row both groups sit on one line, separated by the Row's "·"; on a narrow one B starts the second line.
  const meta: React.ReactNode[] = [
    <span key="a" className="flex w-full min-w-0">
      <span className="min-w-[4ch] shrink truncate" {...cutTitle(job.company)}>
        {job.company}
      </span>
      {/* Distill 2026-12-13: the pay only when the ad states it ("Tarifa não indicada" left the row; the panel keeps it). */}
      {pay && (
        <>
          <Sep />
          <span className="num max-w-[10rem] shrink-0 truncate font-[550] text-v2-fg-2" {...cutTitle(pay)}>
            {pay}
          </span>
        </>
      )}
    </span>,
    <span key="b" className="flex w-full min-w-0">
      <span className="min-w-[5ch] shrink truncate" {...cutTitle(where.full ?? where.label)}>
        {where.label}
      </span>
      {/* L2: on phones a visa tag takes the age's place, so the place stays readable (the age is in the panel). */}
      <span className={visaTagged ? "contents v2-hide-narrow" : "contents"}>
        <Sep />
        <span className="shrink-0 whitespace-nowrap">{age}</span>
      </span>
      {brandChip && (
        <Chip tone="brand" size="sm" className="ml-2 shrink-0 self-center">
          {brandChip}
        </Chip>
      )}
      {visa && (visa.state === "sponsors" || visa.state === "no") && (
        // APP-553 L5 (Lead decision): the row shows only the states that decide ("Precisas de visto · patrocina / não
        // patrocina"); "Sem visto para ti" and "não indicado" stay in the panel and the filter. Neutral in the row (one
        // coloured chip per row at most), short words on phones (L2).
        <VisaTag quiet state={visa.state} text={job.visaText?.text ?? vc.visaTag[visa.state]} short={job.visaText?.short ?? vc.visaTagShort[visa.state]} label={job.visaText?.label ?? vc.visaTagLabel.replace("{s}", vc.visaStates[visa.state])} className="ml-1.5 shrink-0 self-center" />
      )}
    </span>,
  ];

  // APP-546 B: a role the wizard answers rule out reads as "cannot" with the reason; a note turns "ok" into "check".
  const fitBlocked = job.fit?.eligible === false;
  const fitNote = !fitBlocked && !!job.fit?.reasons.some((r) => !r.blocking);
  const fitLabel = job.fitText?.[0];
  // APP-551: a fit shows its compatibility % (the same 0–100 scale for SOJI, Tech and Worldwide) instead of the tick.
  // QA I1: one rule for "a fit, with its %" (fitPercent), shared with the panel.
  const fitPct = fitPercent(job, !locked);
  const warn = !!job.elig && (job.elig.status === "check" || (fitNote && job.elig.status === "ok"));
  const fitFill = (t: string) => t.replace("{n}", String(fitPct)).replace("{band}", c.v2.panel.fitBands[fitBand(fitPct)]);
  const trailing = locked && levels && job.level ? (
    <MatchLevel level={job.level} text={levels.text[job.level]} label={levels.label[job.level]} locked lockedLabel={levels.locked} />
  ) : locked ? null : fitBlocked && fitLabel ? (
    // The reason in words on wide rows (the icon's label carries it for screen readers and on phones).
    <span className="flex min-w-0 items-center gap-2">
      <span className="v2-hide-narrow v2-meta max-w-[18rem] truncate" aria-hidden="true" {...cutTitle(fitLabel)}>
        {fitLabel}
      </span>
      <EligibilityIcon status="no" label={fitLabel} />
    </span>
  ) : fitPct !== null ? (
    <span className="flex items-center gap-1.5">
      {warn && <EligibilityIcon status="warn" label={fitNote && fitLabel ? fitLabel : c.elig.check} />}
      <FitScore motionKey={`fit:${job.slug}`} score={fitPct} text={fitFill(c.v2.panel.score)} label={fitFill(c.v2.panel.fit)} tip={fitFill(c.v2.panel.fitTip)} />
    </span>
  ) : job.elig && (job.elig.status !== "ok" || fitNote) ? (
    // QA I9: on paid plans green is only the %: a role that is not a fit shows no tick (eligibility stays in the panel);
    // something to confirm or a ruled-out role keeps its icon.
    <EligibilityIcon status={fitNote && job.elig.status === "ok" ? "warn" : ELIG[job.elig.status]} label={fitNote && job.elig.status === "ok" && fitLabel ? fitLabel : c.elig[job.elig.status]} />
  ) : null;

  const box =
    selectable && !locked ? (
      <Checkbox
        checked={!!selected}
        // At 3 of 3 the others stay focusable (aria-disabled) and point at the caption that says why (QA I5).
        unavailableReasonId={selectDisabled && !selected ? selectReasonId : undefined}
        aria-label={c.v2.compare.replace("{title}", job.title)}
        onCheckedChange={(v) => onSelectedChange?.(job.slug, v === true)}
      />
    ) : undefined;
  // Distill 2026-12-13: the compare box shows on row hover or keyboard focus, on touch screens (no hover), and on every
  // row once compare mode is on (a box is ticked: `data-compare="on"` on the Vagas body, jobs-screen.tsx). Always in the
  // layout and in the tab order, so nothing shifts and focus order is unchanged.
  const reveal = box ? (
    <span className="flex opacity-0 transition-opacity duration-(--v2-dur-quick) group-hover/jobrow:opacity-100 group-focus-within/jobrow:opacity-100 [@media(hover:none)]:opacity-100 [[data-compare=on]_&]:opacity-100">
      {box}
    </span>
  ) : undefined;
  const leading = reveal && selectTip ? <Tip {...selectTip} side="right" align="start">{reveal}</Tip> : reveal;

  return (
    <Row
      className="group/jobrow"
      title={job.title}
      meta={meta}
      leading={leading}
      trailing={trailing}
      chevron
      {...(href ? { href } : { onClick: (e: React.MouseEvent<HTMLElement>) => openWithSharedTitle(e.currentTarget, () => onOpen?.(job.slug)) })}
      data-job={job.slug}
    />
  );
}
