import { appDb } from "@/lib/app/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Lock } from "lucide-react";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { requireAcademy } from "@/lib/academy/gate";
import { academyLocale, fill } from "@/lib/academy/locale";
import { getCourse, getQuizQuestions, getStepBody } from "@/lib/academy/content";
import { getLearner } from "@/lib/academy/session";
import { stepAccess } from "@/lib/academy/access";
import { LEARN_COPY } from "@/lib/academy/copy-learn";
import { StepDone } from "@/components/academy/step-actions";
import { Quiz } from "@/components/academy/quiz";
import { StepStepper } from "@/components/academy/step-stepper";
import { SegmentedProgress } from "@/components/academy/progress";
import { CourseOutline } from "@/components/academy/course-outline";
import { OutlineSheet } from "@/components/academy/outline-sheet";
import { ReadingProgress } from "@/components/academy/reading-progress";
import { ContinueBar } from "@/components/academy/continue-bar";
import { StepEnhancements } from "@/components/academy/step-enhancements";
import { CompletionNotice } from "@/components/academy/completion-notice";

export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string; slug: string; step: string }>;
type SearchParams = Promise<{ done?: string; from?: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug, step } = await params;
  const course = await getCourse(locale);
  const m = course.find((x) => x.slug === slug);
  const s = m?.steps.find((x) => x.order === Number(step));
  // Free modules and sample steps may be found in search; everything else stays out of it.
  const open = !!m && !!s && (m.free || s.free);
  return { title: m && s ? `${m.title}: ${s.title}` : "SOJI Academy", description: m?.summary, robots: open ? undefined : { index: false, follow: false } };
}

/** A rough reading time: 200 words a minute, at least one minute. */
const readingMinutes = (text: string) => Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 200));

export default async function StepPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { locale, slug, step: stepParam } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  await requireAcademy();
  const l = academyLocale(locale);
  const c = LEARN_COPY[l];
  const course = await getCourse(l);
  const mod = course.find((m) => m.slug === slug);
  const order = Number(stepParam);
  const step = mod?.steps.find((s) => s.order === order);
  if (!mod || !step) notFound();

  const learner = await getLearner();
  const done = learner ? new Set((await appDb().academyStepProgress.findMany({ where: { learnerId: learner.id }, select: { stepId: true } })).map((d) => d.stepId)) : new Set<string>();
  const paid = !!learner?.paidAt && !learner.refundedAt;
  const access = stepAccess({ learner, moduleFree: mod.free, stepFree: step.free });
  const idx = course.findIndex((m) => m.id === mod.id);
  const nextStep = mod.steps.find((s) => s.order === order + 1);
  const nextModule = course[idx + 1];
  const baseNextHref = nextStep ? `/academy/m/${mod.slug}/${nextStep.order}` : nextModule ? `/academy/m/${nextModule.slug}/1` : "/academy/me";
  // What the next page should celebrate: a finished module, or just a finished step. Only for signed-in readers who have not done this step yet.
  const finishesModule = mod.steps.every((s) => s.id === step.id || done.has(s.id));
  const flag = learner && !done.has(step.id) ? (finishesModule ? `done=module&from=${mod.slug}` : "done=step") : null;
  const nextHref = flag ? `${baseNextHref}?${flag}` : baseNextHref;
  const prevStep = mod.steps.find((s) => s.order === order - 1);
  const prevHref = prevStep ? `/academy/m/${mod.slug}/${prevStep.order}` : idx > 0 ? `/academy/m/${course[idx - 1].slug}/${course[idx - 1].steps.length || 1}` : null;

  const body = access === "open" && step.kind !== "quiz" ? await getStepBody(step.id, l) : null;
  const questions = access === "open" && step.kind === "quiz" ? await getQuizQuestions(mod.id, l) : [];
  const stepLabel = c.read.stepNames[step.kind];
  const outline = (
    <CourseOutline
      course={course}
      done={done}
      paid={paid}
      currentModuleId={mod.id}
      currentStepId={step.id}
      labels={{ title: c.shell.outline, stepNames: c.read.stepNames, locked: c.dash.locked, done: c.dash.done, minutes: (n) => fill(c.dash.minutes, { n }) }}
    />
  );
  const stepperItems = mod.steps.map((s) => ({ order: s.order, label: c.read.stepNames[s.kind], href: `/academy/m/${mod.slug}/${s.order}`, done: done.has(s.id), current: s.id === step.id }));
  const isQuiz = step.kind === "quiz";
  const justDone = sp.done === "module" ? course.find((m) => m.slug === sp.from) : undefined;
  const arrowNext = access === "open" && !isQuiz && (!learner || done.has(step.id)) ? baseNextHref : null;

  return (
    <>
      {access === "open" && !isQuiz && <ReadingProgress />}
      <StepEnhancements stepKey={`${mod.slug}/${order}`} prevHref={prevHref} nextHref={arrowNext} restore={access === "open" && !isQuiz && !done.has(step.id)} />
      <Container className="max-w-6xl py-6 sm:py-8">
        <div className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10">
          <aside className="hidden lg:block">
            <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-1">{outline}</div>
          </aside>

          <div className="min-w-0 max-w-3xl">
            {justDone ? (
              <CompletionNotice kind="module" title={c.shell.moduleDoneTitle} body={fill(c.shell.moduleDoneBody, { title: justDone.title })} dismiss={c.shell.dismiss} />
            ) : sp.done === "step" ? (
              <CompletionNotice kind="step" title={c.shell.stepSaved} dismiss={c.shell.dismiss} />
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-text-muted">{fill(c.shell.moduleOf, { n: mod.order, total: course.length })} · {fill(c.dash.minutes, { n: mod.minutes })}</p>
              <OutlineSheet label={c.shell.openOutline} closeLabel={c.shell.close}>{outline}</OutlineSheet>
            </div>
            <h1 data-step-heading tabIndex={-1} className="mt-2 outline-none font-display text-3xl font-semibold leading-tight text-text sm:text-4xl">{mod.title}</h1>

            <div className="mt-6 space-y-4">
              <StepStepper items={stepperItems} ariaLabel={mod.title} />
              <SegmentedProgress done={mod.steps.map((s) => done.has(s.id))} total={mod.steps.length} label={`${c.shell.progress}: ${mod.title}`} />
            </div>

            {!learner && (
              <p className="mt-5 rounded-2xl border border-accent/30 bg-accent-soft p-3 text-sm text-text">
                {c.shell.guest} <Link href="/academy/signup?src=reader" className="font-semibold underline">{c.read.inviteCta}</Link>
              </p>
            )}

            <div className="mt-8">
              {access === "locked" ? (
                <section className="rounded-3xl border border-line bg-surface p-6 sm:p-8">
                  <p className="flex items-center gap-2 font-semibold text-text"><Lock className="size-5" aria-hidden />{c.read.lockedTitle}</p>
                  <p className="mt-2 text-text-muted">{mod.summary}</p>
                  {mod.goals && (<><h2 className="mt-5 text-sm font-semibold text-text">{c.read.goals}</h2><div className="prose-article prose-lists mt-1 text-sm"><ReactMarkdown remarkPlugins={[remarkGfm]}>{mod.goals}</ReactMarkdown></div></>)}
                  <p className="mt-5 text-text-muted">{c.read.lockedBody}</p>
                  <Link href={learner ? "/academy/me#buy" : "/academy/signup?src=locked"} className="mt-5 inline-flex min-h-12 items-center rounded-full bg-accent-button px-8 font-semibold text-white hover:opacity-90">{c.read.buy}</Link>
                </section>
              ) : isQuiz ? (
                <>
                  <h2 className="mb-4 text-xl font-semibold text-text">{c.quiz.title}</h2>
                  {questions.length > 0 ? <Quiz stepId={step.id} questions={questions} locale={l} loggedIn={!!learner} c={c.quiz} q={c.read} s={c.shell} nextHref={nextHref} /> : <p className="text-text-muted">{c.shell.error}</p>}
                </>
              ) : (
                <>
                  <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-text-muted">
                    <span>{stepLabel}</span><span aria-hidden>·</span><span>{fill(c.shell.readMin, { n: readingMinutes(body?.body ?? "") })}</span>
                    {step.free && !mod.free && <span className="rounded-full bg-accent-soft px-3 py-0.5 text-xs font-medium text-text">{c.read.sample}</span>}
                  </div>
                  <article className="prose-article prose-lists"><ReactMarkdown remarkPlugins={[remarkGfm]}>{body?.body ?? ""}</ReactMarkdown></article>
                </>
              )}
            </div>

            {access === "open" && (
              <ContinueBar position={fill(c.shell.stepOf, { n: order, total: mod.steps.length })} backHref={prevHref} backLabel={c.shell.prevStep}>
                {isQuiz && !done.has(step.id) ? (
                  <p className="text-right text-sm text-text-muted">{c.shell.answerToContinue}</p>
                ) : (
                  <StepDone stepId={step.id} nextHref={nextHref} done={done.has(step.id)} loggedIn={!!learner} labels={{ complete: c.shell.complete, cont: c.shell.cont, error: c.shell.error }} />
                )}
              </ContinueBar>
            )}
          </div>
        </div>
      </Container>
    </>
  );
}
