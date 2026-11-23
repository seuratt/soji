import { appDb } from "@/lib/app/db";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Award, Check, Lock } from "lucide-react";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { confirmAcademyCheckout } from "@/app/actions/academy-checkout";
import { canBuyAcademy, requireAcademy } from "@/lib/academy/gate";
import { academyLocale, academyPath, fill } from "@/lib/academy/locale";
import { getCourse } from "@/lib/academy/content";
import { getLearner } from "@/lib/academy/session";
import { canTakeExam, EXAM, hasPaid, isPast, nextStep } from "@/lib/academy/access";
import { academyPrice, getAcademySettings } from "@/lib/academy/settings";
import { LEARN_COPY } from "@/lib/academy/copy-learn";
import { linkedinAddUrl } from "@/lib/academy/certificate";
import { formatEur } from "@/lib/cv/pricing";
import { absoluteUrl } from "@/lib/site";
import { prisma } from "@/lib/prisma";
import { BuyForm } from "@/components/academy/buy-form";
import { DeleteAccount, ResendVerification, ShowNameToggle } from "@/components/academy/small-forms";
import { ProgressBar } from "@/components/academy/progress";
import { CompletionNotice } from "@/components/academy/completion-notice";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };
type Params = Promise<{ locale: string }>;

export default async function MePage({ params, searchParams }: { params: Params; searchParams: Promise<{ paid?: string; session_id?: string; welcome?: string; done?: string; from?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  await requireAcademy();
  const l = academyLocale(locale);
  const c = LEARN_COPY[l];
  let learner = await getLearner();
  if (!learner) redirect(academyPath(l, "/academy/login"));

  // Back from Stripe: ask Stripe, not the URL, whether the payment went through.
  let waiting = false;
  if (sp.paid && sp.session_id && !hasPaid(learner)) {
    const ok = await confirmAcademyCheckout(sp.session_id);
    if (ok) learner = (await getLearner()) ?? learner;
    else waiting = true;
  }

  const [course, doneRows, progress, attempts, cert, vouchers, settings] = await Promise.all([
    getCourse(l),
    appDb().academyStepProgress.findMany({ where: { learnerId: learner.id }, select: { stepId: true } }),
    appDb().academyProgress.findMany({ where: { learnerId: learner.id, completedAt: { not: null } }, select: { moduleId: true } }),
    appDb().academyAttempt.count({ where: { learnerId: learner.id } }),
    appDb().academyCertificate.findFirst({ where: { learnerId: learner.id, revokedAt: null } }),
    prisma.cvVoucher.findMany({ where: { learnerId: learner.id }, orderBy: { createdAt: "desc" } }),
    getAcademySettings(),
  ]);
  const done = new Set(doneRows.map((d) => d.stepId));
  const medals = new Set(progress.map((p) => p.moduleId));
  const paid = hasPaid(learner);
  const canBuy = await canBuyAcademy();
  const mods = course.map((m) => ({ id: m.id, order: m.order, published: true, steps: m.steps.map((s) => ({ id: s.id, order: s.order })) }));
  const next = nextStep(mods, done);
  const nextMod = next ? course.find((m) => m.id === next.moduleId) : undefined;
  const nextStepObj = nextMod?.steps.find((s) => s.id === next?.stepId);
  const stepsInModule = nextMod?.steps.length ?? 3;
  const examReady = canTakeExam(mods, done, learner);
  const totalSteps = course.reduce((n, m) => n + m.steps.length, 0);
  const doneSteps = course.reduce((n, m) => n + m.steps.filter((x) => done.has(x.id)).length, 0);
  const pct = totalSteps ? Math.round((doneSteps / totalSteps) * 100) : 0;
  // Time left: each module's minutes scaled by the steps still to do, rounded up to 5.
  const minutesLeft = Math.ceil(course.reduce((n, m) => n + (m.steps.length ? m.minutes * (m.steps.filter((x) => !done.has(x.id)).length / m.steps.length) : 0), 0) / 5) * 5;
  const justDone = sp.done === "module" ? course.find((m) => m.slug === sp.from) : undefined;
  const modulesDone = course.filter((m) => m.steps.length > 0 && m.steps.every((x) => done.has(x.id))).length;
  const price = academyPrice(settings);
  const fmtDate = (d: Date) => new Intl.DateTimeFormat(l, { year: "numeric", month: "long", day: "numeric" }).format(d);
  const verifyUrl = cert ? absoluteUrl(`/verify/${cert.code}`) : "";

  return (
    <Container className="max-w-4xl py-10 sm:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold text-text">{c.dash.title}</h1>
      </div>
      {justDone && <div className="mt-4"><CompletionNotice kind="module" title={c.shell.moduleDoneTitle} body={fill(c.shell.moduleDoneBody, { title: justDone.title })} dismiss={c.shell.dismiss} /></div>}
      {sp.welcome && <p className="mt-3 text-text-muted">{c.dash.welcome}</p>}
      {sp.paid && paid && <p role="status" className="mt-3 rounded-xl bg-success/10 p-3 text-text">{c.dash.paidThanks}</p>}
      {waiting && <p role="status" className="mt-3 rounded-xl bg-warning/10 p-3 text-text">{c.dash.paidWait}</p>}

      {!learner.emailVerifiedAt && (
        <section className="mt-6 rounded-3xl border border-line bg-surface p-5">
          <h2 className="font-semibold text-text">{c.dash.verifyTitle}</h2>
          <p className="mt-1 text-sm text-text-muted">{c.dash.verifyBody}</p>
          <div className="mt-2"><ResendVerification c={c.dash} /></div>
        </section>
      )}

      <section className="mt-6 rounded-3xl border border-line bg-surface p-5 sm:p-6" aria-labelledby="overall-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="overall-h" className="text-sm font-medium uppercase tracking-wide text-text-muted">{c.shell.progress}</h2>
          <p className="text-sm font-semibold text-text">{fill(c.shell.overall, { done: doneSteps, total: totalSteps, pct })}</p>
        </div>
        <ProgressBar value={doneSteps} max={totalSteps} label={c.shell.progress} className="mt-3" />
        {minutesLeft > 0 && doneSteps < totalSteps && <p className="mt-2 text-sm text-text-muted">{fill(c.shell.timeLeft, { n: minutesLeft })}</p>}
        <h3 className="mt-5 text-sm font-semibold text-text">{c.shell.milestones}</h3>
        <ol className="mt-2 space-y-2 text-sm">
          {[
            [c.shell.m1, course.length > 0 && modulesDone === course.length],
            [c.shell.m2, !!cert],
            [c.shell.m3, !!cert],
          ].map(([label, ok], i) => (
            <li key={i} className="flex items-center gap-2">
              <span aria-hidden className={`grid size-5 place-items-center rounded-full border text-xs ${ok ? "border-success bg-success text-paper" : "border-line text-text-muted"}`}>{ok ? "✓" : i + 1}</span>
              <span className={ok ? "text-text" : "text-text-muted"}>{label as string}</span>
              <span className="sr-only">{ok ? c.shell.mDone : c.shell.mTodo}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-6 rounded-3xl bg-surface p-6 sm:p-8" aria-labelledby="continue-h">
        <h2 id="continue-h" className="text-sm font-medium uppercase tracking-wide text-text-muted">{c.dash.continueTitle}</h2>
        {next && nextMod && nextStepObj ? (
          <>
            <p className="mt-2 font-display text-2xl font-semibold text-text">{nextMod.title}</p>
            <p className="mt-1 text-text-muted">{c.read.stepNames[nextStepObj.kind]} · {fill(c.dash.step, { n: nextStepObj.order, total: stepsInModule })}</p>
            <Link href={`/academy/m/${nextMod.slug}/${nextStepObj.order}`} className="mt-5 inline-flex min-h-12 items-center rounded-full bg-accent-button px-8 font-semibold text-white hover:opacity-90">{done.size === 0 ? c.dash.start : c.dash.continueCta}</Link>
          </>
        ) : (
          <p className="mt-2 text-lg text-text">{c.dash.allDone}</p>
        )}
      </section>

      <section className="mt-8" aria-labelledby="mods-h">
        <h2 id="mods-h" className="text-xl font-semibold text-text">{c.dash.modules}</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {course.map((m) => {
            const n = m.steps.filter((s) => done.has(s.id)).length;
            const open = m.free || paid;
            return (
              <li key={m.id}>
                <Link href={`/academy/m/${m.slug}/1`} className="block h-full rounded-2xl border border-line bg-surface p-4 hover:border-accent/50 focus-visible:outline-2 focus-visible:outline-accent">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-text"><span className="text-text-muted">{m.order}.</span> {m.title}</p>
                    {medals.has(m.id) ? <span title={c.dash.medal} aria-label={c.dash.medal} className="grid size-7 shrink-0 place-items-center rounded-full bg-success/10 text-success"><Award className="size-4" aria-hidden /></span> : !open ? <Lock className="size-4 shrink-0 text-text-muted" aria-label={c.dash.locked} /> : null}
                  </div>
                  <p className="mt-1 text-xs text-text-muted">{m.free ? c.dash.free : ""}{m.free ? " · " : ""}{fill(c.dash.minutes, { n: m.minutes })}</p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={n} aria-valuemin={0} aria-valuemax={m.steps.length} aria-label={`${m.title}`}><div className="h-full rounded-full bg-accent" style={{ width: `${m.steps.length ? (n / m.steps.length) * 100 : 0}%` }} /></div>
                  <p className="mt-1 text-xs text-text-muted">{n}/{m.steps.length}{n === m.steps.length && m.steps.length > 0 ? ` · ` : ""}{n === m.steps.length && m.steps.length > 0 ? <><Check className="inline size-3 text-success" aria-hidden /> {c.dash.done}</> : null}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {!paid && !canBuy && <p role="status" className="mt-8 rounded-2xl border border-line bg-surface p-4 text-text-muted">{c.dash.soon}</p>}
      {!paid && canBuy && (
        <section id="buy" className="mt-8 rounded-3xl border border-accent/30 bg-accent-soft p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-text">{c.dash.buyTitle}</h2>
          <p className="mt-2 text-text-muted">{c.dash.buyBody}</p>
          <div className="mt-5">
            <BuyForm
              c={c.dash}
              amountCents={price.amountCents}
              priceLabel={formatEur(price.amountCents)}
              launchLine={price.launch && price.until && price.regularCents ? fill(c.dash.launchLine, { date: fmtDate(price.until), regular: formatEur(price.regularCents) }) : null}
              priceLine={fill(c.dash.priceLine, { price: formatEur(price.amountCents) })}
            />
          </div>
        </section>
      )}

      {paid && (
        <section className="mt-8 rounded-3xl bg-surface p-6" aria-labelledby="exam-h">
          <h2 id="exam-h" className="text-xl font-semibold text-text">{c.dash.examTitle}</h2>
          <p className="mt-2 text-text-muted">{cert ? c.dash.examPassed : attempts >= EXAM.maxAttempts ? c.dash.examNoAttempts : examReady ? c.dash.examReady : c.dash.examLocked}</p>
          {!cert && attempts < EXAM.maxAttempts && examReady && <Link href="/academy/exam" className="mt-4 inline-flex min-h-12 items-center rounded-full bg-accent-button px-8 font-semibold text-white hover:opacity-90">{c.dash.examCta}</Link>}
        </section>
      )}

      {cert && (
        <section className="mt-8 rounded-3xl bg-surface p-6" aria-labelledby="cert-h">
          <h2 id="cert-h" className="text-xl font-semibold text-text">{c.dash.certTitle}</h2>
          <p className="mt-1 font-mono text-sm text-text-muted">{cert.code}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href={`/api/academy/certificate/${cert.code}`} className="inline-flex min-h-12 items-center rounded-full bg-accent-button px-6 font-semibold text-white hover:opacity-90">{c.dash.certPdf}</a>
            <Link href={`/verify/${cert.code}`} className="inline-flex min-h-12 items-center rounded-full border border-line px-6 font-semibold text-text hover:border-accent/50">{c.dash.certView}</Link>
            <a href={linkedinAddUrl(cert, verifyUrl)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center rounded-full border border-line px-6 font-semibold text-text hover:border-accent/50">{c.dash.certLinkedin}</a>
          </div>
          <div className="mt-4"><ShowNameToggle c={c.dash} initial={learner.showFullName} /></div>
        </section>
      )}

      {vouchers.length > 0 && (
        <section className="mt-8 rounded-3xl bg-surface p-6" aria-labelledby="voucher-h">
          <h2 id="voucher-h" className="text-xl font-semibold text-text">{c.dash.voucherTitle}</h2>
          {vouchers.map((v) => {
            const state = v.revokedAt ? c.dash.voucherRevoked : v.usedAt ? c.dash.voucherUsed : isPast(v.expiresAt) ? c.dash.voucherExpired : null;
            return (
              <div key={v.id} className="mt-3">
                <p className="font-mono text-lg text-text">{v.code}{state && <span className="ml-3 text-sm font-sans text-text-muted">{state}</span>}</p>
                {!state && <p className="mt-1 text-sm text-text-muted">{fill(c.dash.voucherBody, { date: fmtDate(v.expiresAt) })}</p>}
              </div>
            );
          })}
        </section>
      )}

      <div className="mt-12 border-t border-line pt-4"><DeleteAccount c={c.dash} /></div>
    </Container>
  );
}
