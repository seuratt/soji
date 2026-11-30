"use client";

import * as React from "react";
import { X } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { FloatingBar } from "@/components/app/v2/ui/floating-bar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { EligibilityIcon, type EligibilityStatus } from "@/components/app/v2/ui/eligibility-icon";
import { Skeleton } from "@/components/app/v2/ui/skeleton";
import { formatPay } from "@/lib/app/format-pay";
import { jobWhere } from "@/lib/app/job-row";
import { COMPARE_MAX } from "@/lib/app/jobs-compare";
import { jobsCompareFacts, type JobsCompareFacts } from "@/app/actions/app-jobs";
import { useEdgeFade } from "@/components/app/v2/hooks/use-edge-fade";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { SojiJob } from "@/lib/app/jobs-feed";
import { fitPercent } from "@/lib/app/fit-band";

type C = (typeof JOBS_COPY)["en"];

const ELIG: Record<"ok" | "check" | "no", EligibilityStatus> = { ok: "ok", check: "warn", no: "no" };

/**
 * Compare bar (APP-518): every ticked role, also the ones the current view or filters hide (APP-516 QA I3), each with
 * × to untick; the count; "Limpar" and "Comparar" (needs 2). Sticky at the end of the list (FloatingBar).
 */
export function CompareBar({
  jobs,
  c,
  onUntick,
  onClear,
  onCompare,
  compareRef,
}: {
  jobs: SojiJob[];
  c: C;
  onUntick: (slug: string) => void;
  onClear: () => void;
  onCompare: () => void;
  compareRef: React.Ref<HTMLButtonElement>;
}) {
  const t = c.v2.compareUi;
  const n = jobs.length;
  const chipsRef = React.useRef<HTMLUListElement>(null);
  const fade = useEdgeFade(chipsRef, jobs.map((j) => j.slug).join(","));
  const statusId = React.useId();
  // QA M1: with 1 picked the reason replaces the count, as visible text; Comparar stays focusable (aria-disabled) and
  // points at it. Clicks do nothing until there are 2.
  const short = n < 2;
  return (
    <FloatingBar open={n > 0} label={t.bar}>
      <ul ref={chipsRef} className="v2-cmp-chips v2-edge-fade" data-fade={fade}>
        {jobs.map((j) => (
          <li key={j.slug} className="v2-cmp-chip">
            <span className="v2-cmp-chip-text" title={j.title}>
              {j.title}
            </span>
            <Button variant="icon" aria-label={t.untick.replace("{title}", j.title)} onClick={() => onUntick(j.slug)}>
              <X aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      <div className="v2-cmp-actions">
        <span id={statusId} className="v2-cmp-count num" aria-live="polite">
          {short ? t.needTwo : t.count.replace("{n}", String(n))}
        </span>
        <Button variant="ghost" onClick={onClear}>
          {t.clear}
        </Button>
        <Button
          ref={compareRef}
          variant="secondary"
          data-compare-open=""
          aria-disabled={short || undefined}
          aria-describedby={short ? statusId : undefined}
          onClick={() => {
            if (!short) onCompare();
          }}
        >
          {t.open}
        </Button>
      </div>
    </FloatingBar>
  );
}

/** Pay cell: the formatted pay (the row's `tr[data-row="pay"]` CSS makes it fg 550), or "Não indicado" in fg-3. */
export function PayCell({ job, c, locale }: { job: SojiJob; c: C; locale: string }) {
  const pay = formatPay(job, locale);
  return pay ? <>{pay}</> : <span className="text-v2-fg-3">{c.v2.compareUi.unknown}</span>;
}

/**
 * "Onde" cell: the same App formatter as the row (pt-PT/es-ES names, computed on the server as `SojiJob.where`), short
 * ("Áustria, Bélgica +40"); a long list expands in place with "Ver todos (42)" (aria-expanded) and folds back.
 */
export function WhereCell({ job, c, locale }: { job: SojiJob; c: C; locale: string }) {
  const [all, setAll] = React.useState(false);
  const id = React.useId();
  const w = job.where ?? jobWhere(job, locale, c.v2);
  if (!w.full) return <>{w.label}</>;
  const n = w.full.split(", ").length;
  const t = c.v2.compareUi;
  return (
    <>
      <span id={id}>{all ? w.full : w.label}</span>{" "}
      <Button variant="link" size="sm" aria-expanded={all} aria-controls={id} onClick={() => setAll((v) => !v)}>
        {all ? t.showLess : t.showAll.replace("{n}", String(n))}
      </Button>
    </>
  );
}

/**
 * Compare dialog (APP-518): a real `<table>` (column headers = roles with `scope="col"`, row headers = what is compared
 * with `scope="row"`), discreet label column (sticky on phones, where the table scrolls sideways), pay row emphasised.
 * Everything comes from the rows except the hours, loaded for the picked roles in one server action. "Abrir" closes the
 * dialog and opens that role's panel.
 */
export function CompareDialog({
  open,
  onOpenChange,
  jobs,
  c,
  locale,
  onOpenJob,
  whereUnknown = false,
}: {
  /** QA M1: no "Onde e como" answers, so a Worldwide role's eligibility is unknown (the panel asks for them). */
  whereUnknown?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobs: SojiJob[];
  c: C;
  locale: string;
  onOpenJob: (slug: string) => void;
}) {
  const t = c.v2.compareUi;
  const key = jobs.map((j) => j.slug).join(",");
  const [facts, setFacts] = React.useState<{ key: string; data: JobsCompareFacts } | null>(null);
  React.useEffect(() => {
    if (!open || !key || facts?.key === key) return;
    let alive = true;
    jobsCompareFacts(locale, key.split(","))
      .then((data) => alive && setFacts({ key, data }))
      .catch(() => alive && setFacts({ key, data: {} }));
    return () => {
      alive = false;
    };
  }, [open, key, locale, facts]);
  const loaded = facts?.key === key ? facts.data : null;

  const cell = (j: SojiJob, row: string): React.ReactNode => {
    switch (row) {
      case "pay":
        return <PayCell job={j} c={c} locale={locale} />;
      case "where":
        return <WhereCell job={j} c={c} locale={locale} />;
      case "hours": {
        if (!loaded) return <Skeleton width={64} height={14} />;
        const h = loaded[j.slug]?.hoursPerWeek;
        return h ? c.v2.panel.hours.replace("{h}", h) : <span className="text-v2-fg-3">{t.unknown}</span>;
      }
      case "elig": {
        // APP-549: Worldwide roles have no ad-based verdict; the wizard answers decide (blocked → no, a note → check).
        const st = j.elig?.status ?? (j.source === "world" && j.fit && !whereUnknown ? (!j.fit.eligible ? "no" : j.fit.reasons.length ? "check" : "ok") : null);
        return st ? (
          <span className="v2-cmp-elig">
            <EligibilityIcon status={ELIG[st]} label={c.elig[st]} />
            <span>{c.elig[st]}</span>
          </span>
        ) : (
          <span className="text-v2-fg-3">{t.unknown}</span>
        );
      }
      case "fit":
        return fitPercent(j, true) != null ? <span className="num">{c.v2.panel.score.replace("{n}", String(fitPercent(j, true)))}</span> : <span className="text-v2-fg-3">{t.unknown}</span>;
      case "why":
        return j.why && j.why.length ? (
          <ul className="v2-cmp-why">
            {j.why.slice(0, 3).map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        ) : (
          <span className="text-v2-fg-3">{t.unknown}</span>
        );
      default:
        return null;
    }
  };
  const rows = ["pay", "where", "hours", "elig", "fit", "why"] as const;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        wide
        aria-describedby={undefined}
        onCloseAutoFocus={(e) => {
          // "Abrir" swaps the dialog for the panel (QA M7): the panel keeps focus on its title.
          const panelTitle = document.querySelector<HTMLElement>('.v2-sheet[data-state="open"] .v2-layer-title');
          if (panelTitle) {
            e.preventDefault();
            panelTitle.focus({ preventScroll: true });
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{t.title.replace("{n}", String(jobs.length))}</DialogTitle>
        </DialogHeader>
        <div className="v2-cmp-scroll" tabIndex={0} role="region" aria-label={t.scrollLabel}>
          <table className="v2-cmp-table" style={{ "--v2-cmp-cols": Math.max(2, Math.min(COMPARE_MAX, jobs.length)) } as React.CSSProperties}>
            <caption className="sr-only">{t.tableCaption}</caption>
            <thead>
              <tr>
                <td />
                {jobs.map((j) => (
                  <th key={j.slug} scope="col">
                    {j.title}
                    <span className="v2-cmp-company">{j.company}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r} data-row={r}>
                  <th scope="row">{t.rows[r]}</th>
                  {jobs.map((j) => (
                    <td key={j.slug}>{cell(j, r)}</td>
                  ))}
                </tr>
              ))}
              <tr data-row="open">
                <td />
                {jobs.map((j) => (
                  <td key={j.slug}>
                    <Button variant="secondary" size="sm" aria-label={t.openJobLabel.replace("{title}", j.title)} onClick={() => onOpenJob(j.slug)}>
                      {t.openJob}
                    </Button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
