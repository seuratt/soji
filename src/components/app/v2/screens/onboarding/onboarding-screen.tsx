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
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { ChoiceList } from "@/components/app/v2/ui/choice-list";
import { List } from "@/components/app/v2/ui/list";
import { Panel } from "@/components/app/v2/ui/panel";
import { Row } from "@/components/app/v2/ui/row";
import { FlowShell } from "@/components/app/v2/shell/flow-shell";
import { CV_EXTENSIONS } from "@/components/app/v2/screens/profile/cv-check-dialog";
import { callUpload, MAX_UPLOAD_BYTES } from "@/lib/app/upload-guard";
import { applyProfileDraft, readCvForProfile, saveProfileSection } from "@/app/actions/app-profile";
import { saveWizardAnswers, setWizardProgress, wizardResult, type WizardResult } from "@/app/actions/app-onboarding";
import type { ProfileDraft } from "@/lib/app/profile";
import { LANGUAGE_LEVELS } from "@/lib/app/profile-schema";
import { duplicateLanguageIndex, nextFreeLanguage, parsePrefsNumbers, type PrefsErrors } from "@/lib/app/onboarding-v2";
import { COMPANY_SIZES, EDUCATION, EQUIPMENT, EXPERIENCE, GOALS, MAX_TITLES, MAX_WIZARD_SKILLS, NOTICE, SCHEDULES, SEARCHING, SECTORS, SENIORITY, SITUATIONS, SKILL_MAX_LEN, START_WHEN, TITLE_MAX_LEN, WORK_TYPES, type CompanySize, type Education, type Equipment, type Experience, type Goal, type Notice, type Schedule, type Searching, type Sector, type Seniority, type Situation, type StartWhen, type WorkType } from "@/lib/app/profile-wizard";
import { ALL_CURRENCIES, PAY_FORMATS, PAY_MAX, parseAmount, type MinPay, type PayCurrency, type PayPeriod } from "@/lib/app/wizard-pay";
import { skillSuggestions } from "@/lib/app/wizard-skills";
import { AREA_LEVELS, MAX_AREAS, PROFESSION_MAX_LEN, areaRoleSlugs, occupationIds, type AreaLevel, type SecondaryArea } from "@/lib/app/profile-profession";
import { ESCO_ATTRIBUTION, escoLocale, type EscoItem } from "@/lib/app/esco-search";
import { escoSkillSuggestions } from "@/app/actions/app-esco";
import { useEscoSearch, useTypedHint } from "./use-esco";
import { setAlertFrequency } from "@/app/actions/app-alerts";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { DONE, initialStep, moveWhy, nextStep, ordinal, prevStep, remoteAbroadOn, sectionOf, sectionProgress, type Progress, type StepId, type WizardAnswers } from "@/lib/app/wizard-graph";
import { DISTANCES, MAX_CITIES, MAX_COUNTRIES, REGION_TOKENS, RELOCATE, RELOCATE_WHEN, TZ_RANGES, VISA_NEED, WORKPLACES, hasEuNationality, type Relocate, type RelocateWhen, type TzRange, type VisaNeed, type WizardCity, type WorkplaceKind } from "@/lib/app/wizard-where";
import { Chip } from "@/components/app/v2/ui/chip";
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
  goals: Goal[];
  goalMain: Goal | null;
  workTypes: WorkType[];
  workTypeMain: WorkType | null;
  targetTitles: string[];
  sectorsSeek: Sector[];
  sectorsAvoid: Sector[];
  startWhen: StartWhen | null;
  experience: Experience | null;
  /** null = not answered; [] = "none of these". */
  equipment: Equipment[] | null;
  /** APP-546 B · "Onde e como". */
  workplaces: WorkplaceKind[];
  remoteScope: string[];
  tzRange: TzRange | null;
  cities: WizardCity[];
  maxDistanceKm: number | null;
  nationalities: string[];
  workCountries: string[];
  relocate: Relocate | null;
  relocateCountries: string[];
  relocateWhen: RelocateWhen | null;
  visaNeed: VisaNeed | null;
  remoteAbroad: boolean | null;
  /** APP-546 C · sections 4–6. `skills`: the saved skill names (CV or earlier answers). */
  seniority: Seniority | null;
  /** APP-550 · detailed profile. */
  profession: string | null;
  professionEsco: string | null;
  secondaryAreas: SecondaryArea[];
  educationLevel: Education | null;
  situation: Situation | null;
  searchingFor: Searching | null;
  skills: string[];
  minPay: MinPay;
  noticePeriod: Notice | null;
  /** null = not answered; [] = none of these. */
  schedules: Schedule[] | null;
  companySizes: CompanySize[];
  inclusiveHints: boolean | null;
};

/** The pay screen's state per kind of work (text while typing; "undisclosed" ticked). */
type PayRow = { amount: string; period: PayPeriod; currency: PayCurrency; undisclosed: boolean };
const EU_EUR = ["AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK"];
/** The currency people in a country usually think in; hourly platforms pay in USD. */
const HOME_CURRENCY: Record<string, string> = { GB: "GBP", BR: "BRL", CH: "CHF", PL: "PLN", CA: "CAD", AU: "AUD", IN: "INR", MX: "MXN", AR: "ARS", CO: "COP", CL: "CLP", ZA: "ZAR", NG: "NGN", KE: "KES", PH: "PHP", SE: "SEK", NO: "NOK", DK: "DKK", CZ: "CZK", HU: "HUF", RO: "RON", JP: "JPY", NZ: "NZD", SG: "SGD", AO: "AOA", MZ: "MZN", CV: "CVE" };
const homeCurrency = (country: string, kind: WorkType): PayCurrency =>
  kind === "hourly" ? "USD" : EU_EUR.includes(country) ? "EUR" : (HOME_CURRENCY[country] ?? "USD");
/** A saved amount as the person would type it (decimal comma outside English: "12,5"). */
const amountText = (n: number, locale: string) => (locale === "en" ? String(n) : String(n).replace(".", ","));
const payRows = (mins: MinPay, country: string, legacyHourlyUsd: number | null, locale = "en"): Record<WorkType, PayRow> =>
  Object.fromEntries(
    WORK_TYPES.map((k) => {
      const m = mins[k];
      if (m === "undisclosed") return [k, { amount: "", period: PAY_FORMATS[k][0], currency: homeCurrency(country, k), undisclosed: true }];
      if (m) return [k, { amount: amountText(m.amount, locale), period: m.period, currency: m.currency, undisclosed: false }];
      if (k === "hourly" && legacyHourlyUsd) return [k, { amount: amountText(legacyHourlyUsd, locale), period: "HOUR", currency: "USD", undisclosed: false }];
      return [k, { amount: "", period: PAY_FORMATS[k][0], currency: homeCurrency(country, k), undisclosed: false }];
    }),
  ) as Record<WorkType, PayRow>;
const paySig = (rows: Record<WorkType, PayRow>) => JSON.stringify(WORK_TYPES.map((k) => [rows[k].amount, rows[k].period, rows[k].currency, rows[k].undisclosed]));

/** Section 3 answers in one signature (unsaved-answers check). */
const whereSig = (x: Pick<WizardInitial, "workplaces" | "remoteScope" | "tzRange" | "cities" | "maxDistanceKm" | "nationalities" | "workCountries" | "relocate" | "relocateCountries" | "relocateWhen" | "visaNeed" | "remoteAbroad">) =>
  JSON.stringify([[...x.workplaces].sort(), [...x.remoteScope].sort(), x.tzRange, x.cities.map((c) => `${c.city}|${c.country}`), x.maxDistanceKm, [...x.nationalities].sort(), [...x.workCountries].sort(), x.relocate, [...x.relocateCountries].sort(), x.relocateWhen, x.visaNeed, x.remoteAbroad]);

/** A snapshot of every answer, to tell whether the current screen has unsaved answers ("Sair" asks only then). */
type Answers = { goals: string; goalMain: string; types: string; typeMain: string; titles: string; seek: string; avoid: string; roles: string; field: string; langs: string; country: string; hours: string; start: string; cond: string; exp: string; equip: string; where: string };
type SnapIn = { goals: string[]; goalMain: string | null; types: string[]; typeMain: string | null; titles: string[]; seek: string[]; avoid: string[]; roles: string[]; field: string | null; langs: { code: string; level: string }[]; country: string; hours: string; start: StartWhen | null; cond: string; exp: Experience | null; equip: string[]; where: string };
const sortJoin = (x: string[]) => [...x].sort().join("|");
const snap = (a: SnapIn): Answers => ({
  goals: sortJoin(a.goals),
  goalMain: a.goalMain ?? "",
  types: sortJoin(a.types),
  typeMain: a.typeMain ?? "",
  titles: a.titles.join("|"),
  seek: sortJoin(a.seek),
  avoid: sortJoin(a.avoid),
  roles: a.roles.join("|"),
  field: a.field ?? "",
  langs: langKey(a.langs),
  country: a.country,
  hours: a.hours,
  start: a.start ?? "",
  cond: a.cond,
  exp: a.exp ?? "",
  equip: [...a.equip].sort().join("|"),
  where: a.where,
});

/**
 * Adaptive profile wizard after sign-up (APP-546, evolved from APP-544 and the five-step onboarding of APP-533).
 * The steps come from `wizard-graph.ts`: six sections (CV · O que procuras · Onde e como · Experiência · Condições ·
 * resultado), and a step shows only when it applies (e.g. "principal" only with more than one pick). One question per
 * screen, the bar always in the same place, Enter advances, Esc never leaves (only "Sair", which asks when the screen has
 * unsaved answers). Every step can be skipped; the step id lives in the URL (`?step=<id>`), so the browser Back goes
 * back. Progress is by section with an estimate of the time left. The last step shows the real number of open jobs that
 * fit (no loader theatre, no invented numbers) and, on the free plan, the shared 7-day trial dialog when the free week
 * can really start.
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
  proFeatures,
  roles,
  fields,
  countries,
  languages,
  cityOptions,
  initial,
}: {
  c: C;
  v: V;
  w: W;
  pc: P;
  /** Furthest completed step (`wizardAt`, or derived from the APP-544 counter), "done" when finished. */
  stored: Progress;
  /** Step chosen on the server from `?step=<id>` and the stored progress (`initialStep`). */
  startStep: StepId;
  paid: boolean;
  trialAvailable: boolean;
  trial: TrialCopy;
  trialErrors: Record<string, string>;
  locale: string;
  homeHref: string;
  jobsHref: string;
  billingHref: string;
  /** Plan facts shown in the end-of-wizard Pro area (free plan only). */
  proFeatures: string[];
  roles: { slug: string; label: string }[];
  fields: { slug: string; label: string }[];
  countries: { code: string; name: string }[];
  languages: { code: string; name: string }[];
  /** Cities with coordinates (distance works for these), labelled "Lisboa, Portugal". */
  cityOptions: { city: string; country: string; label: string }[];
  initial: WizardInitial;
}) {
  const router = useRouter();
  const [step, setStepState] = React.useState<StepId>(startStep);
  const [dir, setDir] = React.useState<1 | -1>(1);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<ProfileDraft | null>(null);
  const [goals, setGoals] = React.useState<Goal[]>(initial.goals);
  const [goalMain, setGoalMain] = React.useState<Goal | null>(initial.goalMain);
  const [types, setTypes] = React.useState<WorkType[]>(initial.workTypes);
  const [typeMain, setTypeMain] = React.useState<WorkType | null>(initial.workTypeMain);
  const [titles, setTitles] = React.useState<string[]>(initial.targetTitles);
  const [titleText, setTitleText] = React.useState("");
  const [seek, setSeek] = React.useState<Sector[]>(initial.sectorsSeek);
  const [avoid, setAvoid] = React.useState<Sector[]>(initial.sectorsAvoid);
  /** Answers that came from the CV just read (shown as "Do teu CV" on the later steps, to confirm). */
  const [cvTitles, setCvTitles] = React.useState<string[]>([]);
  const [cvSkills, setCvSkills] = React.useState<string[]>([]);
  const [cvLangs, setCvLangs] = React.useState(false);
  /** Furthest step completed in this visit (the server keeps its own copy; this only clamps Back/Forward). */
  const reached = React.useRef<Progress>(stored);
  const [roleSel, setRoleSel] = React.useState<string[]>(initial.targetRoles);
  const [field, setField] = React.useState<string | null>(initial.targetField);
  const countryName = (code: string) => countries.find((x) => x.code === code)?.name ?? "";
  const [country, setCountry] = React.useState(initial.country);
  const [countryText, setCountryText] = React.useState(countryName(initial.country));
  const [langs, setLangs] = React.useState(initial.languages);
  const [hours, setHours] = React.useState(initial.hoursPerWeek == null ? "" : String(initial.hoursPerWeek));
  const [start, setStart] = React.useState<StartWhen | null>(initial.startWhen);
  const [exp, setExp] = React.useState<Experience | null>(initial.experience);
  // APP-546 C · sections 4–6.
  const [seniority, setSeniority] = React.useState<Seniority | null>(initial.seniority);
  // APP-550 · profession (ESCO or free text) and up to 5 secondary areas with a level.
  const [profession, setProfession] = React.useState(initial.profession ?? "");
  const [professionEsco, setProfessionEsco] = React.useState<string | null>(initial.professionEsco);
  const [areas, setAreas] = React.useState<SecondaryArea[]>(initial.secondaryAreas);
  const [areaText, setAreaText] = React.useState("");
  const [escoSuggest, setEscoSuggest] = React.useState<EscoItem[]>([]);
  // Up to 50 chips (APP-550; the server takes the same); a longer list from the CV keeps its extra entries in the Profile.
  const [skills, setSkills] = React.useState<string[]>(initial.skills.slice(0, MAX_WIZARD_SKILLS));
  /** Saved skills the person removed here (the only ones the server deletes). */
  const [removedSkills, setRemovedSkills] = React.useState<string[]>([]);
  const [currencyText, setCurrencyText] = React.useState<Partial<Record<WorkType, string>>>({});
  const [skillText, setSkillText] = React.useState("");
  const [education, setEducation] = React.useState<Education | null>(initial.educationLevel);
  const [situation, setSituation] = React.useState<Situation | null>(initial.situation);
  const [searching, setSearching] = React.useState<Searching | null>(initial.searchingFor);
  const [pay, setPay] = React.useState<Record<WorkType, PayRow>>(() => payRows(initial.minPay, initial.country, initial.minHourlyUsd, locale));
  const [payErrors, setPayErrors] = React.useState<Partial<Record<WorkType, string>>>({});
  const [notice, setNotice] = React.useState<Notice | null>(initial.noticePeriod);
  const [schedules, setSchedules] = React.useState<Schedule[] | null>(initial.schedules);
  const [sizes, setSizes] = React.useState<CompanySize[]>(initial.companySizes);
  const [inclusive, setInclusive] = React.useState<boolean | null>(initial.inclusiveHints);
  const [alertFreq, setAlertFreq] = React.useState<"DAILY" | "WEEKLY" | "OFF" | null>(null);
  const [alertNote, setAlertNote] = React.useState<string | null>(null);
  // "none" is an explicit answer ("Não tenho nenhum destes"); nothing ticked = not answered (no hints, M4).
  const NONE = "none";
  const equipStart = initial.equipment == null ? [] : initial.equipment.length === 0 ? [NONE] : initial.equipment;
  const [equip, setEquip] = React.useState<string[]>(equipStart);
  const [skipNote, setSkipNote] = React.useState(false);
  // APP-546 B · section 3.
  const [workplaces, setWorkplaces] = React.useState<WorkplaceKind[]>(initial.workplaces);
  const [scope, setScope] = React.useState<string[]>(initial.remoteScope);
  const [tz, setTz] = React.useState<TzRange | null>(initial.tzRange);
  const [cities, setCities] = React.useState<WizardCity[]>(initial.cities);
  const [cityText, setCityText] = React.useState("");
  const [distance, setDistance] = React.useState<number | null>(initial.maxDistanceKm);
  const [nats, setNats] = React.useState<string[]>(initial.nationalities);
  const [workCountries, setWorkCountries] = React.useState<string[]>(initial.workCountries);
  const [euNote, setEuNote] = React.useState(false);
  const [relocate, setRelocate] = React.useState<Relocate | null>(initial.relocate);
  const [relocateCountries, setRelocateCountries] = React.useState<string[]>(initial.relocateCountries);
  const [relocateWhen, setRelocateWhen] = React.useState<RelocateWhen | null>(initial.relocateWhen);
  const [visa, setVisa] = React.useState<VisaNeed | null>(initial.visaNeed);
  const [remoteAbroad, setRemoteAbroad] = React.useState<boolean | null>(initial.remoteAbroad);
  const [showAvoid, setShowAvoid] = React.useState(initial.sectorsAvoid.length > 0);
  const [pickText, setPickText] = React.useState<Record<string, string>>({});
  /** After "Escolher tipo de trabalho" on the result, saving the roles step goes straight back to the result. */
  const returnTo = React.useRef<StepId | null>(null);
  const [prefErrors, setPrefErrors] = React.useState<PrefsErrors>({});
  const [result, setResult] = React.useState<WizardResult | null | undefined>(undefined);
  const [resultFailed, setResultFailed] = React.useState(false);
  const [resultTry, setResultTry] = React.useState(0);
  const showResultSkel = useDelayedFlag(result === undefined && step === "result");
  const [exitOpen, setExitOpen] = React.useState(false);
  const [trialOpen, setTrialOpen] = React.useState(false);
  // End of the wizard, free plan: the Pro pitch opens once over the jobs (blurred); closing shows them locked.
  const [proOpen, setProOpen] = React.useState(false);
  // Funnel audit 2026-12-11: the Pro card never opens by itself over the result; it opens from a locked row or the button below it.
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const langListRef = React.useRef<HTMLFieldSetElement>(null);
  const langFocus = React.useRef<number | null>(null);
  const [langError, setLangError] = React.useState(-1);
  const moved = React.useRef(false);
  const pushed = React.useRef(0);
  const stepRef = React.useRef<StepId>(step);
  const graphOf = (x: { goals: string[]; workTypes: WorkType[]; workplaces: WorkplaceKind[]; cities: WizardCity[]; country: string; nationalities: string[]; workCountries: string[]; remoteScope: string[] }): WizardAnswers => ({ ...x, country: x.country || null });
  const graphRef = React.useRef<WizardAnswers>(graphOf({ goals: initial.goals, workTypes: initial.workTypes, workplaces: initial.workplaces, cities: initial.cities, country: initial.country, nationalities: initial.nationalities, workCountries: initial.workCountries, remoteScope: initial.remoteScope }));
  React.useEffect(() => {
    stepRef.current = step;
  }, [step]);
  const graph = graphOf({ goals, workTypes: types, workplaces, cities, country, nationalities: nats, workCountries, remoteScope: scope });
  React.useEffect(() => {
    graphRef.current = graphOf({ goals, workTypes: types, workplaces, cities, country, nationalities: nats, workCountries, remoteScope: scope });
  }, [goals, types, workplaces, cities, country, nats, workCountries, scope]);

  const whereNow = whereSig({ workplaces, remoteScope: scope, tzRange: tz, cities, maxDistanceKm: distance, nationalities: nats, workCountries, relocate, relocateCountries, relocateWhen, visaNeed: visa, remoteAbroad });
  const condNow = JSON.stringify([seniority, profession.trim(), professionEsco, JSON.stringify(areas), [...skills].sort(), education, situation, searching, paySig(pay), notice, schedules ? [...schedules].sort() : null, [...sizes].sort(), inclusive]);
  const current: SnapIn = { goals, goalMain, types, typeMain, titles, seek, avoid, roles: roleSel, field, langs, country, hours, start, cond: condNow, exp, equip, where: whereNow };
  const [baseline, setBaseline] = React.useState<Answers>(() =>
    snap({ goals: initial.goals, goalMain: initial.goalMain, types: initial.workTypes, typeMain: initial.workTypeMain, titles: initial.targetTitles, seek: initial.sectorsSeek, avoid: initial.sectorsAvoid, roles: initial.targetRoles, field: initial.targetField, langs: initial.languages, country: initial.country, hours: initial.hoursPerWeek == null ? "" : String(initial.hoursPerWeek), start: initial.startWhen, cond: JSON.stringify([initial.seniority, (initial.profession ?? "").trim(), initial.professionEsco, JSON.stringify(initial.secondaryAreas), [...initial.skills].sort(), initial.educationLevel, initial.situation, initial.searchingFor, paySig(payRows(initial.minPay, initial.country, initial.minHourlyUsd, locale)), initial.noticePeriod, initial.schedules ? [...initial.schedules].sort() : null, [...initial.companySizes].sort(), initial.inclusiveHints]), exp: initial.experience, equip: equipStart, where: whereSig(initial) }),
  );
  const now = snap(current);
  const answered = !!file || (step === "cv" && !!draft) || (Object.keys(now) as (keyof Answers)[]).some((k) => now[k] !== baseline[k]);

  // The URL always names the step (?step=); Back/Forward of the browser move between steps.
  React.useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("step") !== startStep) {
      url.searchParams.set("step", startStep);
      window.history.replaceState(null, "", url);
    }
    const onPop = () => {
      const n = initialStep(window.location.search, reached.current, graphRef.current);
      const backwards = ordinal(n) < ordinal(stepRef.current);
      if (backwards) pushed.current = Math.max(0, pushed.current - 1);
      else pushed.current += 1;
      setDir(backwards ? -1 : 1);
      moved.current = true;
      setError(null);
      setStepState(n);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [startStep]);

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
    if (step !== "result" || result !== undefined) return;
    let alive = true;
    void wizardResult(locale)
      .then((r) => {
        if (!alive) return;
        setResultFailed(false);
        setResult(r);
        // Seeing the result counts as reached, even if the tab is closed here.
        void setWizardProgress("result").catch(() => undefined);
      })
      .catch(() => {
        if (alive) setResultFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [step, result, locale, resultTry]);

  const show = (n: StepId, how: "push" | "replace", d: 1 | -1) => {
    setDir(d);
    moved.current = true;
    setError(null);
    setStepState(n);
    const url = new URL(window.location.href);
    url.searchParams.set("step", n);
    if (how === "push") {
      window.history.pushState(null, "", url);
      pushed.current += 1;
    } else window.history.replaceState(null, "", url);
  };

  const back = () => {
    if (pending) return;
    const n = prevStep(step, graph);
    if (!n) return;
    if (pushed.current > 0) {
      window.history.back();
      return;
    }
    show(n, "replace", -1);
  };

  /**
   * The current step is done: save progress (the server checks the graph) and show the next visible step. `answers`
   * are the graph answers right after saving (a new goals/types answer can show or hide the following steps).
   */
  const go = (answers = graph) => {
    const n = returnTo.current ?? nextStep(step, answers);
    returnTo.current = null;
    const save = ordinal(step) > ordinal(reached.current);
    if (save) reached.current = step;
    setBaseline(snap(current));
    setFile(null);
    if (!n) return void finish();
    if (n === "result") setResult(undefined); // answers may have changed: count again
    show(n, "push", 1);
    // After the URL changed: a server action that resolves later must not bring back the previous step's URL.
    if (save) void setWizardProgress(step);
  };

  /** Back to an earlier step without losing progress (result without a kind of work → roles, QA I1 of APP-544). */
  const jumpTo = (n: StepId) => {
    setResult(undefined);
    returnTo.current = "result";
    show(n, "push", -1);
  };

  const finish = async () => {
    setPending(true);
    let r = await setWizardProgress(DONE);
    if (!r.ok) {
      // A missed fire-and-forget save can leave the stored step too far behind: catch it up, then close again.
      await setWizardProgress("result").catch(() => undefined);
      r = await setWizardProgress(DONE).catch(() => ({ ok: false }));
    }
    router.push(homeHref);
  };

  const saveAnswers = async (payload: Record<string, unknown>, answers = graph) => {
    setPending(true);
    const r = await saveWizardAnswers(payload);
    setPending(false);
    if (!r.ok) return setError(w.error);
    go(answers);
  };

  const readCv = async () => {
    if (!file) return go();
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
      case "cv": {
        if (!draft) return readCv();
        setPending(true);
        const r = await applyProfileDraft(draft, { quiet: true });
        setPending(false);
        if (!r.ok) return setError(pc.errors[r.error]);
        // What the CV brought shows on the later steps as "Do teu CV", to confirm: languages and the job titles.
        if (draft.languages.length) {
          setLangs(draft.languages.filter((l, i, a) => a.findIndex((x) => x.code === l.code) === i));
          setCvLangs(true);
        }
        setCvTitles([...new Set(draft.experiences.map((e) => e.title.trim()).filter(Boolean))].slice(0, 8));
        setCvSkills([...new Set(draft.skills.map((x) => x.trim()).filter(Boolean))].slice(0, 12));
        // Skills the CV brought are saved by applyProfileDraft; show them as chips to confirm.
        if (draft.skills.length) setSkills((cur) => [...new Map([...cur, ...draft.skills].map((x) => [x.trim().toLocaleLowerCase(), x.trim()])).values()].filter(Boolean).slice(0, MAX_WIZARD_SKILLS));
        setDraft(null);
        return go();
      }
      case "goals":
        // The principal is asked on the same screen when more than one is picked (never a value outside the list).
        return saveAnswers({ goals, goalMain: goals.length > 1 && goalMain && goals.includes(goalMain) ? goalMain : null }, { ...graph, goals });
      case "workTypes":
        return saveAnswers({ workTypes: types, workTypeMain: types.length > 1 && typeMain && types.includes(typeMain) ? typeMain : null }, { ...graph, workTypes: types });
      case "roles": {
        setPending(true);
        const r = await saveProfileSection("preferences", { targetRoles: roleSel, targetField: field }, { quiet: true });
        const a = r.ok ? await saveWizardAnswers({ targetTitles: titles }) : null;
        setPending(false);
        if (!r.ok) return setError(pc.errors[r.error]);
        if (!a?.ok) return setError(w.error);
        return go();
      }
      case "sectors":
        return saveAnswers({ sectorsSeek: seek, sectorsAvoid: avoid });
      case "languages": {
        const dup = duplicateLanguageIndex(langs);
        setLangError(dup);
        if (dup >= 0) {
          requestAnimationFrame(() => langListRef.current?.querySelectorAll<HTMLElement>(".v2-flow-lang")[dup]?.querySelector<HTMLElement>("button, select")?.focus());
          return;
        }
        setPending(true);
        const r = await saveProfileSection("eligibility", { languages: langs, country: country || null }, { quiet: true });
        setPending(false);
        if (!r.ok) return setError(pc.errors[r.error]);
        return go();
      }
      case "workplace":
        return saveAnswers({ workplaces }, { ...graph, workplaces });
      case "remote":
        return saveAnswers({ remoteScope: scope, tzRange: tz }, { ...graph, remoteScope: scope });
      case "cities":
        return saveAnswers({ cities: cities.map((x) => ({ city: x.city, country: x.country })), maxDistanceKm: distance }, { ...graph, cities });
      case "workAuth": {
        const after = { ...graph, nationalities: nats, workCountries };
        const abroadHere = remoteAbroadOn(after) === "workAuth";
        return saveAnswers({ nationalities: nats, workCountries, ...(abroadHere && remoteAbroad !== null ? { remoteAbroad } : {}) }, after);
      }
      case "move":
        return saveAnswers({
          relocate,
          relocateCountries: relocate === "countries" ? relocateCountries : [],
          relocateWhen: relocate && relocate !== "no" ? relocateWhen : null,
          visaNeed: visa,
          ...(remoteAbroadOn(graph) === "move" && remoteAbroad !== null ? { remoteAbroad } : {}),
        });
      case "seniority":
        return saveAnswers({ seniority, experience: exp, educationLevel: education, profession: profession.trim() || null, professionEsco: profession.trim() ? professionEsco : null });
      case "skills":
        return saveAnswers({ secondaryAreas: areas, skills, skillsRemoved: removedSkills });
      case "situation":
        // Notice period only for people who are working (it is their current job's).
        return saveAnswers({ situation, searchingFor: searching, startWhen: start, noticePeriod: situation === "employed" ? notice : null });
      case "pay": {
        const errs: Partial<Record<WorkType, string>> = {};
        const minPay: Record<string, unknown> = {};
        for (const k of payKinds) {
          const r = pay[k];
          if (r.undisclosed) {
            minPay[k] = "undisclosed";
            continue;
          }
          if (!r.amount.trim()) continue;
          const n = parseAmount(r.amount) ?? NaN;
          if (!(n > 0 && n <= PAY_MAX)) errs[k] = w.pay.invalid;
          else minPay[k] = { amount: n, period: r.period, currency: r.currency };
        }
        setPayErrors(errs);
        if (Object.keys(errs).length) {
          requestAnimationFrame(() => document.querySelector<HTMLElement>(".v2-flow-main [aria-invalid='true']")?.focus());
          return;
        }
        return saveAnswers({ minPay });
      }
      case "availability": {
        const parsed = parsePrefsNumbers("", hours);
        setPrefErrors(parsed.errors);
        if (parsed.errors.hoursPerWeek) {
          requestAnimationFrame(() => document.querySelector<HTMLElement>(".v2-flow-main [aria-invalid='true']")?.focus());
          return;
        }
        setPending(true);
        const r = await saveProfileSection("preferences", { hoursPerWeek: parsed.hoursPerWeek }, { quiet: true });
        const a = r.ok ? await saveWizardAnswers({ ...(schedules ? { schedules } : {}) }) : r;
        setPending(false);
        if (!a.ok) return setError(w.error);
        return go();
      }
      case "company":
        return saveAnswers({ companySizes: sizes });
      case "access":
        if (inclusive === null) return go();
        return saveAnswers({ inclusiveHints: inclusive });
      case "equipment":
        // Nothing ticked = not answered: keep it unanswered (null), so the job panel never claims a gap.
        if (equip.length === 0) return go();
        return saveAnswers({ equipment: equip.includes(NONE) ? [] : equip });
      default:
        return finish();
    }
  };

  /** Currencies: the main ones first, then every ISO 4217 code by search ("MXN — Peso mexicano"). */
  const currencyOptions = React.useMemo(() => {
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames([locale], { type: "currency" });
    } catch {
      names = null;
    }
    return ALL_CURRENCIES.map((cur) => ({ value: cur, label: names ? `${cur} — ${names.of(cur) ?? cur}` : cur }));
  }, [locale]);
  /** Pay step (APP-546 C): one minimum per kind of work asked for; with none picked, the hourly one (what SOJI lists). */
  const payKinds: WorkType[] = types.length ? WORK_TYPES.filter((k) => types.includes(k)) : ["hourly"];
  const setPayRow = (k: WorkType, patch: Partial<PayRow>) => {
    setPay((m) => ({ ...m, [k]: { ...m[k], ...patch } }));
    setPayErrors((e) => ({ ...e, [k]: undefined }));
  };
  /** Skills step: chips + a search with suggestions from the CV and the roles. */
  const skillFull = skills.length >= MAX_WIZARD_SKILLS;
  /** Saved skills not shown as chips (beyond the 10) stay in the Profile untouched. */
  const skillsHidden = Math.max(0, initial.skills.length - MAX_WIZARD_SKILLS);
  const addSkill = (raw: string) => {
    const t = raw.trim().slice(0, SKILL_MAX_LEN);
    if (!t || skillFull) return;
    if (!skills.some((x) => x.toLocaleLowerCase() === t.toLocaleLowerCase())) setSkills([...skills, t]);
    setRemovedSkills((r) => r.filter((x) => x.toLocaleLowerCase() !== t.toLocaleLowerCase()));
    setSkillText("");
  };
  // APP-550 · ESCO search while typing (server search, the Combobox does not filter again) and suggestions from the
  // profession and the secondary areas (ESCO relations), then the CV and the roles.
  const skillSearch = useEscoSearch("skill", skillText, locale);
  const professionSearch = useEscoSearch("occupation", profession, locale);
  // APP-551 round 4: a profession left as free text says how it is searched (and nudges to pick a suggestion).
  const typedHint = useTypedHint(profession, !professionEsco);
  const typedNote = !typedHint ? null : typedHint.en ? w.profession.typedEn.replace("{x}", typedHint.en) : typedHint.concept ? null : w.profession.typedNone;
  const areaSearch = useEscoSearch("area", areaText, locale);
  const occIds = occupationIds(professionEsco, areas).join(",");
  React.useEffect(() => {
    if (step !== "skills") return;
    let live = true;
    const t = setTimeout(() => {
      escoSkillSuggestions({ professionEsco, profession, areas, chosen: skills }, locale)
        .then((r) => live && setEscoSuggest(r))
        .catch(() => live && setEscoSuggest([]));
    }, 150);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run when the occupations or the chosen skills change
  }, [step, occIds, profession, skills.length, locale]);
  const skillOptions = skillText.trim().length >= 2 ? skillSearch.items.map((x) => x.label) : [];
  const suggested = (() => {
    const have = new Set(skills.map((x) => x.toLocaleLowerCase()));
    const out: string[] = [];
    // V9 QA I3: with a profession or areas, the role-type suggestions only for roles those imply (no RLHF list for a
    // designer just because an old role was saved); without them, the chosen roles as before.
    const described = profession.trim() || areas.length;
    const implied = described ? areaRoleSlugs([profession, ...areas.map((a) => a.label)]) : null;
    const suggestRoles = implied ? roleSel.filter((r) => implied.includes(r)) : roleSel;
    for (const x of [...escoSuggest.map((e) => e.label), ...skillSuggestions(suggestRoles, skills, [...initial.skills, ...cvSkills])]) {
      const k = x.toLocaleLowerCase();
      if (have.has(k)) continue;
      have.add(k);
      out.push(x);
      if (out.length >= 10) break;
    }
    return out;
  })();
  const areaFull = areas.length >= MAX_AREAS;
  const addArea = (raw: string, picked?: EscoItem) => {
    const label = (picked?.label ?? raw).replace(/\s+/g, " ").trim().slice(0, 120);
    if (!label || areaFull) return;
    if (areas.some((a) => a.label.toLocaleLowerCase() === label.toLocaleLowerCase())) {
      setAreaText("");
      return;
    }
    const kind: SecondaryArea["kind"] = picked ? (picked.kind === "occupation" ? "o" : "s") : "free";
    setAreas([...areas, { label, level: "mid", kind, ...(picked ? { esco: picked.id, en: picked.en } : {}) }]);
    setAreaText("");
  };
  const setAreaLevel = (label: string, level: AreaLevel) => setAreas(areas.map((a) => (a.label === label ? { ...a, level } : a)));
  const attribution = ESCO_ATTRIBUTION[escoLocale(locale)];

  /** Roles step: the chips are the matched role types (slugs) and free-text titles, 5 in all. */
  const roleCount = roleSel.length + titles.length;
  const roleFull = roleCount >= MAX_TITLES;
  const roleLabel = (slug: string) => roles.find((r) => r.slug === slug)?.label ?? slug;
  const addTitle = (raw: string) => {
    const t = raw.trim().slice(0, TITLE_MAX_LEN);
    if (!t || roleFull) return;
    const asRole = roles.find((r) => r.label.toLocaleLowerCase() === t.toLocaleLowerCase());
    if (asRole) {
      if (!roleSel.includes(asRole.slug)) setRoleSel([...roleSel, asRole.slug]);
    } else if (!titles.some((x) => x.toLocaleLowerCase() === t.toLocaleLowerCase())) setTitles([...titles, t]);
    setTitleText("");
    setSkipNote(false);
  };
  const toggleSector = (list: "seek" | "avoid", next: string[]) => {
    const v = next as Sector[];
    // A sector is either liked or avoided: picking it in one list takes it out of the other.
    if (list === "seek") {
      setSeek(v);
      setAvoid((a) => a.filter((x) => !v.includes(x)));
    } else {
      setAvoid(v);
      setSeek((x) => x.filter((y) => !v.includes(y)));
    }
  };

  /** Nationalities: an EU citizen may work in the whole EU, offered right away on the same screen (removable, never silent). */
  const setNationalities = (next: string[]) => {
    setNats(next);
    if (hasEuNationality(next) && !hasEuNationality(nats) && !workCountries.some((x) => ["EU", "EEA", "SCHENGEN"].includes(x))) {
      setWorkCountries([...workCountries, "EU"]);
      setEuNote(true);
    }
  };
  /** Country chips with a search to add more (nationalities, countries to work in, relocation, remote scope). */
  /** Region tokens and "worldwide" share the list with ISO-2 codes ("EU" is also two letters): tell them apart by name. */
  const isToken = (x: string) => x === "worldwide" || (REGION_TOKENS as readonly string[]).includes(x);
  const countryPicker = (key: string, label: string, list: string[], set: (v: string[]) => void, max = MAX_COUNTRIES) => {
    const full = list.filter((x) => !isToken(x)).length >= max;
    return (
      <div className="flex flex-col gap-2">
        <div className="v2-flow-chips" aria-live="polite">
          {list
            .filter((x) => !isToken(x))
            .map((code) => (
              <Chip key={`${key}:${code}`} className="v2-flow-chip">
                {countryName(code) || code}
                <button type="button" className="v2-flow-chip-x" aria-label={w.where.remove.replace("{x}", countryName(code) || code)} onClick={() => set(list.filter((x) => x !== code))}>
                  <X aria-hidden="true" />
                </button>
              </Chip>
            ))}
        </div>
        <Field label={label}>
          <Combobox
            value={pickText[key] ?? ""}
            disabled={full}
            placeholder={w.where.countryPlaceholder}
            onValueChange={(t) => setPickText((m) => ({ ...m, [key]: t }))}
            onSelect={(o) => {
              if (!list.includes(o.value)) set([...list, o.value]);
              setPickText((m) => ({ ...m, [key]: "" }));
            }}
            options={countries.filter((x) => !list.includes(x.code)).map((x) => ({ value: x.code, label: x.name }))}
            filter
            max={8}
            emptyText={pc.elig.countryNone}
          />
        </Field>
      </div>
    );
  };
  /** Region tokens (EU, EEA, Schengen) as checkboxes, kept in the same list as the countries. */
  const regionChoices = (labelledBy: string, label: string, labels: Record<"EU" | "EEA" | "SCHENGEN", string>, list: string[], set: (v: string[]) => void, extra?: { value: string; label: string }) => (
    <ChoiceList
      type="multi"
      labelledBy={labelledBy}
      label={label}
      options={[...(extra ? [extra] : []), ...REGION_TOKENS.map((t) => ({ value: t, label: labels[t] }))]}
      value={list.filter(isToken)}
      onChange={(picked) => {
        const codes = list.filter((x) => !isToken(x));
        // "Anywhere" excludes the regions and the countries (and vice versa).
        const added = picked.find((x) => !list.includes(x));
        if (extra && added === extra.value) return set([extra.value]);
        set([...picked.filter((x) => !extra || x !== extra.value), ...codes]);
      }}
    />
  );
  const addCity = (o?: { city: string; country: string }) => {
    if (cities.length >= MAX_CITIES) return;
    const city = (o?.city ?? cityText).trim().slice(0, 80);
    if (!city) return;
    // A suggested city brings its country; a typed one is matched by name (no country picker on this step).
    const ctry = o?.country ?? null;
    if (cities.some((x) => x.city.toLocaleLowerCase() === city.toLocaleLowerCase() && x.country === ctry)) return setCityText("");
    setCities([...cities, { city, country: ctry }]);
    setCityText("");
  };

  const fileStep = step === "cv" && !draft;
  const noWork = step === "result" && result === null;
  const primaryLabel = fileStep ? (pending ? c.s1.reading : c.s1.choose) : step === "cv" ? c.s2.save : noWork ? w.result.pickWork : step === "result" ? w.finish : w.continue;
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
      {prevStep(step, graph) ? (
        <Button variant="ghost" onClick={back} disabled={pending}>
          {c.back}
        </Button>
      ) : null}
      <span className="v2-flow-bar-gap" />
      {step !== "result" ? (
        <Button
          variant="ghost"
          onClick={() => {
            if (step === "roles" && roleSel.length === 0 && !skipNote) {
              // QA I1 (APP-544): say what skipping costs (once), without blocking.
              setSkipNote(true);
              return;
            }
            if (step === "cv") setDraft(null);
            go();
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
      <Button onClick={() => (noWork ? jumpTo("roles") : void next())} loading={pending} disabledReason={primaryReason}>
        {primaryLabel}
      </Button>
    </>
  );

  const sp = sectionProgress(step, graph);
  const timeLeft = step === "result" ? "" : sp.remainingMinutes <= 0 ? w.minutes.lessThanOne : sp.remainingMinutes === 1 ? w.minutes.one : w.minutes.many.replace("{n}", String(sp.remainingMinutes));
  const stepLine = w.stepLine
    .replace("{section}", w.sections[sectionOf(step)])
    .replace("{n}", String(sp.stepInSection))
    .replace("{total}", String(sp.stepsInSection))
    .replace(" · {time}", timeLeft ? ` · ${timeLeft}` : "");
  const countLine =
    result == null ? null : result.count === 0 ? w.result.countNone : result.count === 1 ? w.result.countOne : w.result.countMany.replace("{n}", new Intl.NumberFormat(locale).format(result.count));

  return (
    <FlowShell
      end={
        <Button variant="ghost" onClick={() => (answered ? setExitOpen(true) : router.push(homeHref))}>
          {v.exit}
        </Button>
      }
      progress={{ step: sp.section, total: sp.sections, label: v.progress, valueText: w.sectionOf.replace("{n}", String(sp.section)).replace("{total}", String(sp.sections)).replace("{name}", w.sections[sectionOf(step)]) }}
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
          if (noWork) jumpTo("roles");
          else void next();
        }}
        aria-labelledby={headingId}
      >
        <p className="v2-meta v2-flow-stepof">{stepLine}</p>

        {step === "cv" && !draft && (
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
            <Button variant="secondary" className="v2-flow-alt" onClick={() => go()} disabled={pending}>
              {c.s1.noCv}
            </Button>
          </>
        )}

        {step === "cv" && draft && (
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

        {step === "goals" && (
          <>
            {q(w.goals.title, w.goals.body)}
            <ChoiceList type="multi" label={w.goals.label} options={GOALS.map((g) => ({ value: g, label: w.goal.options[g] }))} value={goals} onChange={(x) => setGoals(x as Goal[])} />
            {goals.length > 1 ? (
              <>
                <p id="wiz-goal-main" className="v2-label">
                  {w.goalMain.title}
                </p>
                <p className="v2-meta">{w.goalMain.body}</p>
                <ChoiceList type="single" density="compact" labelledBy="wiz-goal-main" label={w.goalMain.label} options={goals.map((g) => ({ value: g, label: w.goal.options[g] }))} value={goalMain && goals.includes(goalMain) ? goalMain : ""} onChange={(x) => setGoalMain(x as Goal)} />
              </>
            ) : null}
          </>
        )}

        {step === "workTypes" && (
          <>
            {q(w.workTypes.title, w.workTypes.body)}
            <ChoiceList
              type="multi"
              label={w.workTypes.label}
              options={WORK_TYPES.map((t) => ({ value: t, label: w.workTypes.options[t], description: w.workTypes.meta[t] }))}
              value={types}
              onChange={(x) => setTypes(x as WorkType[])}
            />
            {types.length > 1 ? (
              <>
                <p id="wiz-type-main" className="v2-label">
                  {w.workTypeMain.title}
                </p>
                <p className="v2-meta">{w.workTypeMain.body}</p>
                <ChoiceList type="single" density="compact" labelledBy="wiz-type-main" label={w.workTypeMain.label} options={types.map((t) => ({ value: t, label: w.workTypes.options[t] }))} value={typeMain && types.includes(typeMain) ? typeMain : ""} onChange={(x) => setTypeMain(x as WorkType)} />
              </>
            ) : null}
          </>
        )}

        {step === "roles" && (
          <>
            {q(w.roles.title, w.roles.body)}
            <div className="v2-flow-chips" aria-live="polite">
              {roleCount === 0 ? <p className="v2-meta">{w.roles.none}</p> : null}
              {roleSel.map((slug) => (
                <Chip key={`r:${slug}`} tone="brand" className="v2-flow-chip">
                  {roleLabel(slug)}
                  <button type="button" className="v2-flow-chip-x" aria-label={w.roles.remove.replace("{x}", roleLabel(slug))} onClick={() => setRoleSel(roleSel.filter((x) => x !== slug))}>
                    <X aria-hidden="true" />
                  </button>
                </Chip>
              ))}
              {titles.map((t) => (
                <Chip key={`t:${t}`} className="v2-flow-chip">
                  {t}
                  <button type="button" className="v2-flow-chip-x" aria-label={w.roles.remove.replace("{x}", t)} onClick={() => setTitles(titles.filter((x) => x !== t))}>
                    <X aria-hidden="true" />
                  </button>
                </Chip>
              ))}
            </div>
            <div className="v2-flow-add-row">
              <Field label={w.roles.label}>
                <Combobox
                  value={titleText}
                  disabled={roleFull}
                  onValueChange={setTitleText}
                  onSelect={(o) => {
                    if (o.value.startsWith("t:")) addTitle(o.value.slice(2));
                    else if (!roleFull && !roleSel.includes(o.value)) {
                      setRoleSel([...roleSel, o.value]);
                      setTitleText("");
                      setSkipNote(false);
                    }
                  }}
                  options={[
                    ...cvTitles.filter((t) => !titles.includes(t)).map((t) => ({ value: `t:${t}`, label: t, group: w.fromCv })),
                    ...roles.filter((r) => !roleSel.includes(r.slug)).map((r) => ({ value: r.slug, label: r.label, group: w.roles.engine })),
                  ]}
                  filter
                  max={10}
                />
              </Field>
              <Button
                variant="secondary"
                onClick={() => (titleText.trim() ? addTitle(titleText) : document.querySelector<HTMLInputElement>(".v2-flow-add-row input")?.focus())}
                disabledReason={roleFull ? w.roles.max : undefined}
              >
                <Plus aria-hidden="true" /> {w.roles.add}
              </Button>
            </div>
            {!roleFull ? <p className="v2-caption v2-flow-note">{w.roles.hint}</p> : null}
            {cvTitles.length > 0 ? <p className="v2-caption v2-flow-note">{w.fromCv}: {cvTitles.join(", ")}</p> : null}
            {skipNote && roleSel.length === 0 ? (
              <p className="v2-caption v2-flow-warn" role="status">
                {w.work.skipNote}
              </p>
            ) : null}
            <Field label={w.roles.fieldLabel}>
              <Select options={[{ value: "__none", label: v.fieldNone }, ...fields.map((f) => ({ value: f.slug, label: f.label }))]} value={field ?? "__none"} onValueChange={(x) => setField(x === "__none" ? null : x)} />
            </Field>
          </>
        )}

        {step === "sectors" && (
          <>
            {q(w.sectors.title, w.sectors.body)}
            <p id="wiz-seek" className="v2-label">
              {w.sectors.seek}
            </p>
            <ChoiceList type="multi" density="compact" labelledBy="wiz-seek" label={w.sectors.seek} options={SECTORS.map((x) => ({ value: x, label: w.sectors.options[x] }))} value={seek} onChange={(x) => toggleSector("seek", x)} />
            <Button variant="link" className="self-start" aria-expanded={showAvoid} aria-controls="wiz-avoid-list" onClick={() => setShowAvoid((v) => !v)}>
              {showAvoid ? w.sectors.avoidHide : w.sectors.avoidToggle}
            </Button>
            {showAvoid ? (
              <div id="wiz-avoid-list" className="flex flex-col gap-2">
                <p id="wiz-avoid" className="v2-label">
                  {w.sectors.avoid}
                </p>
                <ChoiceList type="multi" density="compact" labelledBy="wiz-avoid" label={w.sectors.avoid} options={SECTORS.map((x) => ({ value: x, label: w.sectors.options[x] }))} value={avoid} onChange={(x) => toggleSector("avoid", x)} />
              </div>
            ) : null}
          </>
        )}

        {step === "languages" && (
          <>
            {q(w.merged.langsTitle, w.merged.langsBody)}
            {cvLangs ? <p className="v2-caption v2-flow-note">{w.fromCv}</p> : null}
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

        {step === "workplace" && (
          <>
            {q(w.where.workplace.title, w.where.workplace.body)}
            <ChoiceList
              type="multi"
              label={w.where.workplace.label}
              options={WORKPLACES.map((x) => ({ value: x, label: w.where.workplace.options[x], description: w.where.workplace.meta[x] }))}
              value={workplaces}
              onChange={(x) => setWorkplaces(x as WorkplaceKind[])}
            />
          </>
        )}

        {step === "remote" && (
          <>
            {q(w.where.remote.title, w.where.remote.body)}
            <p id="wiz-scope" className="v2-label">
              {w.where.remote.scopeLabel}
            </p>
            {regionChoices("wiz-scope", w.where.remote.scopeLabel, w.where.remote.regions, scope, setScope, { value: "worldwide", label: w.where.remote.worldwide })}
            {!scope.includes("worldwide") ? countryPicker("scope", w.where.remote.countriesLabel, scope, setScope) : null}
            <p id="wiz-tz" className="v2-label">
              {w.where.remote.tzLabel}
            </p>
            <ChoiceList type="single" labelledBy="wiz-tz" label={w.where.remote.tzLabel} options={TZ_RANGES.map((x) => ({ value: x, label: w.where.remote.tz[x] }))} value={tz ?? ""} onChange={(x) => setTz(x as TzRange)} />
          </>
        )}

        {step === "cities" && (
          <>
            {q(w.where.cities.title, w.where.cities.body)}
            <div className="v2-flow-chips" aria-live="polite">
              {cities.length === 0 ? <p className="v2-meta">{w.where.cities.none}</p> : null}
              {cities.map((x) => {
                const name = x.country ? `${x.city}, ${countryName(x.country) || x.country}` : x.city;
                return (
                  <Chip key={`${x.city}|${x.country}`} className="v2-flow-chip">
                    {name}
                    <button type="button" className="v2-flow-chip-x" aria-label={w.where.remove.replace("{x}", name)} onClick={() => setCities(cities.filter((y) => y !== x))}>
                      <X aria-hidden="true" />
                    </button>
                  </Chip>
                );
              })}
            </div>
            <div className="flex flex-col gap-3">
              <Field label={w.where.cities.cityLabel}>
                <Combobox
                  value={cityText}
                  disabled={cities.length >= MAX_CITIES}
                  onValueChange={setCityText}
                  onSelect={(o) => {
                    const hit = cityOptions.find((x) => `${x.city}|${x.country}` === o.value);
                    if (hit) addCity(hit);
                  }}
                  options={cityOptions.map((x) => ({ value: `${x.city}|${x.country}`, label: x.label }))}
                  filter
                  max={8}
                />
              </Field>
              <Button variant="secondary" className="self-start" onClick={() => addCity()} disabledReason={cities.length >= MAX_CITIES ? w.where.cities.max : undefined}>
                <Plus aria-hidden="true" /> {w.where.cities.add}
              </Button>
            </div>
            {cities.length < MAX_CITIES ? <p className="v2-caption v2-flow-note">{w.where.cities.byName}</p> : null}
            <p id="wiz-dist" className="v2-label">
              {w.where.cities.distanceLabel}
            </p>
            <ChoiceList
              type="single"
              labelledBy="wiz-dist"
              label={w.where.cities.distanceLabel}
              options={DISTANCES.map((d) => ({ value: String(d), label: w.where.cities.distance[String(d) as "0"] }))}
              value={distance == null ? "" : String(distance)}
              onChange={(x) => setDistance(Number(x))}
            />
          </>
        )}

        {step === "workAuth" && (
          <>
            {q(w.merged.workAuthTitle, w.merged.workAuthBody)}
            {nats.length === 0 ? <p className="v2-meta">{w.where.nationality.none}</p> : null}
            {countryPicker("nat", w.where.nationality.label, nats, setNationalities, 5)}
            {euNote ? (
              <p className="v2-caption v2-flow-note" role="status">
                {w.where.workAuth.euNote}
              </p>
            ) : null}
            <p id="wiz-auth" className="v2-label">
              {w.where.workAuth.label}
            </p>
            {regionChoices("wiz-auth", w.where.workAuth.label, w.where.workAuth.regions, workCountries, setWorkCountries)}
            {countryPicker("auth", w.where.workAuth.label, workCountries, setWorkCountries)}
            {remoteAbroadOn(graph) === "workAuth" ? (
              <>
                <p id="wiz-abroad" className="v2-label">
                  {w.where.remoteAbroad.title}
                </p>
                <p className="v2-meta">{w.where.remoteAbroad.body}</p>
                <ChoiceList
              type="single"
              labelledBy="wiz-abroad"
              label={w.where.remoteAbroad.label}
              options={[
                { value: "yes", label: w.where.remoteAbroad.yes, description: w.where.remoteAbroad.yesMeta },
                { value: "no", label: w.where.remoteAbroad.no, description: w.where.remoteAbroad.noMeta },
              ]}
              value={remoteAbroad === null ? "" : remoteAbroad ? "yes" : "no"}
              onChange={(x) => setRemoteAbroad(x === "yes")}
            />
              </>
            ) : null}
          </>
        )}

        {step === "move" && (
          <>
            {moveWhy(graph) === "remote" ? q(w.merged.moveRemoteTitle, w.merged.moveRemoteBody) : q(w.where.move.title, w.where.move.body)}
            <p id="wiz-reloc" className="v2-label">
              {w.where.move.relocateLabel}
            </p>
            <ChoiceList type="single" labelledBy="wiz-reloc" label={w.where.move.relocateLabel} options={RELOCATE.map((x) => ({ value: x, label: w.where.move.relocate[x] }))} value={relocate ?? ""} onChange={(x) => setRelocate(x as Relocate)} />
            {relocate === "countries" ? countryPicker("reloc", w.where.move.countriesLabel, relocateCountries, setRelocateCountries) : null}
            {relocate && relocate !== "no" ? (
              <>
                <p id="wiz-when" className="v2-label">
                  {w.where.move.whenLabel}
                </p>
                <ChoiceList type="single" labelledBy="wiz-when" label={w.where.move.whenLabel} options={RELOCATE_WHEN.map((x) => ({ value: x, label: w.where.move.when[x] }))} value={relocateWhen ?? ""} onChange={(x) => setRelocateWhen(x as RelocateWhen)} />
              </>
            ) : null}
            <p id="wiz-visa" className="v2-label">
              {w.where.move.visaLabel}
            </p>
            <ChoiceList type="single" labelledBy="wiz-visa" label={w.where.move.visaLabel} options={VISA_NEED.map((x) => ({ value: x, label: w.where.move.visa[x], description: w.where.move.visaMeta[x] }))} value={visa ?? ""} onChange={(x) => setVisa(x as VisaNeed)} />
            {remoteAbroadOn(graph) === "move" ? (
              <>
                <p id="wiz-abroad" className="v2-label">
                  {w.where.remoteAbroad.title}
                </p>
                <p className="v2-meta">{w.where.remoteAbroad.body}</p>
                <ChoiceList
              type="single"
              labelledBy="wiz-abroad"
              label={w.where.remoteAbroad.label}
              options={[
                { value: "yes", label: w.where.remoteAbroad.yes, description: w.where.remoteAbroad.yesMeta },
                { value: "no", label: w.where.remoteAbroad.no, description: w.where.remoteAbroad.noMeta },
              ]}
              value={remoteAbroad === null ? "" : remoteAbroad ? "yes" : "no"}
              onChange={(x) => setRemoteAbroad(x === "yes")}
            />
              </>
            ) : null}
          </>
        )}

        {step === "seniority" && (
          <>
            {q(w.merged.seniorityTitle, w.merged.seniorityBody)}
            <Field label={w.profession.label} hint={w.profession.hint}>
              <Combobox
                value={profession}
                onValueChange={(v) => {
                  setProfession(v.slice(0, PROFESSION_MAX_LEN));
                  // Typing after a pick turns it into free text (the ESCO id no longer describes it).
                  setProfessionEsco(null);
                }}
                onSelect={(o) => {
                  setProfession(o.label);
                  setProfessionEsco(o.value);
                }}
                // V9 QA M2: Enter keeps the text (or picks the option with exactly that name); it never advances the step.
                onEnter={(text) => {
                  const k = text.trim().toLocaleLowerCase();
                  const same = professionSearch.items.find((x) => x.label.toLocaleLowerCase() === k);
                  if (same) {
                    setProfession(same.label);
                    setProfessionEsco(same.id);
                  }
                }}
                options={professionSearch.items.map((x) => ({ value: x.id, label: x.label }))}
                filter={false}
                loading={professionSearch.loading}
                loadingText={w.profession.searching}
                emptyText={profession.trim().length >= 2 ? w.profession.none : undefined}
                max={8}
              />
            </Field>
            <p className="v2-caption v2-flow-note" aria-live="polite">
              {typedNote}
            </p>
            <p className="v2-caption v2-flow-note">{attribution}</p>
            <p id="wiz-level" className="v2-label">
              {w.seniority.label}
            </p>
            <ChoiceList type="single" density="compact" labelledBy="wiz-level" label={w.seniority.label} options={SENIORITY.map((x) => ({ value: x, label: w.seniority.options[x] }))} value={seniority ?? ""} onChange={(x) => setSeniority(x as Seniority)} />
            <p id="wiz-years" className="v2-label">
              {w.seniority.yearsLabel}
            </p>
            <ChoiceList type="single" density="compact" labelledBy="wiz-years" label={w.seniority.yearsLabel} options={EXPERIENCE.map((x) => ({ value: x, label: w.exp.options[x] }))} value={exp ?? ""} onChange={(x) => setExp(x as Experience)} />
            <p id="wiz-edu" className="v2-label">
              {w.education.title}
            </p>
            <ChoiceList type="single" density="compact" labelledBy="wiz-edu" label={w.education.label} options={EDUCATION.map((x) => ({ value: x, label: w.education.options[x] }))} value={education ?? ""} onChange={(x) => setEducation(x as Education)} />
          </>
        )}

        {step === "skills" && (
          <>
            <h2 id="wiz-areas" className="v2-label">{w.areas.title}</h2>
            <p className="v2-meta">{w.areas.body}</p>
            {areas.length === 0 ? (
              <p className="v2-meta">{w.areas.none}</p>
            ) : (
              <ul className="v2-flow-areas" aria-labelledby="wiz-areas">
                {areas.map((a) => (
                  <li key={`ar:${a.label}`} className="v2-flow-area">
                    <span className="v2-body v2-flow-area-label">{a.label}</span>
                    <Select
                      aria-label={w.areas.level.replace("{x}", a.label)}
                      value={a.level}
                      onValueChange={(v) => setAreaLevel(a.label, v as AreaLevel)}
                      options={AREA_LEVELS.map((x) => ({ value: x, label: w.areas.levels[x] }))}
                    />
                    <Button variant="icon" size="sm" aria-label={w.areas.remove.replace("{x}", a.label)} onClick={() => setAreas(areas.filter((y) => y.label !== a.label))}>
                      <X aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="v2-flow-add-row">
              <Field label={w.areas.label} hint={areaFull ? w.areas.max : undefined}>
                <Combobox
                  value={areaText}
                  disabled={areaFull}
                  onValueChange={setAreaText}
                  onSelect={(o) => {
                    const it = areaSearch.items.find((x) => x.id === o.value);
                    addArea(o.label, it);
                  }}
                  options={areaSearch.items.map((x) => ({ value: x.id, label: x.label }))}
                  filter={false}
                  loading={areaSearch.loading}
                  loadingText={w.profession.searching}
                  max={8}
                />
              </Field>
              <Button variant="secondary" onClick={() => addArea(areaText)} disabledReason={areaFull ? w.areas.max : undefined}>
                <Plus aria-hidden="true" /> {w.areas.add}
              </Button>
            </div>
            {q(w.skills.title, w.skills.body)}
            <div className="v2-flow-chips" aria-live="polite">
              {skills.length === 0 ? <span className="v2-meta">{w.skills.none}</span> : null}
              {skills.map((x) => (
                <Chip key={`sk:${x}`} className="v2-flow-chip">
                  {x}
                  <button type="button" className="v2-flow-chip-x" aria-label={w.skills.remove.replace("{x}", x)} onClick={() => {
                      setSkills(skills.filter((y) => y !== x));
                      setRemovedSkills((r) => [...r, x]);
                    }}>
                    <X aria-hidden="true" />
                  </button>
                </Chip>
              ))}
            </div>
            {skillsHidden > 0 ? <p className="v2-caption v2-flow-note">{w.merged.skillsMore.replace("{n}", String(skillsHidden))}</p> : null}
            <div className="v2-flow-add-row">
              <Field label={w.skills.label} hint={skillFull ? w.skills.max : undefined}>
                <Combobox
                  value={skillText}
                  disabled={skillFull}
                  onValueChange={setSkillText}
                  onSelect={(o) => addSkill(o.label)}
                  options={skillOptions.map((x) => ({ value: x, label: x }))}
                  filter={false}
                  loading={skillSearch.loading}
                  loadingText={w.profession.searching}
                  max={8}
                  emptyText={skillText.trim().length >= 2 ? w.skillsFree : w.skillsSearchHint}
                />
              </Field>
              <Button
                variant="secondary"
                onClick={() => (skillText.trim() ? addSkill(skillText) : document.querySelector<HTMLInputElement>(".v2-flow-add-row input")?.focus())}
                disabledReason={skillFull ? w.skills.max : undefined}
              >
                <Plus aria-hidden="true" /> {w.skills.add}
              </Button>
            </div>
            {!skillFull && suggested.length > 0 ? (
              <div role="group" aria-label={w.skills.suggestions} className="v2-flow-suggest">
                <span className="v2-meta">{w.skills.suggestions}</span>
                <div className="v2-flow-chips">
                  {suggested.map((x) => (
                    <Button key={`sg:${x}`} variant="secondary" size="sm" onClick={() => addSkill(x)}>
                      <Plus aria-hidden="true" /> {x}
                    </Button>
                  ))}
                </div>
              </div>
            ) : null}
            <p className="v2-caption v2-flow-note">{attribution}</p>
          </>
        )}

        {step === "situation" && (
          <>
            {q(w.merged.situationTitle, w.merged.situationBody)}
            <p id="wiz-sit" className="v2-label">
              {w.situation.label}
            </p>
            <ChoiceList type="single" labelledBy="wiz-sit" label={w.situation.label} options={SITUATIONS.map((x) => ({ value: x, label: w.situation.options[x] }))} value={situation ?? ""} onChange={(x) => setSituation(x as Situation)} />
            <p id="wiz-searching" className="v2-label">
              {w.situation.searchingLabel}
            </p>
            <ChoiceList type="single" density="compact" labelledBy="wiz-searching" label={w.situation.searchingLabel} options={SEARCHING.map((x) => ({ value: x, label: w.situation.searching[x] }))} value={searching ?? ""} onChange={(x) => setSearching(x as Searching)} />
            <p id="wiz-start" className="v2-label">
              {w.avail.startLabel}
            </p>
            <ChoiceList type="single" density="compact" labelledBy="wiz-start" label={w.avail.startLabel} options={START_WHEN.map((x) => ({ value: x, label: w.avail.start[x] }))} value={start ?? ""} onChange={(x) => setStart(x as StartWhen)} />
            {situation === "employed" ? (
              <>
                <p id="wiz-notice" className="v2-label">
                  {w.avail.noticeLabel}
                </p>
                <ChoiceList type="single" density="compact" labelledBy="wiz-notice" label={w.avail.noticeLabel} options={NOTICE.map((x) => ({ value: x, label: w.avail.notice[x] }))} value={notice ?? ""} onChange={(x) => setNotice(x as Notice)} />
              </>
            ) : null}
          </>
        )}

        {step === "pay" && (
          <>
            {q(w.pay.title, w.pay.body)}
            {payKinds.map((k) => {
              const r = pay[k];
              return (
                <fieldset key={`pay:${k}`} className="v2-flow-pay">
                  <legend className="v2-label">{w.pay.kind[k]}</legend>
                  {!r.undisclosed ? (
                    <div className="v2-flow-pay-row">
                      <Field label={w.pay.amountLabel} error={payErrors[k]}>
                        <Input inputMode="decimal" value={r.amount} onChange={(e) => setPayRow(k, { amount: e.target.value })} />
                      </Field>
                      {PAY_FORMATS[k].length > 1 ? (
                        <Field label={w.pay.periodLabel}>
                          <Select options={PAY_FORMATS[k].map((pp) => ({ value: pp, label: w.pay.period[pp] }))} value={r.period} onValueChange={(pp) => setPayRow(k, { period: pp as PayPeriod })} />
                        </Field>
                      ) : null}
                      <Field label={w.pay.currencyLabel}>
                        <Combobox
                          value={currencyText[k] ?? r.currency}
                          onValueChange={(t) => setCurrencyText((m) => ({ ...m, [k]: t }))}
                          onSelect={(o) => {
                            setPayRow(k, { currency: o.value });
                            setCurrencyText((m) => ({ ...m, [k]: undefined }));
                          }}
                          options={currencyOptions}
                          filter
                          max={8}
                          emptyText={pc.elig.countryNone}
                        />
                      </Field>
                    </div>
                  ) : null}
                  <Checkbox label={w.pay.undisclosed} checked={r.undisclosed} onCheckedChange={(v) => setPayRow(k, { undisclosed: v === true })} />
                </fieldset>
              );
            })}
            <p className="v2-meta">{w.pay.hint}</p>
          </>
        )}

        {step === "availability" && (
          <>
            {q(w.merged.availTitle, w.merged.availBody)}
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
            <p id="wiz-sched" className="v2-label">
              {w.avail.schedulesLabel}
            </p>
            <ChoiceList
              type="multi"
              labelledBy="wiz-sched"
              label={w.avail.schedulesLabel}
              options={[...SCHEDULES.map((x) => ({ value: x as string, label: w.avail.schedules[x] })), { value: NONE, label: w.summary.schedulesNone }]}
              value={schedules == null ? [] : schedules.length === 0 ? [NONE] : schedules}
              onChange={(x) => {
                // "None of these" is an explicit answer (no weekends, no nights); nothing ticked = not answered.
                const curV = schedules == null ? [] : schedules.length === 0 ? [NONE] : schedules;
                const added = x.find((y) => !curV.includes(y));
                if (added === NONE) return setSchedules([]);
                const picked = x.filter((y) => y !== NONE) as Schedule[];
                setSchedules(picked.length ? picked : null);
              }}
            />
            <p className="v2-meta">{w.avail.schedulesMeta}</p>
          </>
        )}

        {step === "equipment" && (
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

        {step === "company" && (
          <>
            {q(w.company.title, w.company.body)}
            <ChoiceList type="multi" label={w.company.label} options={COMPANY_SIZES.map((x) => ({ value: x as string, label: w.company.options[x], description: w.company.meta[x] }))} value={sizes} onChange={(x) => setSizes(x as CompanySize[])} />
          </>
        )}

        {step === "access" && (
          <>
            {q(w.access.title, w.access.body)}
            <ChoiceList
              type="single"
              label={w.access.label}
              options={[
                { value: "yes", label: w.access.yes, description: w.access.yesMeta },
                { value: "no", label: w.access.no, description: w.access.noMeta },
              ]}
              value={inclusive == null ? "" : inclusive ? "yes" : "no"}
              onChange={(x) => setInclusive(x === "yes")}
            />
          </>
        )}

        {step === "result" && (
          <>
            <h1 id={headingId} ref={headingRef} tabIndex={-1} className="v2-display v2-flow-q" aria-live="polite" aria-busy={(result === undefined && !resultFailed) || undefined}>
              {result === undefined ? <span className="v2-sr-only">{w.result.loading}</span> : result === null ? w.result.noRoles : countLine}
            </h1>
            {result && result.count > 0 ? (
              <p className="v2-caption v2-flow-note">{result.world > 0 ? w.result.originsWorld.replace("{n}", new Intl.NumberFormat(locale).format(result.world)) : w.result.origins}</p>
            ) : null}
            {result === undefined && resultFailed ? (
              <div className="flex flex-col items-start gap-2" role="alert">
                <p className="v2-body">{w.result.failed}</p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setResultFailed(false);
                    setResultTry((n) => n + 1);
                  }}
                >
                  {w.result.retry}
                </Button>
              </div>
            ) : result === undefined ? (
              <List aria-busy>
                <LoadingStatus loading={showResultSkel} label={w.result.loading} />
                {showResultSkel && <RowSkeleton count={3} />}
              </List>
            ) : result && result.count > 0 ? (
              <>
                <p className="v2-body v2-flow-sub">
                  {result.scored ? w.result.bodyPaid.replace("{first}", result.jobs.length === 1 ? w.result.firstOne : w.result.firstMany.replace("{n}", String(result.jobs.length))) : w.result.bodyFree}
                </p>
                <List>
                  {result.jobs.map((j) => (
                    <Row
                      key={j.slug}
                      {...(result.scored ? { href: `${jobsHref}?job=${encodeURIComponent(j.slug)}` } : { onClick: () => setProOpen(true) })}
                      title={j.title}
                      meta={result.scored ? [j.company] : [j.company, w.result.locked]}
                      trailing={
                        result.scored ? undefined : (
                          <Chip tone="brand" className="v2-pro-chip" icon={<Lock aria-hidden="true" />}>
                            {w.result.proCard.badge}
                          </Chip>
                        )
                      }
                    />
                  ))}
                </List>
                {!paid ? (
                  <Button type="button" variant="secondary" className="v2-flow-alt" onClick={() => setProOpen(true)}>
                    {trialAvailable ? w.result.proCard.titleTrial : w.result.proCard.title}
                  </Button>
                ) : null}
              </>
            ) : null}
            {result && result.kinds.length > 0 && (result.kinds.length > 1 || result.kinds.some((k) => k.elsewhere > 0)) ? (
              <div className="flex flex-col gap-1">
                <p className="v2-label">{w.result.kindsTitle}</p>
                <ul className="v2-flow-kinds">
                  {[...result.kinds]
                    .sort((a, b) => Number(b.kind === result.main) - Number(a.kind === result.main))
                    .map((k) => (
                      <li key={`kind:${k.kind}`} className="v2-body">
                        {w.result.kindLine.replace("{kind}", w.workTypes.options[k.kind]).replace("{n}", new Intl.NumberFormat(locale).format(k.count))}
                        {k.elsewhere > 0 ? <span className="v2-meta"> · {w.result.elsewhere.replace("{n}", new Intl.NumberFormat(locale).format(k.elsewhere))}</span> : null}
                      </li>
                    ))}
                </ul>
              </div>
            ) : null}
            {result && result.alerts.can ? (
              <div className="flex flex-col gap-2">
                <p id="wiz-alerts" className="v2-label">
                  {w.result.alertsLabel}
                </p>
                <ChoiceList
                  type="single"
                  density="compact"
                  labelledBy="wiz-alerts"
                  label={w.result.alertsLabel}
                  options={(["DAILY", "WEEKLY", "OFF"] as const).map((f) => ({ value: f, label: w.result.alerts[f] }))}
                  value={alertFreq ?? result.alerts.frequency}
                  onChange={(x) => {
                    const f = x as "DAILY" | "WEEKLY" | "OFF";
                    setAlertFreq(f);
                    setAlertNote(null);
                    void setAlertFrequency(f).then((r) => setAlertNote(r.ok ? w.result.alertsSaved : w.result.alertsError));
                  }}
                />
                <p className="v2-meta" role="status">
                  {alertNote}
                </p>
              </div>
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
      {!paid ? (
        <Dialog open={proOpen} onOpenChange={setProOpen}>
          <DialogContent blurBackdrop className="v2-aura" aria-describedby="wiz-pro-body" data-wiz-pro="">
            <DialogHeader>
              <p className="v2-meta flex items-center gap-1.5">
                <Sparkles aria-hidden="true" className="size-4 text-v2-brand-text" />
                {w.result.proCard.eyebrow}
              </p>
              <DialogTitle>{trialAvailable ? w.result.proCard.titleTrial : w.result.proCard.title}</DialogTitle>
            </DialogHeader>
            <p id="wiz-pro-body" className="v2-body">
              {result && result.count > 0 ? w.result.proCard.bodyFound.replace("{n}", new Intl.NumberFormat(locale).format(result.count)) : w.result.proCard.body}
            </p>
            <ul className="mt-3 grid gap-1.5">
              {proFeatures.map((f) => (
                <li key={f} className="v2-body flex items-start gap-2">
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-v2-brand-text" />
                  {f}
                </li>
              ))}
            </ul>
            {trialAvailable ? <p className="v2-meta mt-3">{w.result.proCard.noteTrial}</p> : null}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setProOpen(false)}>
                {w.result.proCard.later}
              </Button>
              {trialAvailable ? (
                <Button
                  type="button"
                  variant="primary"
                  className="v2-aura-cta"
                  onClick={() => {
                    setProOpen(false);
                    setTrialOpen(true);
                  }}
                >
                  {w.result.proCard.ctaTrial}
                </Button>
              ) : (
                <Button variant="primary" className="v2-aura-cta" asChild>
                  <a href={billingHref}>{w.result.proCard.cta}</a>
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
      {trialAvailable ? <TrialDialog open={trialOpen} onOpenChange={setTrialOpen} t={trial} errors={trialErrors} /> : null}
    </FlowShell>
  );
}
