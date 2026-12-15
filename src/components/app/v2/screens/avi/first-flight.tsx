"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { FlowShell } from "@/components/app/v2/shell/flow-shell";
import { Button } from "@/components/app/v2/ui/button";
import { ChoiceList } from "@/components/app/v2/ui/choice-list";
import { Combobox } from "@/components/app/v2/ui/combobox";
import { Field } from "@/components/app/v2/ui/field";
import { MascotSay } from "@/components/app/v2/ui/mascot-say";
import { Ignite } from "@/components/app/v2/ui/ignite";
import { StreakFlame } from "@/components/app/v2/ui/streak-flame";
import { StatStrip } from "@/components/app/v2/ui/stat-strip";
import { playConfetti } from "@/components/app/v2/ui/celebrate";
import { aviMission, type AviMission } from "@/app/actions/app-avi";
import {
  AVI_QUESTION_STEPS,
  AVI_WEEKLY,
  AVI_WHY,
  comboAfter,
  emptyDraft,
  interestedSlugs,
  nextStep,
  prevStep,
  questionProgress,
  readDraft,
  rolesFor,
  stepReady,
  writeDraft,
  type AviDraft,
  type AviStep,
} from "@/lib/app/avi/flow";
import { fillAvi, type AviCopy } from "@/lib/app/copy-avi";
import { GOALS, type Goal, type RoleType } from "@/lib/cv/constants";

const ROLES_MAX = 5;

/**
 * Avi · fase 1 "Primeiro voo" (docs/AVI_FASE1_PRIMEIRO_VOO.md): public, mascot-led onboarding in the order of the
 * Duolingo flow Pedro recorded (IMG_7618–7651): character → questions with reactions → commitment → real count → first
 * Pro offer → first mission → ceremony → light the day → account. Everything lives in a browser draft until sign-up;
 * the App imports it once (AviDraftImport).
 */
export function FirstFlight({
  t,
  locale,
  roles,
  countries,
  registerHref,
  loginHref,
  exitHref,
}: {
  t: AviCopy;
  locale: string;
  roles: { slug: RoleType; label: string }[];
  countries: { code: string; name: string }[];
  registerHref: string;
  loginHref: string;
  exitHref: string;
}) {
  // A draft from an earlier visit picks up where it stopped (answers only; the mission is fetched again). The first screen
  // shows none of it, so reading the browser in the initializer cannot cause a hydration mismatch.
  const [d, setD] = React.useState<AviDraft>(() => (typeof window === "undefined" ? null : readDraft()) ?? emptyDraft());
  const [step, setStep] = React.useState<AviStep>("hello");
  const [reaction, setReaction] = React.useState<string | null>(null);
  const [mission, setMission] = React.useState<AviMission | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [at, setAt] = React.useState(0);
  const [times, setTimes] = React.useState<number[]>([]);
  const [good, setGood] = React.useState<string | null>(null);
  const [countryText, setCountryText] = React.useState(() => countries.find((c) => c.code === d.country)?.name ?? "");
  const [minutes, setMinutes] = React.useState(1);
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  const update = (patch: Partial<AviDraft>) =>
    setD((cur) => {
      const nx = { ...cur, ...patch };
      writeDraft(nx);
      return nx;
    });

  React.useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  const roleLabel = (r: RoleType) => roles.find((x) => x.slug === r)?.label ?? r;
  const loadMission = React.useCallback(async () => {
    setLoading(true);
    try {
      setMission(await aviMission(locale, d.roles));
    } catch {
      setMission({ count: 0, jobs: [] });
    } finally {
      setLoading(false);
    }
  }, [locale, d.roles]);

  const reactionFor = (s: AviStep): string | null => {
    if (s === "goal") return t.reactions.goal;
    if (s === "roles") return t.reactions.roles;
    if (s === "country") return t.reactions.country;
    if (s === "why") return d.why.length ? t.reactions.why[d.why[0]!] : null;
    if (s === "weekly") return t.reactions.weekly;
    return null;
  };

  const go = (to: AviStep) => {
    setStep(to);
    if (to === "count" && !mission) void loadMission();
    if (to === "ceremony") playConfetti();
  };
  const next = () => {
    setReaction(reactionFor(step));
    go(nextStep(step));
  };
  const back = () => {
    setReaction(null);
    go(prevStep(step));
  };

  const answer = (slug: string, yes: boolean) => {
    const now = Date.now();
    const tt = [...times, now];
    setTimes(tt);
    update({ picks: { ...d.picks, [slug]: yes } });
    setGood(t.mission.good[tt.length % t.mission.good.length]!);
    const total = mission?.jobs.length ?? 0;
    if (at + 1 >= total) {
      setMinutes(Math.max(1, Math.round((now - d.startedAt) / 60_000)));
      window.setTimeout(() => go("ceremony"), 700);
    }
    else window.setTimeout(() => (setAt((i) => i + 1), setGood(null)), 700);
  };

  const qTotal = AVI_QUESTION_STEPS.length;
  const qNow = questionProgress(step);
  const showBar = step !== "hello" && step !== "promise";
  const ready = stepReady(step, d, mission?.jobs.length ?? 0);
  const saved = interestedSlugs(d).length;
  const combo = comboAfter(times);
  const accountSay = saved > 1 ? fillAvi(t.account.say, { n: saved }) : saved === 1 ? t.account.sayOne : t.account.sayNone;

  const cta = (() => {
    switch (step) {
      case "hello":
        return <Button block onClick={next}>{t.hello.cta}</Button>;
      case "weekly":
        return <Button block onClick={next} disabled={!ready}>{t.weekly.cta}</Button>;
      case "count":
        return <Button block onClick={next} disabled={loading}>{t.count.cta}</Button>;
      case "offer":
        return (
          <div className="v2-avi-bar2">
            <Button block onClick={() => (update({ wantsPro: true }), next())}>{t.offer.cta}</Button>
            <Button block variant="ghost" onClick={() => (update({ wantsPro: false }), next())}>{t.offer.skip}</Button>
          </div>
        );
      case "mission":
        return null;
      case "ceremony":
        return <Button block onClick={next}>{t.ceremony.cta}</Button>;
      case "ignite":
        return <Button block onClick={next} disabled={!ready}>{t.continue}</Button>;
      case "account":
        return (
          <div className="v2-avi-bar2">
            <Button block asChild>
              <Link href={registerHref}>{t.account.cta}</Link>
            </Button>
            <Button block variant="ghost" asChild>
              <Link href={loginHref}>{t.account.login}</Link>
            </Button>
          </div>
        );
      default:
        return <Button block onClick={next} disabled={!ready}>{t.continue}</Button>;
    }
  })();

  const heading = (text: string, id = "avi-q") => (
    <h1 ref={headingRef} tabIndex={-1} id={id} className="v2-sr-only">
      {text}
    </h1>
  );

  const job = mission?.jobs[at];

  return (
    <FlowShell
      end={
        <Button variant="ghost" asChild>
          <Link href={exitHref}>{t.exit}</Link>
        </Button>
      }
      progress={showBar ? { step: Math.max(qNow, 1), total: qTotal, label: t.progress, valueText: fillAvi(t.stepOf, { n: Math.max(qNow, 1), total: qTotal }) } : undefined}
      footer={
        cta ? (
          <div className="v2-avi-foot">
            {step !== "hello" && step !== "account" && step !== "ceremony" ? (
              <Button variant="ghost" onClick={back}>
                {t.back}
              </Button>
            ) : null}
            <div className="v2-avi-foot-main">{cta}</div>
          </div>
        ) : undefined
      }
    >
      <div className="v2-avi" data-step={step}>
        {step === "hello" && (
          <>
            {heading(t.hello.say)}
            <MascotSay pose="acenar" layout="stack">{t.hello.say}</MascotSay>
          </>
        )}
        {step === "promise" && (
          <>
            {heading(t.promise.say)}
            <MascotSay pose="pensar" layout="stack">{t.promise.say}</MascotSay>
          </>
        )}

        {step === "goal" && (
          <>
            {heading(t.goal.say)}
            <MascotSay pose="pensar" id="avi-say-goal">{t.goal.say}</MascotSay>
            <ChoiceList
              type="single"
              labelledBy="avi-say-goal"
              label={t.goal.say}
              value={d.goal ?? ""}
              onChange={(v) => update({ goal: v as Goal, roles: d.roles.filter((r) => rolesFor(v as Goal).includes(r)) })}
              options={GOALS.map((g) => ({ value: g, label: t.goal.options[g].label, description: t.goal.options[g].description }))}
            />
          </>
        )}

        {step === "roles" && (
          <>
            {heading(t.roles.say)}
            {reaction ? <p className="v2-avi-reaction" aria-live="polite">{reaction}</p> : null}
            <MascotSay pose="pensar" id="avi-say-roles">{t.roles.say}</MascotSay>
            <ChoiceList
              type="multi"
              labelledBy="avi-say-roles"
              label={t.roles.say}
              value={d.roles}
              max={ROLES_MAX}
              maxReason={t.roles.max}
              onChange={(v) => update({ roles: v as RoleType[] })}
              options={rolesFor(d.goal).map((r) => ({ value: r, label: roleLabel(r) }))}
            />
          </>
        )}

        {step === "country" && (
          <>
            {heading(t.country.say)}
            {reaction ? <p className="v2-avi-reaction" aria-live="polite">{reaction}</p> : null}
            <MascotSay pose="pensar">{t.country.say}</MascotSay>
            <Field label={t.country.label} required>
              <Combobox
                value={countryText}
                onValueChange={(x) => {
                  setCountryText(x);
                  if (d.country) update({ country: null });
                }}
                onSelect={(o) => {
                  setCountryText(o.label);
                  update({ country: o.value });
                }}
                options={countries.map((c) => ({ value: c.code, label: c.name }))}
                placeholder={t.country.placeholder}
                emptyText={t.country.empty}
                filter
                max={8}
              />
            </Field>
          </>
        )}

        {step === "why" && (
          <>
            {heading(t.why.say)}
            {reaction ? <p className="v2-avi-reaction" aria-live="polite">{reaction}</p> : null}
            <MascotSay pose="pensar" id="avi-say-why">{t.why.say}</MascotSay>
            <ChoiceList type="multi" labelledBy="avi-say-why" label={t.why.say} value={d.why} onChange={(v) => update({ why: v as AviDraft["why"] })} options={AVI_WHY.map((w) => ({ value: w, label: t.why.options[w] }))} />
          </>
        )}

        {step === "weekly" && (
          <>
            {heading(t.weekly.say)}
            {reaction ? <p className="v2-avi-reaction" aria-live="polite">{reaction}</p> : null}
            <MascotSay pose="lembrar" id="avi-say-weekly">{t.weekly.say}</MascotSay>
            <ChoiceList
              type="single"
              labelledBy="avi-say-weekly"
              label={t.weekly.say}
              value={d.weekly ? String(d.weekly) : ""}
              onChange={(v) => update({ weekly: Number(v) as AviDraft["weekly"] })}
              options={AVI_WEEKLY.map((n) => ({ value: String(n), label: `${n} ${t.weekly.unit}`, description: t.weekly.names[n] }))}
            />
          </>
        )}

        {step === "count" && (
          <>
            {heading(reaction ?? t.count.cta)}
            {reaction ? <p className="v2-avi-reaction" aria-live="polite">{reaction}</p> : null}
            {loading || !mission ? (
              <p role="status" className="v2-body v2-avi-loading">{t.mission.loading}</p>
            ) : (
              <>
                <MascotSay pose="celebrar" layout="stack" live>
                  {mission.count > 0 ? fillAvi(t.count.say, { n: mission.count, role: d.roles.map(roleLabel).join(", ") }) : t.count.none}
                </MascotSay>
                {mission.count > 0 ? (
                  <p className="v2-avi-big" aria-hidden="true">
                    {mission.count}
                    <span>{t.count.unit}</span>
                  </p>
                ) : null}
                <p className="v2-caption v2-avi-note">{t.count.note}</p>
              </>
            )}
          </>
        )}

        {step === "offer" && (
          <>
            {heading(t.offer.title)}
            <div className="v2-avi-offer">
              <span className="v2-avi-tag">
                <Sparkles aria-hidden="true" /> {t.offer.tag}
              </span>
              <p className="v2-title">{t.offer.title}</p>
              <ul>
                {t.offer.points.map((p) => (
                  <li key={p}>
                    <Check aria-hidden="true" /> {p}
                  </li>
                ))}
              </ul>
              <p className="v2-caption">{t.offer.note}</p>
            </div>
          </>
        )}

        {step === "mission" && (
          <>
            {heading(t.mission.say)}
            <MascotSay pose="lembrar">{t.mission.say}</MascotSay>
            {loading ? <p role="status" className="v2-body v2-avi-loading">{t.mission.loading}</p> : null}
            {!loading && (!mission || mission.jobs.length === 0) ? (
              <>
                <p className="v2-body">{t.mission.empty}</p>
                <Button onClick={() => go("account")}>{t.continue}</Button>
              </>
            ) : null}
            {job ? (
              <div className="v2-avi-mission">
                <div className="v2-avi-mission-top">
                  <span className="v2-caption">{fillAvi(t.mission.of, { n: at + 1, total: mission!.jobs.length })}</span>
                  {combo > 1 ? <span className="v2-avi-combo">{fillAvi(t.mission.combo, { n: combo })}</span> : null}
                </div>
                <div className="v2-avi-job" key={job.slug}>
                  <p className="v2-title">{job.title}</p>
                  <p className="v2-body">{job.company}</p>
                  <p className="v2-caption">{job.remote ? t.mission.remote : job.location}</p>
                </div>
                {good ? (
                  <p className="v2-avi-good" aria-live="polite">
                    <Check aria-hidden="true" /> {good}
                  </p>
                ) : (
                  <div className="v2-avi-choices">
                    <Button variant="secondary" onClick={() => answer(job.slug, false)}>
                      {t.mission.no}
                    </Button>
                    <Button onClick={() => answer(job.slug, true)}>{t.mission.yes}</Button>
                  </div>
                )}
              </div>
            ) : null}
          </>
        )}

        {step === "ceremony" && (
          <>
            {heading(t.ceremony.title)}
            <MascotSay pose="celebrar" layout="stack">
              <strong>{t.ceremony.title}</strong> {t.ceremony.body}
            </MascotSay>
            <StatStrip
              items={[
                { label: t.ceremony.seen, value: Object.keys(d.picks).length },
                { label: t.ceremony.saved, value: saved },
                { label: t.ceremony.time, value: `${minutes} min` },
              ]}
            />
          </>
        )}

        {step === "ignite" && (
          <>
            {heading(t.ignite.say)}
            {d.ignited ? (
              <div className="v2-avi-day">
                <StreakFlame days={1} state="done" label={`1 ${t.ignite.dayOne}`} size="lg" />
                <p className="v2-title">{t.ignite.done}</p>
                <p className="v2-body">{t.ignite.week}</p>
              </div>
            ) : (
              <MascotSay pose="chama" layout="stack">{t.ignite.say}</MascotSay>
            )}
            <Ignite label={t.ignite.handle} doneLabel={t.ignite.done} done={d.ignited} onIgnite={() => update({ ignited: true })} />
          </>
        )}

        {step === "account" && (
          <>
            {heading(accountSay)}
            <MascotSay pose="bau" layout="stack">{accountSay}</MascotSay>
            <p className="v2-caption v2-avi-note">{t.account.note}</p>
          </>
        )}
      </div>
    </FlowShell>
  );
}

