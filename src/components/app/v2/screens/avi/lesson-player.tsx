"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { FlowShell } from "@/components/app/v2/shell/flow-shell";
import { Button } from "@/components/app/v2/ui/button";
import { MascotSay } from "@/components/app/v2/ui/mascot-say";
import { StatStrip } from "@/components/app/v2/ui/stat-strip";
import { playConfetti } from "@/components/app/v2/ui/celebrate";
import { toast } from "@/components/app/v2/ui/toast";
import { completeLesson } from "@/app/actions/app-avi-lessons";
import { fillAvi } from "@/lib/app/copy-avi";
import { ShareButton } from "./social-cards";
import { accuracy, advance, answer, finished, orderRight, shuffleOrder, startPlayer, type PlayerState } from "@/lib/app/avi/lessons";
import type { MicroLesson } from "@/lib/app/avi/lessons-content";
import type { AviLessonsCopy } from "@/lib/app/copy-avi-lessons";
import type { AppLocale } from "@/lib/app/copy";

type Phase = "intro" | "play" | "end";
type Checked = { right: boolean } | null;

/**
 * Avi fase 4 · one micro-lesson in full screen (Duolingo 7634–7638): a short intro, one exercise per screen with the progress
 * bar, "Verificar" → green/amber feedback with the reason → "Continuar". A first wrong answer comes back at the end, so every
 * lesson ends on a success. The end records the lesson (completeLesson) and shows XP, first-try share and the way back.
 */
export function LessonPlayer({ lesson, locale, t, homeHref, share = false }: { lesson: MicroLesson; locale: AppLocale; t: AviLessonsCopy; homeHref: string; share?: boolean }) {
  const router = useRouter();
  const L = lesson.t[locale];
  const [phase, setPhase] = React.useState<Phase>("intro");
  const [s, setS] = React.useState<PlayerState>(() => startPlayer(lesson.ex.length));
  const [pick, setPick] = React.useState<number | null>(null);
  const [order, setOrder] = React.useState<number[]>([]);
  const [checked, setChecked] = React.useState<Checked>(null);
  const [result, setResult] = React.useState<{ xp: number | null } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const titleRef = React.useRef<HTMLHeadingElement>(null);

  const exIndex = s.queue[s.pos];
  const ex = exIndex === undefined ? null : lesson.ex[exIndex];
  // The shuffled card order is fixed per exercise and per pass (seeded), so a re-render never reshuffles.
  const shuffled = React.useMemo(() => (ex?.type === "order" ? shuffleOrder(ex.t[locale].items.length, s.pos * 31 + (exIndex ?? 0) + 7) : []), [ex, locale, s.pos, exIndex]);

  const focusTitle = () => requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));

  const finish = async (state: PlayerState) => {
    setPhase("end");
    setSaving(true);
    const r = await completeLesson(lesson.id).catch(() => null);
    setSaving(false);
    if (r?.ok) {
      setResult({ xp: r.xp });
      if (accuracy(state) === 100) playConfetti();
      router.refresh();
    } else toast.error(t.end.failed);
    focusTitle();
  };

  const check = () => {
    if (!ex) return;
    const right = ex.type === "choice" ? pick === ex.correct : orderRight(order, ex.t[locale].items.length);
    setChecked({ right });
    setS((cur) => answer(cur, right));
  };

  const next = () => {
    const n = advance(s);
    setS(n);
    setPick(null);
    setOrder([]);
    setChecked(null);
    if (finished(n)) void finish(n);
    else focusTitle();
  };

  const total = s.queue.length;
  const progress = phase === "play" ? { step: s.pos + (checked ? 1 : 0), total, label: t.bar, valueText: fillAvi(t.step, { n: Math.min(s.pos + 1, total), total }) } : undefined;
  const exit = (
    <Button variant="ghost" size="sm" asChild>
      <Link href={homeHref} aria-label={t.exit}>
        <X aria-hidden="true" />
      </Link>
    </Button>
  );

  if (phase === "intro") {
    return (
      <FlowShell end={exit} footer={<Button block onClick={() => { setPhase("play"); focusTitle(); }}>{t.start}</Button>}>
        <div className="v2-avi v2-lp">
          <h1 className="v2-title" ref={titleRef} tabIndex={-1}>{L.title}</h1>
          <MascotSay pose="pensar" layout="stack">{L.intro}</MascotSay>
          <p className="v2-meta">{t.minutes}</p>
        </div>
      </FlowShell>
    );
  }

  if (phase === "end") {
    const acc = accuracy(s);
    return (
      <FlowShell
        footer={
          <Button block asChild disabled={saving}>
            <Link href={homeHref}>{saving ? t.end.saving : t.end.back}</Link>
          </Button>
        }
      >
        <div className="v2-avi v2-lp" aria-busy={saving}>
          <h1 className="v2-title" ref={titleRef} tabIndex={-1}>{t.end.title}</h1>
          <MascotSay pose="celebrar" layout="stack" live>{acc === 100 ? t.end.sayTop : t.end.say}</MascotSay>
          <StatStrip
            items={[
              ...(result && result.xp != null ? [{ label: result.xp > 0 ? t.end.xp : t.end.xpToday, value: result.xp > 0 ? `+${result.xp}` : "✓" }] : []),
              { label: t.end.accuracy, value: `${acc}%` },
              { label: t.end.exercises, value: lesson.ex.length },
            ]}
          />
          {/* Avi fase 6: share the practice (only after the result is saved, so the count includes this lesson). */}
          {share && !saving && result && <div className="v2-lp-share"><ShareButton locale={locale} kind="lesson" /></div>}
        </div>
      </FlowShell>
    );
  }

  if (!ex) return null;
  const text = ex.t[locale];
  const canCheck = ex.type === "choice" ? pick !== null : order.length === ex.t[locale].items.length;
  const rightText = ex.type === "choice" ? ex.t[locale].options[ex.correct] : ex.t[locale].items.join(" → ");
  return (
    <FlowShell
      end={exit}
      progress={progress}
      footer={
        <div className="v2-lp-foot" data-state={checked ? (checked.right ? "right" : "wrong") : undefined}>
          {checked && (
            <div className="v2-lp-feedback" role="status">
              <p className="v2-lp-verdict">
                {checked.right ? <Check aria-hidden="true" /> : null}
                {checked.right ? t.right : t.wrong}
              </p>
              {!checked.right && (
                <p>
                  <strong>{t.answerWas}</strong> {rightText}
                </p>
              )}
              <p>{text.why}</p>
              {!checked.right && s.retried.includes(exIndex!) && s.queue.lastIndexOf(exIndex!) > s.pos && <p className="v2-meta">{t.again}</p>}
            </div>
          )}
          {checked ? (
            <Button block onClick={next}>{t.next}</Button>
          ) : (
            <Button block onClick={check} disabled={!canCheck}>{t.check}</Button>
          )}
        </div>
      }
    >
      <div className="v2-avi v2-lp" key={s.pos}>
        <h1 className="v2-heading" ref={titleRef} tabIndex={-1}>{text.prompt}</h1>
        <p className="v2-meta">{ex.type === "choice" ? t.pickOne : t.pickOrder}</p>
        {ex.type === "choice" ? (
          <div className="v2-lp-opts" role="radiogroup" aria-label={text.prompt}>
            {ex.t[locale].options.map((o, i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={pick === i}
                className="v2-lp-opt"
                data-state={checked ? (i === ex.correct ? "right" : pick === i ? "wrong" : undefined) : pick === i ? "on" : undefined}
                disabled={!!checked}
                onClick={() => setPick(i)}
              >
                {o}
              </button>
            ))}
          </div>
        ) : (
          <div className="v2-lp-order">
            <ol className="v2-lp-line" aria-label={t.pickOrder}>
              {order.map((itemIdx, i) => (
                <li key={itemIdx}>
                  <button type="button" className="v2-lp-opt" data-state="on" disabled={!!checked} onClick={() => setOrder((o) => o.filter((x) => x !== itemIdx))}>
                    <span className="v2-lp-n">{i + 1}</span> {ex.t[locale].items[itemIdx]}
                  </button>
                </li>
              ))}
            </ol>
            <div className="v2-lp-opts">
              {shuffled
                .filter((itemIdx) => !order.includes(itemIdx))
                .map((itemIdx) => (
                  <button key={itemIdx} type="button" className="v2-lp-opt" disabled={!!checked} onClick={() => setOrder((o) => [...o, itemIdx])}>
                    {ex.t[locale].items[itemIdx]}
                  </button>
                ))}
            </div>
            {order.length > 0 && !checked && (
              <Button variant="link" size="sm" className="self-start" onClick={() => setOrder([])}>
                {t.clear}
              </Button>
            )}
          </div>
        )}
      </div>
    </FlowShell>
  );
}
