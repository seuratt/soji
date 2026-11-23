"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { previewCvMatches, saveCvPrefs } from "@/app/actions/cv-review";
import { COMMON_COUNTRIES, ENGLISH_LEVELS, GOALS, HOURS_BANDS, JOB_TYPES, PAY_FLOORS, PLATFORM_EXPERIENCE, TARGET_FIELDS, WORK_LANGUAGES, WORLDWIDE, rolesForGoal } from "@/lib/cv/constants";
import { track } from "@/lib/track";

/** Answers of the question screens. Only enums, country codes and an optional first name (spec 18.2 rule 3: no email, no file). */
export type WizardAnswers = {
  firstName: string;
  goal: string;
  roleTypes: string[];
  targetField: string;
  countries: string[];
  languages: string[];
  englishLevel: string;
  hoursBand: string;
  jobTypes: string[];
  platformExperience: string;
  payFloorBand: string;
};

export const EMPTY_ANSWERS: WizardAnswers = { firstName: "", goal: "", roleTypes: [], targetField: "", countries: [], languages: [], englishLevel: "", hoursBand: "", jobTypes: [], platformExperience: "", payFloorBand: "" };

/** One question per screen (designer doc §6). "welcome" and "cv" are the first and last screens of the landing wizard. */
export const QUESTION_SCREENS = ["goal", "roles", "area", "where", "langs", "time", "exp"] as const;
export type ScreenId = "welcome" | (typeof QUESTION_SCREENS)[number] | "cv";
export const LANDING_SCREENS: ScreenId[] = ["welcome", ...QUESTION_SCREENS, "cv"];
/** Single-choice screens move on by themselves after a short confirmation (W-01). */
export const AUTO_ADVANCE: ScreenId[] = ["goal", "area"];

/** The error key that blocks a screen, or null. Checked only when the person tries to move on (W-08), never on arrival. */
export function screenError(id: ScreenId, a: WizardAnswers): string | null {
  if (id === "goal" && !a.goal) return "goal";
  if (id === "roles" && a.roleTypes.length === 0) return "roles";
  if (id === "area" && !a.targetField) return "area";
  if (id === "where" && a.countries.length === 0) return "countries";
  if (id === "langs" && a.languages.length === 0) return "languages";
  if (id === "time" && !a.hoursBand) return "hours";
  if (id === "time" && a.jobTypes.length === 0) return "types";
  if (id === "exp" && !a.platformExperience) return "experience";
  return null;
}

const STORE = "soji-cv-wizard";
export function loadWizard(): { step: number; answers: WizardAnswers; skipped: boolean } | null {
  try {
    const raw = window.sessionStorage.getItem(STORE);
    if (!raw) return null;
    const j = JSON.parse(raw) as { step?: number; answers?: Partial<WizardAnswers>; skipped?: boolean };
    return { step: Math.max(0, Number(j.step) || 0), answers: { ...EMPTY_ANSWERS, ...j.answers }, skipped: !!j.skipped };
  } catch {
    return null;
  }
}
export function saveWizard(step: number, answers: WizardAnswers, skipped = false) {
  try {
    window.sessionStorage.setItem(STORE, JSON.stringify({ step, answers, skipped }));
  } catch {
    /* storage unavailable: the wizard still works, it just won't survive a reload */
  }
}
export function clearWizard() {
  try {
    window.sessionStorage.removeItem(STORE);
  } catch {
    /* ignore */
  }
}

/** Hidden inputs carrying the answers into the final form. */
export function AnswersHidden({ a }: { a: WizardAnswers }) {
  const multi = (name: string, v: string[]) => v.map((x) => <input key={`${name}-${x}`} type="hidden" name={name} value={x} />);
  return (
    <>
      {a.goal && <input type="hidden" name="goal" value={a.goal} />}
      {multi("roleTypes", a.roleTypes)}
      {multi("countries", a.countries)}
      {multi("languages", a.languages)}
      {multi("jobTypes", a.jobTypes)}
      {a.englishLevel && <input type="hidden" name="englishLevel" value={a.englishLevel} />}
      {a.hoursBand && <input type="hidden" name="hoursBand" value={a.hoursBand} />}
      {a.platformExperience && <input type="hidden" name="platformExperience" value={a.platformExperience} />}
      {a.payFloorBand && <input type="hidden" name="payFloorBand" value={a.payFloorBand} />}
    </>
  );
}

/* ----------------------------------------------------------------------------------------------- controls */

const OPTION =
  "cv-pop relative flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-line bg-white/[0.03] px-4 py-3 text-left text-[15px] text-text transition-colors hover:bg-white/[0.06] has-[:checked]:border-accent-strong has-[:checked]:bg-accent-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-strong";
const HIDDEN_INPUT = "peer absolute inset-0 cursor-pointer opacity-0";

function Mark({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`ml-auto flex size-5 shrink-0 items-center justify-center rounded-full border ${on ? "border-accent-strong bg-accent-button text-white" : "border-line"}`}>
      {on && <Check className="size-3.5" />}
    </span>
  );
}

/** Big single-choice tiles with an emoji (the emoji is decoration; the text is the label). */
function Tiles({ name, labelledBy, options, value, onPick, label, icon, err }: { name: string; labelledBy: string; options: readonly string[]; value: string; onPick: (v: string) => void; label: (v: string) => string; icon?: (v: string) => string; err: string | null }) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} aria-describedby={err ? `${name}-err` : undefined} className="grid gap-2.5 sm:grid-cols-2">
      {options.map((o) => (
        <label key={o} className={OPTION}>
          <input type="radio" name={`w-${name}`} value={o} checked={value === o} onChange={() => onPick(o)} className={HIDDEN_INPUT} />
          {icon && <span aria-hidden className="cv-emoji text-2xl leading-none">{icon(o)}</span>}
          <span className="min-w-0">{label(o)}</span>
          <Mark on={value === o} />
        </label>
      ))}
      {err && <p id={`${name}-err`} role="alert" className="text-sm text-danger sm:col-span-2">{err}</p>}
    </div>
  );
}

/** Multi-choice chips with an optional limit; trying to pass it shakes the group and says why. */
function Chips({ name, legend, options, value, onChange, label, max, err, note, srLegend = false }: { name: string; legend: string; options: readonly string[]; value: string[]; onChange: (v: string[]) => void; label: (v: string) => string; max?: number; err: string | null; note?: string; srLegend?: boolean }) {
  const [shake, setShake] = useState(0);
  const full = max !== undefined && value.length >= max;
  const t = useTranslations("cv.wizard");
  return (
    <fieldset aria-describedby={[err ? `${name}-err` : "", `${name}-note`].join(" ").trim() || undefined}>
      <legend className={srLegend ? "sr-only" : "mb-2 text-sm font-medium text-text"}>{legend}</legend>
      <div key={shake} className={`flex flex-wrap gap-2 ${shake ? "cv-shake" : ""}`}>
        {options.map((o) => {
          const on = value.includes(o);
          return (
            <label key={o} className="cv-pop relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line bg-white/[0.03] px-4 py-2 text-sm text-text transition-colors hover:bg-white/[0.06] has-[:checked]:border-accent-strong has-[:checked]:bg-accent-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-strong">
              <input
                type="checkbox"
                name={`w-${name}`}
                value={o}
                checked={on}
                onChange={() => {
                  if (!on && full) {
                    setShake((n) => n + 1);
                    return;
                  }
                  onChange(on ? value.filter((x) => x !== o) : [...value, o]);
                }}
                className={HIDDEN_INPUT}
              />
              {on && <Check aria-hidden className="size-3.5 text-accent-strong" />}
              {label(o)}
            </label>
          );
        })}
      </div>
      <p id={`${name}-note`} aria-live="polite" className="mt-2 text-xs text-text-muted">
        {full && shake ? t("maxReached") : note}
      </p>
      {err && <p id={`${name}-err`} role="alert" className="mt-1 text-sm text-danger">{err}</p>}
    </fieldset>
  );
}

/** Segmented control: native radios, one row, each segment at least 44 px; an optional line under the chosen one. */
function Segmented({ name, legend, options, value, onChange, label, desc, err }: { name: string; legend: string; options: readonly string[]; value: string; onChange: (v: string) => void; label: (v: string) => string; desc?: (v: string) => string; err?: string | null }) {
  return (
    <fieldset aria-describedby={[err ? `${name}-err` : "", desc && value ? `${name}-desc` : ""].join(" ").trim() || undefined}>
      <legend className="mb-2 text-sm font-medium text-text">{legend}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl border border-line bg-white/[0.03] p-1">
        {options.map((o) => (
          <label key={o} className="relative flex min-h-11 cursor-pointer items-center justify-center rounded-xl px-2 py-2 text-center text-sm text-text-muted transition-colors hover:text-text has-[:checked]:bg-accent-button has-[:checked]:font-semibold has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-strong">
            <input type="radio" name={`w-${name}`} value={o} checked={value === o} onChange={() => onChange(o)} className={HIDDEN_INPUT} />
            {label(o)}
          </label>
        ))}
      </div>
      {desc && value && <p id={`${name}-desc`} className="mt-1.5 text-xs text-text-muted">{desc(value)}</p>}
      {err && <p id={`${name}-err`} role="alert" className="mt-1 text-sm text-danger">{err}</p>}
    </fieldset>
  );
}

/** On/off preference with its state in words, not only colour. */
export function Switch({ id, label, hint, checked, onChange, name }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; name?: string }) {
  const t = useTranslations("cv.wizard");
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="min-w-0 text-sm text-text">
        {label}
        {hint && <span className="mt-0.5 block text-xs text-text-muted">{hint}</span>}
      </label>
      <span className="flex shrink-0 items-center gap-2">
        <span aria-hidden className="text-xs text-text-muted">{checked ? t("on") : t("off")}</span>
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          onClick={() => onChange(!checked)}
          className={`relative h-7 w-12 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong ${checked ? "bg-accent-button" : "bg-line"}`}
        >
          <span aria-hidden className={`absolute left-0 top-0.5 size-6 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${checked ? "translate-x-[22px]" : "translate-x-0.5"}`} />
        </button>
        {name && checked && <input type="hidden" name={name} value="on" />}
      </span>
    </div>
  );
}

/** Minimum pay: a slider with four marked stops and the value read out live (USD per hour: what the roles pay in). */
function PaySlider({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const t = useTranslations("cv.wizard");
  const idx = Math.max(0, PAY_FLOORS.indexOf((value || "any") as never));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor="w-pay" className="text-sm font-medium text-text">{t("payLabel")}</label>
        <span aria-hidden className="text-sm font-semibold text-text">{t(`payValues.${PAY_FLOORS[idx]}`)}</span>
      </div>
      <input
        id="w-pay"
        type="range"
        min={0}
        max={PAY_FLOORS.length - 1}
        step={1}
        value={idx}
        aria-valuetext={t(`payValues.${PAY_FLOORS[idx]}`)}
        aria-describedby="w-pay-hint"
        onChange={(e) => onChange(PAY_FLOORS[Number(e.target.value)])}
        className="mt-3 h-11 w-full cursor-pointer accent-[var(--color-accent)]"
      />
      <div aria-hidden className="flex justify-between text-[11px] text-text-muted">
        {PAY_FLOORS.map((p) => <span key={p}>{t(`payValues.${p}`)}</span>)}
      </div>
      <p id="w-pay-hint" className="mt-1.5 text-xs text-text-muted">{t("payHint")}</p>
    </div>
  );
}

/** Countries: the most common ones as chips, any other from a list, and a switch for "any country" that turns the rest off (W-10, W-11). */
function CountryPicker({ value, onChange, countries, err }: { value: string[]; onChange: (v: string[]) => void; countries: { code: string; name: string }[]; err: string | null }) {
  const t = useTranslations("cv.wizard");
  const anywhere = value.includes(WORLDWIDE);
  const name = (c: string) => countries.find((x) => x.code === c)?.name ?? c;
  const common = [...new Set([...value.filter((c) => c !== WORLDWIDE), ...COMMON_COUNTRIES, "PT", "ES", "GB"])].slice(0, 12);
  return (
    <div className="space-y-4">
      <Switch id="w-anywhere" label={t("anywhereSwitch")} checked={anywhere} onChange={(on) => onChange(on ? [WORLDWIDE] : [])} />
      <div aria-disabled={anywhere} className={`grid transition-[grid-template-rows,opacity] duration-200 motion-reduce:transition-none ${anywhere ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"}`}>
        <div className="overflow-hidden" inert={anywhere}>
          <Chips name="countries" legend={t("countries")} options={common} value={value.filter((c) => c !== WORLDWIDE)} max={5} onChange={onChange} label={name} err={err} />
          <label htmlFor="w-country" className="mt-1 block text-xs text-text-muted">{t("countryOther")}</label>
          <select
            id="w-country"
            value=""
            disabled={value.length >= 5}
            onChange={(e) => e.target.value && !value.includes(e.target.value) && onChange([...value.filter((c) => c !== WORLDWIDE), e.target.value])}
            className="mt-1 w-full rounded-xl border border-line bg-white/[0.04] px-4 py-3 text-base text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong"
          >
            <option value="">{t("countryAdd")}</option>
            {countries.filter((c) => !value.includes(c.code)).map((c) => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------------------------- screens */

/** Body of one question screen. `labelledBy` is the screen title's id: one accessible name per question (W-02). */
export function ScreenBody({ id, a, set, countries, error, labelledBy, onAutoAdvance }: { id: ScreenId; a: WizardAnswers; set: (patch: Partial<WizardAnswers>) => void; countries: { code: string; name: string }[]; error: string | null; labelledBy: string; onAutoAdvance?: (patch: Partial<WizardAnswers>) => void }) {
  const t = useTranslations("cv.wizard");
  const tc = useTranslations("cv");
  const err = (k: string) => (error === k ? t(`errors.${k}`) : null);
  const pick = (patch: Partial<WizardAnswers>) => {
    set(patch);
    onAutoAdvance?.(patch);
  };

  if (id === "goal")
    return (
      <Tiles
        name="goal"
        labelledBy={labelledBy}
        options={GOALS}
        value={a.goal}
        onPick={(goal) => pick({ goal, roleTypes: a.roleTypes.filter((r) => (rolesForGoal(goal as never) as readonly string[]).includes(r)) })}
        label={(v) => t(`goals.${v}`)}
        icon={(v) => t(`goalIcons.${v}`)}
        err={err("goal")}
      />
    );
  if (id === "roles")
    return <Chips name="roles" legend={t("screens.roles.title")} srLegend options={rolesForGoal((a.goal || null) as never)} value={a.roleTypes} max={3} onChange={(roleTypes) => set({ roleTypes })} label={(v) => t(`roles.${v}`)} note={t("rolesCount", { n: a.roleTypes.length })} err={err("roles")} />;
  if (id === "area")
    return <Tiles name="area" labelledBy={labelledBy} options={TARGET_FIELDS} value={a.targetField} onPick={(targetField) => pick({ targetField })} label={(v) => tc(`fields.${v}`)} err={err("area")} />;
  if (id === "where") return <CountryPicker value={a.countries} onChange={(countries) => set({ countries })} countries={countries} err={err("countries")} />;
  if (id === "langs") {
    const ai = a.goal === "ai_training" || a.goal === "both";
    return (
      <div className="space-y-5">
        <Chips name="languages" legend={t("languages")} options={WORK_LANGUAGES} value={a.languages} onChange={(languages) => set({ languages })} label={(v) => t(`langs.${v}`)} err={err("languages")} />
        {ai && a.languages.length > 0 && !a.languages.includes("en") && <p role="status" className="rounded-xl border border-line p-3 text-sm text-text">{t("noEnglish")}</p>}
        <Segmented name="english" legend={t("english")} options={ENGLISH_LEVELS} value={a.englishLevel} onChange={(englishLevel) => set({ englishLevel })} label={(v) => t(`englishLevels.${v}`)} desc={(v) => t(`englishDesc.${v}`)} />
        {a.englishLevel === "basic" && <p role="status" className="text-sm text-text-muted">{t("basicEnglish")}</p>}
      </div>
    );
  }
  if (id === "time")
    return (
      <div className="space-y-5">
        <Segmented name="hours" legend={t("hours")} options={HOURS_BANDS} value={a.hoursBand} onChange={(hoursBand) => set({ hoursBand })} label={(v) => t(`hoursBands.${v}`)} err={err("hours")} />
        <Chips name="types" legend={t("types")} options={JOB_TYPES} value={a.jobTypes} onChange={(jobTypes) => set({ jobTypes })} label={(v) => t(`jobTypes.${v}`)} err={err("types")} />
      </div>
    );
  if (id === "exp")
    return (
      <div className="space-y-6">
        <Segmented name="experience" legend={t("experience")} options={PLATFORM_EXPERIENCE} value={a.platformExperience} onChange={(platformExperience) => set({ platformExperience })} label={(v) => t(`expShort.${v}`)} err={err("experience")} />
        <PaySlider value={a.payFloorBand} onChange={(payFloorBand) => set({ payFloorBand })} />
      </div>
    );
  return null;
}

/** Progress, title and help of a screen. Focus moves to the title when the screen changes (spec 18.11). */
export function ScreenHead({ id, n, total, headRef, titleId }: { id: ScreenId; n: number; total: number; headRef: React.RefObject<HTMLHeadingElement | null>; titleId: string }) {
  const t = useTranslations("cv.wizard");
  return (
    <div>
      <div className="flex items-center gap-3">
        <div aria-hidden className="h-1.5 flex-1 rounded-full bg-line">
          <div className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${(n / total) * 100}%` }} />
        </div>
        <p aria-live="polite" className="shrink-0 text-xs font-semibold text-text-muted">{t("progress", { n, total })}</p>
      </div>
      <h2 id={titleId} ref={headRef} tabIndex={-1} className="font-display mt-5 text-2xl font-semibold text-text focus:outline-none sm:text-[1.7rem]">
        {t(`screens.${id}.title`)}
      </h2>
      <p className="mt-1.5 text-sm text-text-muted">{t(`screens.${id}.help`)}</p>
    </div>
  );
}

/** "N open SOJI roles already match your answers": a real count from the server, shown only once there is one (W-25). */
export function MatchReward({ a, enabled }: { a: WizardAnswers; enabled: boolean }) {
  const t = useTranslations("cv.wizard");
  const [n, setN] = useState<number | null>(null);
  const key = JSON.stringify([a.goal, a.roleTypes, a.targetField, a.countries, a.languages, a.englishLevel, a.hoursBand, a.jobTypes, a.payFloorBand]);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const { targetField, ...rest } = a;
    previewCvMatches(rest, targetField).then((x) => live && setN(x)).catch(() => {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);
  if (!enabled || !n) return null;
  return (
    <p role="status" className="cv-fade-in mt-4 rounded-xl bg-accent-soft px-3 py-2 text-sm font-medium text-text">
      <span aria-hidden>🎯 </span>
      {n === 1 ? t("rewardOne") : t("reward", { n })}
    </p>
  );
}

/**
 * Result page, after a skip: the questions with the CV already uploaded (spec 18.3.5).
 * Saves the answers and the page then shows the matching roles.
 */
const PREFS_SCREENS: ScreenId[] = ["goal", "roles", "where", "langs", "time", "exp"];
export function CvPrefsForm({ token, countries, initial, startOpen = false, onCancel }: { token: string; countries: { code: string; name: string }[]; initial?: Partial<WizardAnswers>; startOpen?: boolean; onCancel?: () => void }) {
  const t = useTranslations("cv.wizard");
  const tm = useTranslations("cv.matches");
  const [open, setOpen] = useState(startOpen);
  const [i, setI] = useState(0);
  const [a, setA] = useState<WizardAnswers>({ ...EMPTY_ANSWERS, ...initial });
  const [error, setError] = useState<string | null>(null);
  const [state, action, pending] = useActionState(saveCvPrefs.bind(null, token), {});
  const head = useRef<HTMLHeadingElement>(null);
  const id = PREFS_SCREENS[i];
  const last = i === PREFS_SCREENS.length - 1;

  useEffect(() => {
    if (open) head.current?.focus();
  }, [open, i]);

  // Saved: close the editor (the page re-renders with the new roles).
  useEffect(() => {
    if (state.ok) onCancel?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.ok]);

  if (!open)
    return (
      <section className="mt-8 rounded-2xl border border-surface-border bg-surface p-5" aria-labelledby="ask-title">
        <h2 id="ask-title" className="font-semibold text-text">{tm("askTitle")}</h2>
        <p className="mt-1 text-sm text-text-muted">{tm("askBody")}</p>
        <button type="button" onClick={() => { setOpen(true); track("wizard_open", { src: "result" }); }} className="mt-3 inline-flex min-h-11 items-center rounded-full border border-accent-strong px-5 text-sm font-semibold text-accent-strong hover:bg-accent-soft">
          {tm("askButton")}
        </button>
      </section>
    );

  const next = () => {
    const e = screenError(id, a);
    setError(e);
    if (e) {
      track("wizard_error", { field: e, src: "result" });
      return;
    }
    track("wizard_step_complete", { step: i + 1, src: "result" });
    setI(i + 1);
  };
  return (
    <form
      action={action}
      className="mt-8 rounded-2xl border border-surface-border bg-surface p-5"
      onSubmit={(e) => {
        const er = screenError(id, a);
        if (er) {
          e.preventDefault();
          setError(er);
        }
      }}
    >
      <ScreenHead id={id} n={i + 1} total={PREFS_SCREENS.length} headRef={head} titleId="prefs-title" />
      <div key={id} className="cv-step-in mt-5">
        <ScreenBody id={id} a={a} set={(p) => { setA({ ...a, ...p }); setError(null); }} countries={countries} error={error} labelledBy="prefs-title" />
      </div>
      {last && <AnswersHidden a={a} />}
      {state.error && <p role="alert" className="mt-3 text-sm text-danger">{t("errors.roles")}</p>}
      <div className="mt-6 flex items-center gap-3">
        {i > 0 ? (
          <button type="button" onClick={() => { setError(null); setI(i - 1); }} className="inline-flex min-h-11 items-center px-3 text-sm font-medium text-text-muted underline">
            {t("back")}
          </button>
        ) : (
          onCancel && (
            <button type="button" onClick={onCancel} className="inline-flex min-h-11 items-center px-3 text-sm font-medium text-text-muted underline">
              {t("close")}
            </button>
          )
        )}
        {!last ? (
          <button type="button" onClick={next} className="ml-auto inline-flex min-h-11 items-center rounded-full bg-accent-button px-6 text-sm font-semibold text-white hover:opacity-90">
            {t("next")}
          </button>
        ) : (
          <button type="submit" disabled={pending} className="ml-auto inline-flex min-h-11 items-center rounded-full bg-accent-button px-6 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
            {t("save")}
          </button>
        )}
      </div>
    </form>
  );
}

/** "Your CV for: …" with a Change link that reopens the questions already filled in (designer doc R-09). */
export function PrefsLine({ text, token, countries, initial }: { text: string; token: string; countries: { code: string; name: string }[]; initial: Partial<WizardAnswers> }) {
  const t = useTranslations("cv.wizard");
  const [edit, setEdit] = useState(false);
  if (edit) return <CvPrefsForm token={token} countries={countries} initial={initial} startOpen onCancel={() => setEdit(false)} />;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-2 text-base font-medium text-text">
      {text}
      <button type="button" onClick={() => { setEdit(true); track("wizard_open", { src: "result_change" }); }} className="inline-flex min-h-11 items-center text-[15px] font-medium text-accent-strong underline">
        {t("residenceChange")}
      </button>
    </p>
  );
}
