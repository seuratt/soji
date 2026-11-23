"use client";

import { PREP } from "@/lib/app/copy-preparation";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, BadgeCheck, Check, Copy, ExternalLink, FileText, Flag, GraduationCap, MessageSquare, Scale, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CardShell } from "./card-shell";
import { Pill } from "./states";
import { EligibilityBox } from "./jobs-feed";
import { createApplication } from "@/app/actions/app-applications";
import { reportJob } from "@/app/actions/app-weekly";
import type { WEEKLY_COPY } from "@/lib/app/copy-weekly";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { Eligibility } from "@/lib/app/eligibility";

type C = (typeof WEEKLY_COPY)["en"];
type J = (typeof JOBS_COPY)["en"];
export type WeekJob = {
  preparation?: string; rate?:{min:number|null;max:number|null;currency:string;origin:string};
  ref: string;
  title: string;
  company: string;
  score: number;
  why: string;
  verified: boolean;
  checkedAt: string;
  checks: { open: boolean; officialDomain: boolean; noPaymentAsked: boolean; recent: boolean } | null;
  elig: Eligibility;
  jobHref: string;
  status: string | null;
  item: { cvText: string; cvVersionId: string | null; message: string | null } | null;
};

/** Weekly Market Match screen (APP-207, DS12): list of 10 on the left, detail on the right; on mobile list → detail. */
export function WeeklyMatchView({
  c,
  jc,
  locale,
  weekLabel,
  weeks,
  jobs,
  gaps,
  canEdit,
  cvExportBase,
  calculatorHref,
  feedbackHref,
  weekHref,
}: {
  c: C;
  jc: J;
  locale: string;
  weekLabel: string;
  weeks: { key: string; label: string }[];
  jobs: WeekJob[];
  gaps: { skill: string; seenIn: number; moduleHref: string | null; moduleLabel: string | null }[];
  canEdit: boolean;
  cvExportBase: string;
  calculatorHref: string;
  feedbackHref:string;
  weekHref: string;
}) {
  const prep=PREP[locale==="pt"?"pt":locale==="es"?"es":"en"];
  const router = useRouter();
  const [pending, start] = useTransition();
  const [filter, setFilter] = useState<"all" | "top" | "tailored">("all");
  const [sel, setSel] = useState(jobs[0]?.ref ?? "");
  const [mobileDetail, setMobileDetail] = useState(false);
  const [tab, setTab] = useState<"cv" | "message">("cv");
  const intl = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en";
  const regions = new Intl.DisplayNames([intl], { type: "region" });
  const langs = new Intl.DisplayNames([intl], { type: "language" });
  const names = { country: (x: string) => regions.of(x) ?? x, language: (x: string) => langs.of(x) ?? x };
  const dateFmt = new Intl.DateTimeFormat(intl, { day: "numeric", month: "short" });
  const shown = jobs.filter((j, i) => filter === "all" || (filter === "top" ? i < 3 : !!j.item));
  const job = jobs.find((j) => j.ref === sel) ?? jobs[0];

  const copy = (text: string) => {
    void navigator.clipboard?.writeText(text).then(() => toast.success(c.copied));
  };
  const track = (status: "SAVED" | "APPLIED") =>
    job &&
    start(async () => {
      const r = await createApplication({ jobSlug: job.ref, status, source: "MM_WEEKLY", cvVersionId: job.item?.cvVersionId ?? null });
      if (r.ok) {
        toast.success(status === "APPLIED" ? c.applied : c.save);
        router.refresh();
      } else toast.error(r.error);
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="text-muted-foreground">
            {weekLabel} · {c.generatedNote}
          </p>
        </div>
        {weeks.length > 1 && (
          <select aria-label={c.week.replace("{date}", "")} className="h-9 rounded-md border bg-card px-2 text-sm" onChange={(e) => router.push(`${weekHref}${e.target.value}`)} defaultValue={weeks[0]!.key}>
            {weeks.map((w) => (
              <option key={w.key} value={w.key}>
                {w.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* UI audit L-03: list + detail side by side only from 1280 px; below that, list → detail like on mobile. */}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className={cn("overflow-hidden rounded-xl border bg-card", mobileDetail && "hidden xl:block")} aria-label={c.jobs.replace("{n}", String(jobs.length))}>
          <header className="flex flex-wrap items-center gap-2 border-b bg-card-header px-4 py-3">
            <h2 className="text-sm font-semibold">{c.jobs.replace("{n}", String(jobs.length))}</h2>
            <div className="ml-auto inline-flex gap-0.5 rounded-lg bg-muted p-[3px]" role="tablist">
              {(["all", "top", "tailored"] as const).map((f) => (
                <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={cn("rounded-md px-2.5 py-1 text-xs text-muted-foreground", filter === f && "bg-card text-foreground shadow-xs")}>
                  {f === "all" ? c.all : f === "top" ? c.top3 : c.tailored}
                </button>
              ))}
            </div>
          </header>
          <ul className="divide-y">
            {shown.map((j) => (
              <li key={j.ref}>
                <button
                  type="button"
                  onClick={() => {
                    setSel(j.ref);
                    setMobileDetail(true);
                    setTab("cv");
                  }}
                  aria-current={sel === j.ref}
                  className={cn("flex w-full items-center gap-3 border-l-[3px] border-transparent px-4 py-3 text-left hover:bg-muted/50", sel === j.ref && "border-brand bg-brand-soft/60")}
                >
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg font-semibold tabular-nums", j.score >= 85 ? "bg-brand-soft text-brand" : "bg-muted")} aria-label={`${j.score} ${c.fit}`}>
                    {j.score}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{j.title}</span>
                    {/* The eligibility pill sits under the title so it never squeezes it (UI audit L-03, mobile). */}
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span className="truncate">{j.company}</span>
                      <Pill tone={j.elig.status === "ok" ? "success" : j.elig.status === "check" ? "warning" : "danger"}>{jc.elig[j.elig.status]}</Pill>
                    </span>
                  </span>
                  {j.item && <FileText className="size-4 shrink-0 text-brand" aria-label={c.tailored} />}
                </button>
              </li>
            ))}
          </ul>
        </section>

        {job && (
          <div className={cn("grid gap-4", !mobileDetail && "hidden xl:grid")}>
            <button type="button" onClick={() => setMobileDetail(false)} className="flex min-h-11 items-center gap-1.5 text-sm text-brand xl:hidden">
              <ArrowLeft className="size-4" /> {c.back}
            </button>
            <CardShell title={job.title} subtitle={job.title.toLowerCase().includes(job.company.toLowerCase()) ? undefined : job.company} action={job.verified && <Pill tone="brand" icon={<BadgeCheck />}>{c.verifiedOn.replace("{date}", dateFmt.format(new Date(job.checkedAt)))}</Pill>}>
              {/* UI audit L-04: the two blocks sit side by side only where there is room. */}
              <div className="grid gap-4 2xl:grid-cols-2">
                <div className="grid gap-3">
                  <EligibilityBox elig={job.elig} c={jc} names={names} />
                  <p className="text-sm">
                    <b className="font-medium">{c.why}:</b> <span className="text-muted-foreground">{job.why}</span>
                  </p>
                </div>
                {job.checks && (
                  <div>
                    <p className="mb-1.5 font-semibold">{c.checks.title}</p>
                    <ul className="grid gap-1 text-sm text-muted-foreground">
                      {(["open", "officialDomain", "noPaymentAsked", "recent"] as const).map((k) => (
                        <li key={k} className="flex items-center gap-2">
                          {/* A failed check reads as "not done", not as crossed out (UI audit §3.2). */}
                          {job.checks![k] ? <Check className="size-4 text-success" aria-hidden /> : <X className="size-4 text-warning" aria-hidden />}
                          <span className={cn(!job.checks![k] && "text-warning")}>{c.checks[k]}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {canEdit && job.status !== "APPLIED" && (
                  <Button size="sm" disabled={pending} onClick={() => track("APPLIED")} className="bg-brand-button text-white hover:bg-brand-button/90">
                    <Send /> {c.applied}
                  </Button>
                )}
                {canEdit && !job.status && (
                  <Button size="sm" variant="outline" disabled={pending} onClick={() => track("SAVED")}>
                    {c.save}
                  </Button>
                )}
                <Button size="sm" variant="outline" asChild>
                  <Link href={calculatorHref}>
                    <Scale /> {c.compare}
                  </Link>
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <a href={job.jobHref} target="_blank" rel="noreferrer">
                    <ExternalLink /> {c.open}
                  </a>
                </Button>
                {job.preparation && <p className="text-xs text-muted-foreground">{prep.title} · {prep[job.preparation as "check"]}</p>}
                {job.rate && <p className="text-xs text-muted-foreground tabular-nums">{prep.rate} · {prep[job.rate.origin as "unknown"]} · {[job.rate.min,job.rate.max].filter(v=>v!=null).join("–")} {job.rate.currency}</p>}
                {canEdit && <Button size="sm" variant="ghost" asChild><Link href={feedbackHref+encodeURIComponent(job.ref)}><MessageSquare /> {prep.fb.cta}</Link></Button>}
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto"
                  onClick={() =>
                    window.confirm(c.reportConfirm) &&
                    start(async () => {
                      const r = await reportJob(job.ref, "user_report");
                      if (r.ok) toast.success(c.reported);
                    })
                  }
                >
                  <Flag /> {c.report}
                </Button>
              </div>
            </CardShell>

            <section className="overflow-hidden rounded-xl border bg-card">
              <div className="flex gap-5 border-b px-5" role="tablist">
                {(["cv", "message"] as const).map((t) => (
                  <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("-mb-px border-b-2 border-transparent py-3 text-muted-foreground", tab === t && "border-foreground font-medium text-foreground")}>
                    {c.tabs[t]}
                  </button>
                ))}
              </div>
              <div className="p-5">
                {!job.item || !(tab === "cv" ? job.item.cvText : job.item.message)?.trim() ? (
                  <p className="text-sm text-muted-foreground">{c.noItem}</p>
                ) : (
                  <>
                    <div className="max-h-80 overflow-y-auto rounded-[10px] bg-muted p-4 text-[13px] leading-[21px] whitespace-pre-line">{tab === "cv" ? job.item.cvText : (job.item.message ?? "")}</div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => copy(tab === "cv" ? job.item!.cvText : (job.item!.message ?? ""))}>
                        <Copy /> {c.copy}
                      </Button>
                      {tab === "cv" && job.item.cvVersionId && (
                        <>
                          <Button size="sm" variant="outline" asChild>
                            <a href={`${cvExportBase}/${job.item.cvVersionId}/export?format=pdf`}>{c.pdf}</a>
                          </Button>
                          <Button size="sm" variant="outline" asChild>
                            <a href={`${cvExportBase}/${job.item.cvVersionId}/export?format=docx`}>{c.word}</a>
                          </Button>
                        </>
                      )}
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">{c.generatedNote}</p>
                  </>
                )}
              </div>
            </section>

            <CardShell title={c.gaps.title} subtitle={c.gaps.sub} bodyClassName="p-0">
              {gaps.length ? (
                <ul className="divide-y">
                  {gaps.map((g) => (
                    <li key={g.skill} className="flex items-center gap-3 px-5 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{g.skill}</p>
                        <p className="text-xs text-muted-foreground">{c.gaps.seen.replace("{n}", String(g.seenIn))}</p>
                      </div>
                      {g.moduleHref ? (
                        <Button size="sm" variant="outline" asChild>
                          <a href={g.moduleHref}>
                            <GraduationCap /> {g.moduleLabel ?? c.gaps.module}
                          </a>
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">{c.gaps.noModule}</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-4 text-sm text-muted-foreground">{c.gaps.none}</p>
              )}
            </CardShell>
          </div>
        )}
      </div>
    </div>
  );
}
