import { Award, Check, Lock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { CourseModule } from "@/lib/academy/content";

export type OutlineLabels = { title: string; stepNames: Record<"read" | "example" | "quiz", string>; locked: string; done: string; minutes: (n: number) => string };

/** The whole course as a list: modules, their steps, what is done, what is locked and where you are. Rendered in the side column and in the mobile sheet. */
export function CourseOutline({ course, done, paid, currentModuleId, currentStepId, labels }: { course: CourseModule[]; done: Set<string>; paid: boolean; currentModuleId: string; currentStepId: string; labels: OutlineLabels }) {
  return (
    <nav aria-label={labels.title}>
      <p className="px-2 text-xs font-semibold uppercase tracking-wide text-text-muted">{labels.title}</p>
      <ol className="mt-3 space-y-1">
        {course.map((m) => {
          const complete = m.steps.length > 0 && m.steps.every((s) => done.has(s.id));
          const open = m.free || paid;
          const here = m.id === currentModuleId;
          return (
            <li key={m.id}>
              <Link href={`/academy/m/${m.slug}/1`} className={`flex min-h-11 items-start gap-2 rounded-xl px-2 py-2 text-sm focus-visible:outline-2 focus-visible:outline-accent ${here ? "bg-accent-soft font-semibold text-text" : "text-text-muted hover:bg-white/[0.04] hover:text-text"}`}>
                <span aria-hidden className="w-5 shrink-0 pt-0.5 text-xs text-text-muted">{m.order}.</span>
                <span className="min-w-0 flex-1">{m.title}<span className="block text-xs font-normal text-text-muted">{labels.minutes(m.minutes)}</span></span>
                {complete ? <Award className="mt-0.5 size-4 shrink-0 text-success" aria-label={labels.done} /> : !open ? <Lock className="mt-0.5 size-3.5 shrink-0" aria-label={labels.locked} /> : null}
              </Link>
              {here && (
                <ol className="ml-7 mt-1 space-y-0.5 border-l border-line pl-3">
                  {m.steps.map((s) => (
                    <li key={s.id}>
                      <Link href={`/academy/m/${m.slug}/${s.order}`} aria-current={s.id === currentStepId ? "step" : undefined} className={`flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm focus-visible:outline-2 focus-visible:outline-accent ${s.id === currentStepId ? "font-semibold text-text" : "text-text-muted hover:text-text"}`}>
                        {done.has(s.id) ? <Check className="size-3.5 text-success" aria-label={labels.done} strokeWidth={3} /> : <span aria-hidden className="size-3.5 rounded-full border border-line" />}
                        {labels.stepNames[s.kind]}
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
