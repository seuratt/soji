"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Lock, Plus, Sparkles, X } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { Combobox } from "@/components/app/v2/ui/combobox";
import { FileDrop } from "@/components/app/v2/ui/file-drop";
import { AlertDialog } from "@/components/app/v2/ui/alert-dialog";
import { ChoiceList } from "@/components/app/v2/ui/choice-list";
import { List } from "@/components/app/v2/ui/list";
import { Panel } from "@/components/app/v2/ui/panel";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { FlowShell } from "@/components/app/v2/shell/flow-shell";
import { CV_EXTENSIONS } from "@/components/app/v2/screens/profile/cv-check-dialog";
import { callUpload, MAX_UPLOAD_BYTES } from "@/lib/app/upload-guard";
import { applyProfileDraft, readCvForProfile, saveProfileSection } from "@/app/actions/app-profile";
import { saveWizardAnswers, setWizardStep, wizardResult, type WizardResult } from "@/app/actions/app-onboarding";
import type { ProfileDraft } from "@/lib/app/profile";
import { LANGUAGE_LEVELS, MAX_TARGET_ROLES } from "@/lib/app/profile-schema";
import { duplicateLanguageIndex, nextFreeLanguage, parsePrefsNumbers, type PrefsErrors } from "@/lib/app/onboarding-v2";
import { EQUIPMENT, EXPERIENCE, GOALS, START_WHEN, WIZARD_STEPS, initialWizardStep, type Equipment, type Experience, type Goal, type StartWhen } from "@/lib/app/profile-wizard";
import type { ONBOARDING_COPY } from "@/lib/app/copy-onboarding";
import type { ONBOARDING_V2_COPY } from "@/lib/app/copy-onboarding-v2";
import type { WIZARD_V2_COPY } from "@/lib/app/copy-wizard-v2";
import type { PROFILE_COPY } from "@/lib/app/copy-profile";
import { RowSkeleton, LoadingStatus } from "@/components/app/v2/ui/skeleton";
import { useDelayedFlag } from "@/components/app/v2/hooks/use-delayed-flag";
import { TrialDialog, type TrialCopy } from "@/components/app/v2/trial/trial-dialog";

type C = (typeof ONBOARDING_COPY)["en"];
type V = (typeof ONBOARDING_V2_COPY)["en"];
type W = (typeof WIZARD_V2_COPY)["en"];
type P = (typeof PROFILE_COPY)["en"];

const ACCEPT = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const langKey = (ls: { code: string; level: string }[]) => ls.map((l) => `${l.code}:${l.level}`).join("|");

export type WizardInitial = {
  targetRoles: string[];
  targetField: string | null;
  minHourlyUsd: number | null;
  hoursPerWeek: number | null;
  country: string;
  languages: { code: string; level: string }[];
  goal: Goal | null;
  startWhen: StartWhen | null;
  experience: Experience | null;
  /** null = not answered; [] = "none of these". */
  equipment: Equipment[] | null;
};

/** A snapshot of every answer, to tell whether the current screen has unsaved answers ("Sair" asks only then). */
type Answers = { goal: string; roles: string; field: string; langs: string; country: string; hours: string; start: string; rate: string; exp: string; equip: string };
const snap = (a: { goal: Goal | null; roles: string[]; field: string | null; langs: { code: string; level: string }[]; country: string; hours: string; start: StartWhen | null; rate: string; exp: Experience | null; equip: string[] }): Answers => ({
  goal: a.goal ?? "",
  roles: a.roles.join("|"),
  field: a.field ?? "",
  langs: langKey(a.langs),
  country: a.country,
  hours: a.hours,
  start: a.start ?? "",
  rate: a.rate,
  exp: a.exp ?? "",
  equip: [...a.equip].sort().join("|"),
});

/**
 * Profile wizard after sign-up (APP-544), evolved from the five-step onboarding (APP-533): ten screens, one question
 * each, the bar always in the same place, Enter advances, Esc never leaves (only "Sair", which asks when the screen has
 * unsaved answers). Every screen can be skipped; the step lives in the URL (`?step=`), so the browser Back goes back.
 * The last screen shows the real number of open jobs that fit (no loader theatre, no invented numbers) and, on the free
 * plan, the shared 7-day trial dialog when the free week can really start.
 */
export function OnboardingScreen({
  c,
  v,
  w,
  pc,
  stored,
  startStep,
  paid,
  trialAvailable,
  trial,
  trialErrors,
  locale,
  homeHref,
  jobsHref,
  billingHref,
  roles,
  fields,
  countries,
  languages,
  initial,
}: {
  c: C;
  v: V;
  w: W;
  pc: P;
  /** Completed screens (`wizardStep`, 0..10). */
  stored: number;
  /** Screen chosen on the server from `?step=` and the stored progress (`initialWizardStep`). */
  startStep: number;
  paid: boolean;
  trialAvailable: boolean;
  trial: TrialCopy;
  trialErrors: Record<string, string>;
  locale: string;
  homeHref: string;
  jobsHref: string;
  billingHref: string;
  roles: { slug: string; label: string }[];
  fields: { slug: string; label: string }[];
  countries: { code: string; name: string }[];
  languages: { code: string; name: string }[];
  initial: WizardInitial;
}) {
  const router = useRouter();
  const [step, setStepState] = React.useState(startStep);
  const [dir, setDir] = React.useState<1 | -1>(1);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<ProfileDraft | null>(null);
  const [goal, setGoal] = React.useState<Goal | null>(initial.goal);
  const [roleSel, setRoleSel] = React.useState<string[]>(initial.targetRoles);
  const [field, setField] = React.useState<string | null>(initial.targetField);
  const countryName = (code: string) => countries.find((x) => x.code === code)?.name ?? "";
  const [country, setCountry] = React.useState(initial.country);
  const [countryText, setCountryText] = React.useState(countryName(initial.country));
  const [langs, setLangs] = React.useState(initial.languages);
  const [hours, setHours] = React.useState(initial.hoursPerWeek == null ? "" : String(initial.hoursPerWeek));
  const [start, setStart] = React.useState<StartWhen | null>(initial.startWhen);
  const [rate, setRate] = React.useState(initial.minHourlyUsd == null ? "" : String(initial.minHourlyUsd));
  const [exp, setExp] = React.useState<Experience | null>(initial.experience);
  // "none" is an explicit answer ("Não tenho nenhum destes"); nothing ticked = not answered (no hints, M4).
  const NONE = "none";
  const equipStart = initial.equipment == null ? [] : initial.equipment.length === 0 ? [NONE] : initial.equipment;
  const [equip, setEquip] = React.useState<string[]>(equipStart);
  const [skipNote, setSkipNote] = React.useState(false);
  /** After "Escolher tipo de trabalho" on the result, saving screen 3 goes straight back to the result. */
  const returnTo = React.useRef<number | null>(null);
  const [prefErrors, setPrefErrors] = React.useState<PrefsErrors>({});
  const [result, setResult] = React.useState<WizardResult | null | undefined>(undefined);
  const showResultSkel = useDelayedFlag(result === undefined && step === WIZARD_STEPS);
  const [exitOpen, setExitOpen] = React.useState(false);
  const [trialOpen, setTrialOpen] = React.useState(false);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const langListRef = React.useRef<HTMLFieldSetElement>(null);
  const langFocus = React.useRef<number | null>(null);
  const [langError, setLangError] = React.useState(-1);
  const moved = React.useRef(false);
  const pushed = React.useRef(0);
  const stepRef = React.useRef(step);
  React.useEffect(() => {
    stepRef.current = step;
  }, [step]);

  const current = { goal, roles: roleSel, field, langs, country, hours, start, rate, exp, equip };
  const [baseline, setBaseline] = React.useState<Answers>(() =>
    snap({ goal: initial.goal, roles: initial.targetRoles, field: initial.targetField, langs: initial.languages, country: initial.country, hours: initial.hoursPerWeek == null ? "" : String(initial.hoursPerWeek), start: initial.startWhen, rate: initial.minHourlyUsd == null ? "" : String(initial.minHourlyUsd), exp: initial.experience, equip: equipStart }),
  );
  const now = snap(current);
  const answered = !!file || (step === 2 && !!draft) || (Object.keys(now) as (keyof Answers)[]).some((k) => now[k] !== baseline[k]);

  // The URL always names the step (?step=); Back/Forward of the browser move between steps.
  React.useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("step") !== String(startStep)) {
      url.searchParams.set("step", String(startStep));
      window.history.replaceState(null, "", url);
    }
    const onPop = () => {
      const n = initialWizardStep(window.location.search, Math.max(stored, stepRef.current - 1));
      if (n < stepRef.current) pushed.current = Math.max(0, pushed.current - 1);
      else pushed.current += 1;
      setDir(n < stepRef.current ? -1 : 1);
      moved.current = true;
      setError(null);
      setStepState(n);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [startStep, stored]);

  React.useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  React.useEffect(() => {
    const i = langFocus.current;
    if (i == null) return;
    langFocus.current = null;
    const rows = langListRef.current?.querySelectorAll<HTMLElement>(".v2-flow-lang");
    const row = rows && rows.length ? rows[Math.min(i, rows.length - 1)] : null;
    const target = row?.querySelector<HTMLElement>("button, select") ?? langListRef.current?.querySelector<HTMLElement>(".v2-flow-add-lang");
    target?.focus();
  }, [langs]);

  // Screen 10: the real count, computed on the server from the saved profile.
  React.useEffect(() => {
    if (step !== WIZARD_STEPS || result !== undefined) return;
    let alive = true;
    void wizardResult(locale).then((r) => alive && setResult(r));
    return () => {
      alive = false;
    };
  }, [step, result, locale]);

  const back = () => {
    if (pending || step <= 1) return;
    if (pushed.current > 0) {
      window.history.back();
      return;
    }
    const n = step - 1;
    setDir(-1);
    moved.current = true;
    setError(null);
    setStepState(n);
    const url = new URL(window.location.href);
    url.searchParams.set("step", String(n));
    window.history.replaceState(null, "", url);
  };

  const go = (n: number) => {
    void setWizardStep(n - 1);
    setDir(n < step ? -1 : 1);
    moved.current = true;
    setError(null);
    setStepState(n);
    const url = new URL(window.location.href);
    url.searchParams.set("step", String(n));
    window.history.pushState(null, "", url);
    pushed.current += 1;
    setBaseline(snap(current));
    setFile(null);
    if (n === WIZARD_STEPS) setResult(undefined); // answers may have changed: count again
  };

  /** Back to an earlier screen without losing progress (result without a kind of work → screen 3, QA I1). */
  const jumpTo = (n: number) => {
    setDir(-1);
    moved.current = true;
    setError(null);
    setStepState(n);
    const url = new URL(window.location.href);
    url.searchParams.set("step", String(n));
    window.history.pushState(null, "", url);
    pushed.current += 1;
    setResult(undefined);
    returnTo.current = WIZARD_STEPS;
  };

  const finish = async () => {
    setPending(true);
    await setWizardStep(WIZARD_STEPS);
    router.push(homeHref);
  };

  const saveAnswers = async (payload: Record<string, unknown>, nextStep: number) => {
    setPending(true);
    const r = await saveWizardAnswers(payload);
    setPending(false);
    if (!r.ok) return setError(w.error);
    go(nextStep);
  };

  const readCv = async () => {
    if (!file) return go(3);
    setPending(true);
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    const r = await callUpload(() => readCvForProfile(fd));
    setPending(false);
    if (!r.ok) return setError(pc.errors[r.error]);
    setDraft(r.draft);
  };

  const next = async () => {
    if (pending) return;
    switch (step) {
      case 1:
        return saveAnswers({ goal }, 2);
      case 2: {
        if (!draft) return readCv();
        setPending(true);
        const r = await applyProfileDraft(draft);
        setPending(false);
        if (!r.ok) return setError(pc.errors[r.error]);
        // Languages read from the CV fill screen 4 (the draft replaced the stored ones when it brought any).
        if (draft.languages.length) setLangs(draft.languages.filter((l, i, a) => a.findIndex((x) => x.code === l.code) === i));
        setDraft(null);
        return go(3);
      }
      case 3: {
        setPending(true);
        const r = await saveProfileSection("preferences", { targetRoles: roleSel, targetField: field });
        setPending(false);
        if (!r.ok) return setError(pc.errors[r.error]);
        const back = returnTo.current;
        returnTo.current = null;
        return go(back ?? 4);
      }
      case 4: {
        const dup = duplicateLanguageIndex(langs);
        setLangError(dup);
        if (dup >= 0) {
          requestAnimationFrame(() => langListRef.current?.querySelectorAll<HTMLElement>(".v2-flow-lang")[dup]?.querySelector<HTMLElement>("button, select")?.focus());
          return;
        }
        setPending(true);
        const r = await saveProfileSection("eligibility", { languages: langs });
        setPending(false);
        if (!r.ok) return setError(pc.errors[r.error]);
        return go(5);
      }
      case 5: {
        setPending(true);
        const r = await saveProfileSection("eligibility", { country: country || null });
        setPending(false);
        if (!r.ok) return setError(pc.errors[r.error]);
        return go(6);
      }
      case 6: {
        const parsed = parsePrefsNumbers("", hours);
        setPrefErrors(parsed.errors);
        if (parsed.errors.hoursPerWeek) {
          requestAnimationFrame(() => document.querySelector<HTMLElement>(".v2-flow-main [aria-invalid='true']")?.focus());
          return;
        }
        setPending(true);
        const r = await saveProfileSection("preferences", { hoursPerWeek: parsed.hoursPerWeek });
        const a = r.ok ? await saveWizardAnswers({ startWhen: start }) : r;
        setPending(false);
        if (!a.ok) return setError(w.error);
        return go(7);
      }
      case 7: {
        const parsed = parsePrefsNumbers(rate, "");
        setPrefErrors(parsed.errors);
        if (parsed.errors.minHourlyUsd) {
          requestAnimationFrame(() => document.querySelector<HTMLElement>(".v2-flow-main [aria-invalid='true']")?.focus());
          return;
        }
        setPending(true);
        const r = await saveProfileSection("preferences", { minHourlyUsd: parsed.minHourlyUsd });
        setPending(false);
        if (!r.ok) return setError(pc.errors[r.error]);
        return go(8);
      }
      case 8:
        return saveAnswers({ experience: exp }, 9);
      case 9:
        // Nothing ticked = not answered: keep it unanswered (null), so the job panel never claims a gap.
        if (equip.length === 0) return go(10);
        return saveAnswers({ equipment: equip.includes(NONE) ? [] : equip }, 10);
      default:
        return finish();
    }
  };

  const fileStep = step === 2 && !draft;
  const noWork = step === WIZARD_STEPS && result === null;
  const primaryLabel = fileStep ? (pending ? c.s1.reading : c.s1.choose) : step === 2 ? c.s2.save : noWork ? w.result.pickWork : step === WIZARD_STEPS ? w.finish : w.continue;
  const primaryReason = fileStep && !file ? v.chooseFile : undefined;
  const headingId = `wiz-q-${step}`;
  const langName = (code: string) => languages.find((x) => x.code === code)?.name ?? code;
  const levelLabel = (lv: string) => (lv === "native" ? pc.elig.native : lv);
  const q = (title: string, body: string) => (
    <>
      <h1 id={headingId} ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">
        {title}
      </h1>
      <p className="v2-body v2-flow-sub">{body}</p>
    </>
  );

  const footer = (
    <>
      {step > 1 ? (
        <Button variant="ghost" onClick={back} disabled={pending}>
          {c.back}
        </Button>
      ) : null}
      <span className="v2-flow-bar-gap" />
      {step < WIZARD_STEPS ? (
        <Button
          variant="ghost"
          onClick={() => {
            if (step === 3 && roleSel.length === 0 && !skipNote) {
              // QA I1: say what skipping costs (once), without blocking.
              setSkipNote(true);
              return;
            }
            if (step === 2) setDraft(null);
            go(step + 1);
          }}
          disabled={pending}
        >
          {w.skip}
        </Button>
      ) : noWork ? (
        <Button variant="ghost" onClick={() => void finish()} disabled={pending}>
          {w.finish}
        </Button>
      ) : null}
      <Button onClick={() => (noWork ? jumpTo(3) : void next())} loading={pending} disabledReason={primaryReason}>
        {primaryLabel}
      </Button>
    </>
  );

  const countLine =
    result == null ? null : result.count === 0 ? w.result.countNone : result.count === 1 ? w.result.countOne : w.result.countMany.replace("{n}", new Intl.NumberFormat(locale).format(result.count));

  return (
    <FlowShell
      end={
        <Button variant="ghost" onClick={() => (answered ? setExitOpen(true) : router.push(homeHref))}>
          {v.exit}
        </Button>
      }
      progress={{ step, total: WIZARD_STEPS, label: v.progress, valueText: w.stepOf.replace("{n}", String(step)) }}
      footer={footer}
    >
      <form
        key={step}
        className="v2-flow-step"
        data-dir={dir === 1 ? "next" : "back"}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (primaryReason) return;
          if (noWork) jumpTo(3);
          else void next();
        }}
        aria-labelledby={headingId}
      >
        <p className="v2-meta v2-flow-stepof">
          {w.stepOf.replace("{n}", String(step))} · {w.steps[step - 1]}
        </p>

        {step === 1 && (
          <>
            {q(w.goal.title, w.goal.body)}
            <ChoiceList type="single" label={w.goal.label} options={GOALS.map((g) => ({ value: g, label: w.goal.options[g] }))} value={goal ?? ""} onChange={(x) => setGoal(x as Goal)} />
          </>
        )}

        {step === 2 && !draft && (
          <>
            {q(w.cv.title, w.cv.body)}
            <FileDrop
              label={v.fileLabel}
              hint={v.fileHint}
              accept={ACCEPT}
              extensions={CV_EXTENSIONS}
              maxBytes={MAX_UPLOAD_BYTES}
              fileName={file?.name}
              error={fileError}
              disabled={pending}
              onFile={(f) => {
                setFile(f);
                setFileError(null);
                setError(null);
              }}
              onError={(why) => {
                setFile(null);
                setFileError(why === "size" ? v.fileSize : v.fileType);
              }}
            />
            <p className="v2-caption v2-flow-note">{c.s1.privacy}</p>
            <Button variant="secondary" className="v2-flow-alt" onClick={() => go(3)} disabled={pending}>
              {c.s1.noCv}
            </Button>
          </>
        )}

        {step === 2 && draft && (
          <>
            {q(w.cv.review, w.cv.reviewBody)}
            {draft.experiences.length === 0 && draft.skills.length === 0 && draft.languages.length === 0 ? (
              <Panel>
                <p className="v2-body v2-flow-sub">{c.s2.nothing}</p>
              </Panel>
            ) : (
              <Panel>
                <dl className="v2-flow-dl">
                  {draft.headline ? (
                    <div>
                      <dt className="v2-meta">{pc.tabs.about}</dt>
                      <dd className="v2-label">{draft.headline}</dd>
                    </div>
                  ) : null}
                  {draft.experiences.length > 0 && (
                    <div>
                      <dt className="v2-meta">{c.s2.roles}</dt>
                      <dd>
                        <ul className="v2-flow-checks">
                          {draft.experiences.map((e, i) => (
                            <li key={i}>
                              <Check className="size-3.5" aria-hidden="true" />
                              <span>
                                {e.title}
                                {e.company ? <span className="v2-flow-note"> · {e.company}</span> : null}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                  )}
                  {draft.skills.length > 0 && (
                    <div>
                      <dt className="v2-meta">{c.s2.skills}</dt>
                      <dd className="v2-body">{draft.skills.join(", ")}</dd>
                    </div>
                  )}
                  {draft.languages.length > 0 && (
                    <div>
                      <dt className="v2-meta">{c.s2.languages}</dt>
                      <dd className="v2-body">{draft.languages.map((l) => `${langName(l.code)} (${levelLabel(l.level)})`).join(", ")}</dd>
                    </div>
                  )}
                </dl>
                {draft.confidence === "low" ? <p className="v2-caption v2-flow-warn">{pc.importCv.lowConfidence}</p> : null}
                {!paid ? <p className="v2-caption v2-flow-note">{pc.importCv.freeOnly}</p> : null}
              </Panel>
            )}
          </>
        )}

        {step === 3 && (
          <>
            {q(w.work.title, w.work.body)}
            <ChoiceList
              type="multi"
              label={v.rolesLabel}
              options={roles.map((r) => ({ value: r.slug, label: r.label }))}
              value={roleSel}
              onChange={(x) => {
                setRoleSel(x);
                setSkipNote(false);
              }}
              max={MAX_TARGET_ROLES}
              maxReason={v.rolesMax}
            />
            {skipNote && roleSel.length === 0 ? (
              <p className="v2-caption v2-flow-warn" role="status">
                {w.work.skipNote}
              </p>
            ) : null}
            <Field label={pc.prefs.field}>
              <Select options={[{ value: "__none", label: v.fieldNone }, ...fields.map((f) => ({ value: f.slug, label: f.label }))]} value={field ?? "__none"} onValueChange={(x) => setField(x === "__none" ? null : x)} />
            </Field>
          </>
        )}

        {step === 4 && (
          <>
            {q(w.langs.title, w.langs.body)}
            <fieldset ref={langListRef} className="v2-flow-fieldset">
              <legend className="v2-label">{pc.elig.languages}</legend>
              {langs.length === 0 ? <p className="v2-meta">{v.noLanguages}</p> : null}
              {langs.map((l, i) => (
                <div key={i} className="v2-flow-lang">
                  <Select
                    aria-label={v.langN.replace("{n}", String(i + 1))}
                    invalid={langError === i}
                    className="v2-flow-lang-code"
                    options={languages.map((x) => ({ value: x.code, label: x.name }))}
                    value={l.code}
                    onValueChange={(code) => {
                      setLangError(-1);
                      setLangs(langs.map((x, j) => (j === i ? { ...x, code } : x)));
                    }}
                  />
                  <Select
                    aria-label={v.levelN.replace("{n}", String(i + 1))}
                    className="v2-flow-lang-level"
                    options={LANGUAGE_LEVELS.map((lv) => ({ value: lv, label: levelLabel(lv) }))}
                    value={l.level}
                    onValueChange={(level) => setLangs(langs.map((x, j) => (j === i ? { ...x, level } : x)))}
                  />
                  <Button
                    variant="icon"
                    aria-label={v.removeLanguage.replace("{lang}", langName(l.code))}
                    onClick={() => {
                      langFocus.current = i;
                      setLangError(-1);
                      setLangs(langs.filter((_, j) => j !== i));
                    }}
                  >
                    <X aria-hidden="true" />
                  </Button>
                  {langError === i ? (
                    <p className="v2-field-error v2-flow-lang-error" role="alert">
                      {v.duplicateLanguage}
                    </p>
                  ) : null}
                </div>
              ))}
              <Button
                variant="secondary"
                className="v2-flow-add-lang"
                disabledReason={nextFreeLanguage(langs.map((l) => l.code), languages.map((x) => x.code)) == null ? v.allLanguages : undefined}
                onClick={() => {
                  const code = nextFreeLanguage(langs.map((l) => l.code), languages.map((x) => x.code));
                  if (!code) return;
                  langFocus.current = langs.length;
                  setLangs([...langs, { code, level: "B2" }]);
                }}
              >
                <Plus aria-hidden="true" /> {pc.elig.addLanguage}
              </Button>
            </fieldset>
          </>
        )}

        {step === 5 && (
          <>
            {q(w.country.title, w.country.body)}
            <Field label={pc.elig.country}>
              <Combobox
                value={countryText}
                onValueChange={(t) => {
                  setCountryText(t);
                  if (t.trim() === "") setCountry("");
                }}
                onSelect={(o) => {
                  setCountry(o.value);
                  setCountryText(o.label);
                }}
                options={countries.map((x) => ({ value: x.code, label: x.name }))}
                filter
                max={8}
                emptyText={pc.elig.countryNone}
              />
            </Field>
          </>
        )}

        {step === 6 && (
          <>
            {q(w.avail.title, w.avail.body)}
            <Field label={pc.prefs.hours} hint={v.hoursHint} error={prefErrors.hoursPerWeek ? v.errors[prefErrors.hoursPerWeek] : undefined}>
              <Input
                inputMode="numeric"
                value={hours}
                onChange={(e) => {
                  setHours(e.target.value);
                  setPrefErrors((p) => ({ ...p, hoursPerWeek: undefined }));
                }}
              />
            </Field>
            <p id="wiz-start" className="v2-label">
              {w.avail.startLabel}
            </p>
            <ChoiceList type="single" labelledBy="wiz-start" label={w.avail.startLabel} options={START_WHEN.map((s) => ({ value: s, label: w.avail.start[s] }))} value={start ?? ""} onChange={(x) => setStart(x as StartWhen)} />
          </>
        )}

        {step === 7 && (
          <>
            {q(w.rate.title, w.rate.body)}
            <Field label={pc.prefs.minRate} hint={v.rateHint} error={prefErrors.minHourlyUsd ? v.errors[prefErrors.minHourlyUsd] : undefined}>
              <Input
                inputMode="numeric"
                value={rate}
                onChange={(e) => {
                  setRate(e.target.value);
                  setPrefErrors((p) => ({ ...p, minHourlyUsd: undefined }));
                }}
              />
            </Field>
          </>
        )}

        {step === 8 && (
          <>
            {q(w.exp.title, w.exp.body)}
            <ChoiceList type="single" label={w.exp.label} options={EXPERIENCE.map((x) => ({ value: x, label: w.exp.options[x] }))} value={exp ?? ""} onChange={(x) => setExp(x as Experience)} />
          </>
        )}

        {step === 9 && (
          <>
            {q(w.equip.title, w.equip.body)}
            <ChoiceList
              type="multi"
              label={w.equip.label}
              options={[...EQUIPMENT.map((x) => ({ value: x as string, label: w.equip.options[x] })), { value: NONE, label: w.equip.none }]}
              value={equip}
              onChange={(x) => {
                // "None of these" excludes the others and vice versa.
                const added = x.find((v) => !equip.includes(v));
                setEquip(added === NONE ? [NONE] : x.filter((v) => v !== NONE));
              }}
            />
          </>
        )}

        {step === WIZARD_STEPS && (
          <>
            <h1 id={headingId} ref={headingRef} tabIndex={-1} className="v2-display v2-flow-q" aria-live="polite" aria-busy={result === undefined || undefined}>
              {result === undefined ? <span className="v2-sr-only">{w.result.loading}</span> : result === null ? w.result.noRoles : countLine}
            </h1>
            {result === undefined ? (
              <List aria-busy>
                <LoadingStatus loading={showResultSkel} label={w.result.loading} />
                {showResultSkel && <RowSkeleton count={3} />}
              </List>
            ) : result && result.count > 0 ? (
              <>
                <p className="v2-body v2-flow-sub">{result.scored ? w.result.bodyPaid : w.result.bodyFree}</p>
                <List>
                  {result.jobs.map((j) => (
                    <Row
                      key={j.slug}
                      href={`${jobsHref}?job=${encodeURIComponent(j.slug)}`}
                      title={j.title}
                      meta={result.scored ? [j.company] : [j.company, w.result.locked]}
                      trailing={result.scored ? undefined : <Lock className="size-4 v2-flow-note" aria-hidden="true" />}
                    />
                  ))}
                </List>
              </>
            ) : null}
            {result && !result.scored ? (
              <List>
                {trialAvailable ? (
                  <Row
                    className="v2-row--invite"
                    onClick={() => setTrialOpen(true)}
                    leading={<RowIcon icon={<Sparkles aria-hidden="true" />} tone="brand" />}
                    title={w.result.trial}
                    meta={w.result.trialMeta}
                  />
                ) : (
                  <Row className="v2-row--invite" href={billingHref} leading={<RowIcon icon={<Sparkles aria-hidden="true" />} tone="brand" />} title={w.result.pro} meta={w.result.proMeta} />
                )}
              </List>
            ) : null}
            {result && result.scored && result.count > 3 ? (
              <Button variant="secondary" asChild className="v2-flow-alt">
                <a href={jobsHref}>{w.result.seeAll}</a>
              </Button>
            ) : null}
          </>
        )}

        {error ? (
          <p className="v2-flow-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" hidden tabIndex={-1} aria-hidden="true" />
      </form>

      <AlertDialog open={exitOpen} onOpenChange={setExitOpen} title={v.exitTitle} description={v.exitBody} confirmLabel={v.exitConfirm} cancelLabel={v.exitCancel} onConfirm={() => router.push(homeHref)} />
      {trialAvailable ? <TrialDialog open={trialOpen} onOpenChange={setTrialOpen} t={trial} errors={trialErrors} /> : null}
    </FlowShell>
  );
}
