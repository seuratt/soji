"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Button } from "@/components/app/v2/ui/button";
import { Switch } from "@/components/app/v2/ui/switch";
import { Mascot } from "@/components/app/v2/ui/mascot";
import { Skeleton } from "@/components/app/v2/ui/skeleton";
import { toast } from "@/components/app/v2/ui/toast";
import { applyDoneStart, type ApplyDoneStart } from "@/app/actions/app-apply-done";
import { saveWizardAnswers, wizardResult, type WizardResult } from "@/app/actions/app-onboarding";
import { setAlertFrequency } from "@/app/actions/app-alerts";
import { APPLY_DONE_COPY } from "@/lib/app/copy-apply-done";
import { appLocale } from "@/lib/app/copy";
import { intlLocale } from "@/lib/app/money";
import { payAnswer, payRanges, whereAnswer, type DoneQuestion } from "@/lib/app/apply-done";
import type { WorkType } from "@/lib/app/profile-wizard";
import { useAviFlags } from "@/components/app/v2/screens/avi/avi-flags";
import { AviPushAsk } from "@/components/app/v2/screens/avi/push-ask";
import { ShareButton } from "@/components/app/v2/screens/avi/social-cards";
import { AVI_LESSON_COPY } from "@/lib/app/copy-avi-lesson";
import { applyLesson, type LessonResult } from "@/app/actions/app-avi-lesson";
import { LessonCeremony } from "./apply-lesson";

/**
 * "Candidatura registada" (Pedro 2026-12-13, end-to-end test). Opens right after "Sim, candidatei-me", never before:
 * the job stays on top, then 4 one-tap questions (only those still open), one per screen, chips only, "2 de 4", "Saltar"
 * on each and "Mais tarde" for all. Every tap is saved on the spot (saveWizardAnswers, every plan) and the live count of
 * fitting roles follows (wizardResult, the same source as Vagas). The end shows similar roles and the weekly e-mail;
 * Pro is mentioned once, as information. The list the person built is never blurred.
 */
export function ApplyDoneDialog({
  open,
  onOpenChange,
  locale,
  job,
  jobsHref,
  appsHref,
  profileHref,
  billingHref,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  locale: string;
  /** `slug` lets the Avi lesson ceremony (fase 3) read this application's combo; without it the ceremony is skipped. */
  job: { title: string; company: string; slug?: string };
  jobsHref: string;
  appsHref: string;
  profileHref: string;
  billingHref: string;
}) {
  const k = APPLY_DONE_COPY[appLocale(locale)];
  const [start, setStart] = React.useState<ApplyDoneStart | null>(null);
  const [queue, setQueue] = React.useState<DoneQuestion[] | null>(null);
  const [idx, setIdx] = React.useState(0);
  const [work, setWork] = React.useState<WorkType | null>(null);
  const [result, setResult] = React.useState<WizardResult | null>(null);
  const [alertsOn, setAlertsOn] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  // Avi fase 3 (switch avi_lesson): the ceremony comes first, then the questions. Reset on each opening.
  const { lesson: lessonOn, social: socialOn } = useAviFlags();
  const withLesson = lessonOn && !!job.slug;
  const [phase, setPhase] = React.useState<"ceremony" | "questions">(withLesson ? "ceremony" : "questions");
  const [lessonRes, setLessonRes] = React.useState<LessonResult | null | undefined>(undefined);
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPhase(withLesson ? "ceremony" : "questions");
      setLessonRes(undefined);
    }
  }
  React.useEffect(() => {
    if (!open || !withLesson || !job.slug) return;
    let live = true;
    void applyLesson(job.slug)
      .catch(() => null)
      .then((r) => live && setLessonRes(r));
    return () => {
      live = false;
    };
  }, [open, withLesson, job.slug]);
  const ceremony = withLesson && phase === "ceremony";
  const lc = AVI_LESSON_COPY[appLocale(locale)].ceremony;

  React.useEffect(() => {
    if (!open || start) return;
    let live = true;
    void Promise.all([applyDoneStart(), wizardResult(locale).catch(() => null)]).then(([s, r]) => {
      if (!live) return;
      setStart(s);
      setQueue(s?.open ?? []);
      setWork(s?.work ?? null);
      setResult(r);
      setAlertsOn(r?.alerts.frequency === "WEEKLY" || r?.alerts.frequency === "DAILY");
    });
    return () => {
      live = false;
    };
  }, [open, start, locale]);

  const names = React.useMemo(() => {
    const L = intlLocale(locale);
    const region = new Intl.DisplayNames([L], { type: "region" });
    const language = new Intl.DisplayNames([L], { type: "language" });
    return { region: (c: string) => region.of(c) ?? c, language: (c: string) => language.of(c) ?? c };
  }, [locale]);

  const q = queue?.[idx] ?? null;
  const total = queue?.length ?? 0;
  const finished = queue !== null && idx >= total;

  const next = () => setIdx((i) => i + 1);
  // Each new question puts the focus back on the title, so a screen reader hears the step.
  React.useEffect(() => {
    if (idx === 0) return;
    const id = requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(id);
  }, [idx]);

  const save = async (payload: Record<string, unknown>) => {
    setBusy(true);
    try {
      const r = await saveWizardAnswers(payload);
      if (!r.ok) throw new Error(r.error);
      next();
      // The count follows each answer (never blocks the next question).
      void wizardResult(locale)
        .then((x) => x && setResult(x))
        .catch(() => undefined);
    } catch {
      toast.error(k.saveError);
    } finally {
      setBusy(false);
    }
  };

  const toggleAlerts = async (on: boolean) => {
    setAlertsOn(on);
    const r = await setAlertFrequency(on ? "WEEKLY" : "OFF").catch(() => ({ ok: false }));
    if (!r.ok) {
      setAlertsOn(!on);
      toast.error(k.saveError);
    }
  };

  const detectedFacts = start
    ? [
        start.detected.country ? names.region(start.detected.country) : null,
        start.detected.gmt,
        start.detected.language ? k.langLevel.replace("{lang}", capital(names.language(start.detected.language.code), locale)).replace("{level}", start.detected.language.level) : null,
      ].filter(Boolean)
    : [];

  const money = (amount: number, currency: string) =>
    new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);

  const countText = result ? (result.count === 0 ? k.countNone : result.count === 1 ? k.countOne : k.count.replace("{n}", new Intl.NumberFormat(intlLocale(locale)).format(result.count))) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="v2-done" initialFocus="title">
        <div className="v2-grain v2-done-hero" aria-hidden />
        <DialogHeader>
          <div className="flex items-center gap-3">
            {!ceremony && <Mascot pose="celebrar" size="sm" />}
            <div className="min-w-0">
              <DialogTitle ref={titleRef} tabIndex={-1}>
                {ceremony ? lc.title : finished && result ? k.doneTitle : k.title}
              </DialogTitle>
              <DialogDescription className="truncate">
                {job.title} · {job.company}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {ceremony ? (
          <LessonCeremony
            t={lc}
            result={lessonRes}
            onNext={() => {
              setPhase("questions");
              requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
            }}
          />
        ) : queue === null ? (
          <div className="v2-done-body" aria-busy="true">
            <Skeleton width="100%" height={40} radius={10} />
          </div>
        ) : !finished && q ? (
          <div className="v2-done-body" key={q}>
            <div className="flex items-center justify-between gap-2">
              <p className="v2-caption num" aria-live="polite">
                {k.step.replace("{n}", String(idx + 1)).replace("{total}", String(total))}
              </p>
              <Button variant="link" size="sm" onClick={() => onOpenChange(false)}>
                {k.later}
              </Button>
            </div>
            <div className="v2-done-dots" aria-hidden>
              {queue.map((x, i) => (
                <span key={x} data-on={i <= idx ? "" : undefined} />
              ))}
            </div>
            {idx === 0 && detectedFacts.length > 0 && (
              <p className="v2-meta">
                {k.detected.replace("{facts}", detectedFacts.join(" · "))}{" "}
                <Button variant="link" size="sm" asChild>
                  <Link href={profileHref}>{k.detectedFix}</Link>
                </Button>
              </p>
            )}
            <h3 className="v2-heading">{k.q[q].title}</h3>
            <div className="v2-done-chips" role="group" aria-label={k.q[q].title}>
              {q === "where" &&
                (["home", "eu", "visa"] as const).map((c) => (
                  <Chipbtn key={c} disabled={busy} onClick={() => void save(whereAnswer(c, start?.country ?? null))}>
                    {c === "home" ? (start?.country ? k.q.where.home.replace("{country}", names.region(start.country)) : k.q.where.homeUnknown) : k.q.where[c]}
                  </Chipbtn>
                ))}
              {q === "work" &&
                (["fulltime", "parttime", "contract", "hourly"] as const).map((w) => (
                  <Chipbtn
                    key={w}
                    disabled={busy}
                    onClick={() => {
                      setWork(w);
                      void save({ workTypes: [w] });
                    }}
                  >
                    {k.q.work[w]}
                  </Chipbtn>
                ))}
              {q === "pay" && (
                <>
                  {payRanges(work ?? "fulltime", start?.currency ?? "EUR").map((r) => (
                    <Chipbtn key={r.amount} disabled={busy} onClick={() => void save(payAnswer(work ?? "fulltime", { amount: r.amount, period: r.period, currency: r.currency }))}>
                      {k.q.pay.from.replace("{amount}", money(r.amount, r.currency))}
                      {r.period === "HOUR" ? k.q.pay.hour : k.q.pay.month}
                    </Chipbtn>
                  ))}
                  <Chipbtn disabled={busy} onClick={() => void save(payAnswer(work ?? "fulltime", "undisclosed"))}>
                    {k.q.pay.undisclosed}
                  </Chipbtn>
                </>
              )}
              {q === "tz" &&
                (["same", "h3", "h6", "any"] as const).map((z) => (
                  <Chipbtn key={z} disabled={busy} onClick={() => void save({ tzRange: z })}>
                    {k.q.tz[z]}
                  </Chipbtn>
                ))}
            </div>
            <Button variant="ghost" size="sm" className="self-start" disabled={busy} onClick={next}>
              {k.skip}
            </Button>
            {countText && result && result.count > 0 && <Count text={countText} jobs={result.jobs.slice(0, 3)} jobsHref={jobsHref} />}
          </div>
        ) : (
          <div className="v2-done-body">
            {countText ? (
              <p className="v2-heading num">{countText}</p>
            ) : (
              // No usable profile yet (no CV / role): no count to show, so the way to get one.
              <p className="v2-meta">
                {k.doneNoMatch}{" "}
                <Button variant="link" size="sm" asChild>
                  <Link href={profileHref} onClick={() => onOpenChange(false)}>
                    {k.doneNoMatchCta}
                  </Link>
                </Button>
              </p>
            )}
            {result && result.jobs.length > 0 && (
              <section aria-label={k.similar} className="flex flex-col gap-2">
                <p className="v2-label">{k.similar}</p>
                <ul className="v2-stagger v2-stagger--slow flex flex-col gap-1.5">
                  {result.jobs.slice(0, 3).map((j) => (
                    <li key={j.slug}>
                      <Link className="v2-done-job" href={`${jobsHref}?job=${encodeURIComponent(j.slug)}`} onClick={() => onOpenChange(false)}>
                        <span className="min-w-0 truncate">{j.title}</span>
                        <span className="v2-meta shrink-0 truncate">{j.company}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Button variant="link" size="sm" className="self-start" asChild>
                  <Link href={jobsHref} onClick={() => onOpenChange(false)}>
                    {k.seeAll} <ArrowRight aria-hidden />
                  </Link>
                </Button>
              </section>
            )}
            <Switch label={k.alerts} description={k.alertsBody} checked={alertsOn} onCheckedChange={(v) => void toggleAlerts(v)} />
            {/* Avi fase 5: pre-ask for phone notifications after the win (nothing while push is off or already decided). */}
            <AviPushAsk locale={locale} />
            {start && !start.paid && (
              <p className="v2-meta">
                {k.pro}{" "}
                <Button variant="link" size="sm" asChild>
                  <Link href={billingHref}>{k.proLink}</Link>
                </Button>
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              {/* Avi fase 6: share the win (own numbers only, drawn on the server). */}
              {socialOn && <ShareButton locale={locale} kind="apply" variant="ghost" />}
              <Button variant="secondary" asChild>
                <Link href={appsHref} onClick={() => onOpenChange(false)}>
                  {k.inApps}
                </Link>
              </Button>
              <Button onClick={() => onOpenChange(false)}>{k.close}</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Chipbtn({ children, ...rest }: React.ComponentProps<typeof Button>) {
  return (
    <Button variant="secondary" size="sm" className="v2-done-chip" {...rest}>
      {children}
    </Button>
  );
}

/** "142 vagas encaixam em ti" with 2–3 titles, entering one after the other. */
function Count({ text, jobs, jobsHref }: { text: string; jobs: { slug: string; title: string }[]; jobsHref: string }) {
  return (
    <div className="v2-done-count" aria-live="polite">
      <p className="v2-label num">{text}</p>
      <ul className="v2-stagger v2-stagger--slow flex flex-col gap-0.5">
        {jobs.map((j) => (
          <li key={j.slug} className="v2-meta truncate">
            <Link href={`${jobsHref}?job=${encodeURIComponent(j.slug)}`}>{j.title}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const capital = (s: string, locale: string) => s.charAt(0).toLocaleUpperCase(intlLocale(locale)) + s.slice(1);
