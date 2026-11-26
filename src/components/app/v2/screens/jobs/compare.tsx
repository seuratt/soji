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
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { SojiJob } from "@/lib/app/jobs-feed";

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
  return (
    <FloatingBar open={n > 0} label={t.bar}>
      <ul className="v2-cmp-chips">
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
        <span className="v2-cmp-count num" aria-live="polite">
          {t.count.replace("{n}", String(n))}
        </span>
        <Button variant="ghost" size="sm" onClick={onClear}>
          {t.clear}
        </Button>
        <Button ref={compareRef} variant="secondary" size="sm" onClick={onCompare} disabledReason={n < 2 ? t.needTwo : undefined} reasonPlacement="tooltip">
          {t.open}
        </Button>
      </div>
    </FloatingBar>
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
}: {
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
        return formatPay(j, locale) ?? <span className="text-v2-fg-3">{t.unknown}</span>;
      case "where": {
        const w = j.where ?? jobWhere(j, locale, c.v2);
        return w.full ?? w.label;
      }
      case "hours": {
        if (!loaded) return <Skeleton width={64} height={14} />;
        const h = loaded[j.slug]?.hoursPerWeek;
        return h ? c.v2.panel.hours.replace("{h}", h) : <span className="text-v2-fg-3">{t.unknown}</span>;
      }
      case "elig":
        return j.elig ? (
          <span className="v2-cmp-elig">
            <EligibilityIcon status={ELIG[j.elig.status]} label={c.elig[j.elig.status]} />
            <span>{c.elig[j.elig.status]}</span>
          </span>
        ) : (
          <span className="text-v2-fg-3">{t.unknown}</span>
        );
      case "fit":
        return j.score != null ? <span className="num">{c.v2.panel.score.replace("{n}", String(Math.min(100, Math.round(j.score))))}</span> : <span className="text-v2-fg-3">{t.unknown}</span>;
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
      <DialogContent wide aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t.title.replace("{n}", String(jobs.length))}</DialogTitle>
        </DialogHeader>
        <div className="v2-cmp-scroll">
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
