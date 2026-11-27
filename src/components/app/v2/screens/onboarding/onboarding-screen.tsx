"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, Sparkles, X } from "lucide-react";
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
import { firstMatches, setOnboardingStep, type FirstMatch } from "@/app/actions/app-onboarding";
import type { ProfileDraft } from "@/lib/app/profile";
import { LANGUAGE_LEVELS, MAX_TARGET_ROLES } from "@/lib/app/profile-schema";
import { duplicateLanguageIndex, hasAnswers, initialStep, nextFreeLanguage, ONBOARDING_STEPS, parsePrefsNumbers, type PrefsErrors } from "@/lib/app/onboarding-v2";
import type { ONBOARDING_COPY } from "@/lib/app/copy-onboarding";
import type { ONBOARDING_V2_COPY } from "@/lib/app/copy-onboarding-v2";
import type { PROFILE_COPY } from "@/lib/app/copy-profile";
import { RowSkeleton, LoadingStatus } from "@/components/app/v2/ui/skeleton";
import { useDelayedFlag } from "@/components/app/v2/hooks/use-delayed-flag";

type C = (typeof ONBOARDING_COPY)["en"];
type V = (typeof ONBOARDING_V2_COPY)["en"];
type P = (typeof PROFILE_COPY)["en"];

const langKey = (ls: { code: string; level: string }[]) => ls.map((l) => `${l.code}:${l.level}`).join("|");
const ACCEPT = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/**
 * Onboarding v2 (APP-533): the same five steps, questions and server actions as v1 (`onboarding-flow.tsx`), in the v2
 * library inside a FlowShell. One question per screen, the bar always in the same place, Continue explained when it
 * cannot run, Enter advances, Esc never leaves (only "Sair", which asks when something was answered).
 * Steps live in the URL (`?step=`) so the browser Back goes to the previous step.
 */
export function OnboardingScreen({
  c,
  v,
  pc,
  stored,
  startStep,
  paid,
  trialAvailable,
  locale,
  homeHref,
  billingHref,
  aiNote,
  roles,
  fields,
  countries,
  languages,
  initial,
}: {
  c: C;
  v: V;
  pc: P;
  stored: number;
  /** Step chosen on the server from `?step=` and the stored progress (`initialStep`). */
  startStep: number;
  paid: boolean;
  trialAvailable: boolean;
  locale: string;
  homeHref: string;
  billingHref: string;
  aiNote: boolean;
  roles: { slug: string; label: string }[];
  fields: { slug: string; label: string }[];
  countries: { code: string; name: string }[];
  languages: { code: string; name: string }[];
  initial: { targetRoles: string[]; targetField: string | null; minHourlyUsd: number | null; hoursPerWeek: number | null; country: string; languages: { code: string; level: string }[] };
}) {
  const router = useRouter();
  const [step, setStepState] = React.useState(startStep);
  const [dir, setDir] = React.useState<1 | -1>(1);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<ProfileDraft | null>(null);
  const [roleSel, setRoleSel] = React.useState<string[]>(initial.targetRoles);
  const [field, setField] = React.useState<string | null>(initial.targetField);
  const [rate, setRate] = React.useState(initial.minHourlyUsd == null ? "" : String(initial.minHourlyUsd));
  const [hours, setHours] = React.useState(initial.hoursPerWeek == null ? "" : String(initial.hoursPerWeek));
  const [prefErrors, setPrefErrors] = React.useState<PrefsErrors>({});
  const countryName = (code: string) => countries.find((x) => x.code === code)?.name ?? "";
  const [country, setCountry] = React.useState(initial.country);
  const [countryText, setCountryText] = React.useState(countryName(initial.country));
  const [langs, setLangs] = React.useState(initial.languages);
  const [matches, setMatches] = React.useState<FirstMatch[] | null>(null);
  const showMatchesSkel = useDelayedFlag(matches === null);
  const [exitOpen, setExitOpen] = React.useState(false);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const langListRef = React.useRef<HTMLFieldSetElement>(null);
  // After removing a language, focus the row that took its place (else the previous one, else "Acrescentar").
  const langFocus = React.useRef<number | null>(null);
  const [langError, setLangError] = React.useState(-1);
  const moved = React.useRef(false);

  // Entries this flow pushed (forward moves) that are still on the history stack: "Voltar" walks back through them so
  // the browser Back/Forward stay coherent with the flow (APP-533 QA M5).
  const pushed = React.useRef(0);
  const stepRef = React.useRef(step);
  React.useEffect(() => {
    stepRef.current = step;
  }, [step]);

  // The URL always names the step (?step=); Back/Forward of the browser move between steps.
  React.useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("step") !== String(startStep)) {
      url.searchParams.set("step", String(startStep));
      window.history.replaceState(null, "", url);
    }
    const onPop = () => {
      const n = initialStep(window.location.search, stored);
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

  // Focus the question after a step change (not on first paint).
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

  // Paid plans see their first matches on step 5.
  React.useEffect(() => {
    if (step !== 5 || !paid || matches !== null) return;
    let alive = true;
    void firstMatches(locale).then((m) => alive && setMatches(m ?? []));
    return () => {
      alive = false;
    };
  }, [step, paid, matches, locale]);

  const back = () => {
    if (pending || step <= 1) return;
    if (pushed.current > 0) {
      window.history.back(); // the popstate handler moves the step and the counter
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
    void setOnboardingStep(n - 1);
    setDir(n < step ? -1 : 1);
    moved.current = true;
    setError(null);
    setStepState(n);
    const url = new URL(window.location.href);
    url.searchParams.set("step", String(n));
    window.history.pushState(null, "", url);
    pushed.current += 1;
    // What was on screen is now saved (or skipped on purpose): "Sair" only asks about the new step's answers.
    setBaseline({ roles: roleSel, field, rate, hours, country, languages: langKey(langs) });
    setFile(null);
  };

  const finish = async () => {
    setPending(true);
    await setOnboardingStep(5);
    router.push(homeHref);
  };

  const [baseline, setBaseline] = React.useState(() => ({ roles: initial.targetRoles, field: initial.targetField, rate: initial.minHourlyUsd == null ? "" : String(initial.minHourlyUsd), hours: initial.hoursPerWeek == null ? "" : String(initial.hoursPerWeek), country: initial.country, languages: langKey(initial.languages) }));
  const answered = hasAnswers({ file: !!file, draft: step === 2 && !!draft, roles: roleSel, field, rate, hours, country, languages: langKey(langs) }, baseline);

  const readCv = async () => {
    if (!file) return;
    setPending(true);
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    const r = await callUpload(() => readCvForProfile(fd));
    setPending(false);
    if (!r.ok) return setError(pc.errors[r.error]);
    setDraft(r.draft);
    go(2);
  };

  const next = async () => {
    if (pending) return;
    if (step === 1) return readCv();
    if (step === 2) {
      if (!draft) return go(3);
      setPending(true);
      const r = await applyProfileDraft(draft);
      setPending(false);
      if (!r.ok) return setError(pc.errors[r.error]);
      return go(3);
    }
    if (step === 3) {
      const parsed = parsePrefsNumbers(rate, hours);
      setPrefErrors(parsed.errors);
      if (Object.keys(parsed.errors).length) {
        requestAnimationFrame(() => (document.querySelector<HTMLElement>(".v2-flow-main [aria-invalid='true']") ?? null)?.focus());
        return;
      }
      setPending(true);
      const r = await saveProfileSection("preferences", { targetRoles: roleSel, targetField: field, minHourlyUsd: parsed.minHourlyUsd, hoursPerWeek: parsed.hoursPerWeek }); // partial: timezones and excluded platforms stay as they are
      setPending(false);
      if (!r.ok) return setError(pc.errors[r.error]);
      return go(4);
    }
    if (step === 4) {
      const dup = duplicateLanguageIndex(langs);
      setLangError(dup);
      if (dup >= 0) {
        requestAnimationFrame(() => langListRef.current?.querySelectorAll<HTMLElement>(".v2-flow-lang")[dup]?.querySelector<HTMLElement>("button, select")?.focus());
        return;
      }
      setPending(true);
      const r = await saveProfileSection("eligibility", { country: country || null, languages: langs }); // partial: work authorisation and payment methods stay
      setPending(false);
      if (!r.ok) return setError(pc.errors[r.error]);
      return go(5);
    }
    return finish();
  };

  const primaryLabel = step === 1 ? (pending ? c.s1.reading : c.s1.choose) : step === 2 && draft ? c.s2.save : step === 5 ? v.finishToday : c.next;
  const primaryReason = step === 1 && !file ? v.chooseFile : undefined;
  const headingId = `onb-q-${step}`;
  const langName = (code: string) => languages.find((x) => x.code === code)?.name ?? code;
  const levelLabel = (lv: string) => (lv === "native" ? pc.elig.native : lv);

  const footer = (
    <>
      {step > 1 ? (
        <Button variant="ghost" onClick={back} disabled={pending}>
          {c.back}
        </Button>
      ) : null}
      <span className="v2-flow-bar-gap" />
      {step > 1 && step < 5 ? (
        <Button variant="ghost" onClick={() => go(step + 1)} disabled={pending}>
          {c.skip}
        </Button>
      ) : null}
      <Button onClick={() => void next()} loading={pending} disabledReason={primaryReason}>
        {primaryLabel}
      </Button>
    </>
  );

  return (
    <FlowShell
      end={
        <Button variant="ghost" onClick={() => (answered ? setExitOpen(true) : router.push(homeHref))}>
          {v.exit}
        </Button>
      }
      progress={{ step, total: ONBOARDING_STEPS, label: v.progress, valueText: c.stepOf.replace("{n}", String(step)) }}
      footer={footer}
    >
      <form
        key={step}
        className="v2-flow-step"
        data-dir={dir === 1 ? "next" : "back"}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!primaryReason) void next();
        }}
        aria-labelledby={headingId}
      >
        <p className="v2-meta v2-flow-stepof">{c.stepOf.replace("{n}", String(step))} · {c.steps[step - 1]}</p>

        {step === 1 && (
          <>
            <h1 id={headingId} ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">{c.s1.title}</h1>
            <p className="v2-body v2-flow-sub">{c.s1.body}</p>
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

        {step === 2 && (
          <>
            <h1 id={headingId} ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">{c.s2.title}</h1>
            <p className="v2-body v2-flow-sub">{c.s2.body}</p>
            {!draft || (draft.experiences.length === 0 && draft.skills.length === 0 && draft.languages.length === 0) ? (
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
                                {e.startDate ? <span className="v2-flow-note"> · {e.startDate}–{e.current ? "…" : (e.endDate ?? "")}</span> : null}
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
            <h1 id={headingId} ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">{c.s3.title}</h1>
            <p className="v2-body v2-flow-sub">{c.s3.body}</p>
            <ChoiceList
              type="multi"
              label={v.rolesLabel}
              options={roles.map((r) => ({ value: r.slug, label: r.label }))}
              value={roleSel}
              onChange={setRoleSel}
              max={MAX_TARGET_ROLES}
              maxReason={v.rolesMax}
            />
            <Field label={pc.prefs.field}>
              <Select
                options={[{ value: "__none", label: v.fieldNone }, ...fields.map((f) => ({ value: f.slug, label: f.label }))]}
                value={field ?? "__none"}
                onValueChange={(x) => setField(x === "__none" ? null : x)}
              />
            </Field>
            <div className="v2-flow-pair">
              <Field label={pc.prefs.minRate} hint={v.rateHint} error={prefErrors.minHourlyUsd ? v.errors[prefErrors.minHourlyUsd] : undefined}>
                <Input inputMode="numeric" value={rate} onChange={(e) => { setRate(e.target.value); setPrefErrors((p) => ({ ...p, minHourlyUsd: undefined })); }} />
              </Field>
              <Field label={pc.prefs.hours} hint={v.hoursHint} error={prefErrors.hoursPerWeek ? v.errors[prefErrors.hoursPerWeek] : undefined}>
                <Input inputMode="numeric" value={hours} onChange={(e) => { setHours(e.target.value); setPrefErrors((p) => ({ ...p, hoursPerWeek: undefined })); }} />
              </Field>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1 id={headingId} ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">{c.s4.title}</h1>
            <p className="v2-body v2-flow-sub">{c.s4.body}</p>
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
                    onValueChange={(code) => { setLangError(-1); setLangs(langs.map((x, j) => (j === i ? { ...x, code } : x))); }}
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
              <Button variant="secondary" className="v2-flow-add-lang" disabledReason={nextFreeLanguage(langs.map((l) => l.code), languages.map((x) => x.code)) == null ? v.allLanguages : undefined}
                onClick={() => {
                  const code = nextFreeLanguage(langs.map((l) => l.code), languages.map((x) => x.code));
                  if (!code) return;
                  langFocus.current = langs.length;
                  setLangs([...langs, { code, level: "B2" }]);
                }}>
                <Plus aria-hidden="true" /> {pc.elig.addLanguage}
              </Button>
            </fieldset>
          </>
        )}

        {step === 5 && (
          <>
            <h1 id={headingId} ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">{paid ? c.s5.title : c.locked.title}</h1>
            <p className="v2-body v2-flow-sub">{paid ? c.s5.body : trialAvailable ? c.locked.body : v.lockedBodyNoTrial}</p>
            <Panel>
              <h2 className="v2-heading">{v.summaryTitle}</h2>
              <dl className="v2-flow-dl">
                <div>
                  <dt className="v2-meta">{v.summaryRoles}</dt>
                  <dd className="v2-body">{roleSel.length ? roleSel.map((s) => roles.find((r) => r.slug === s)?.label ?? s).join(", ") : v.summaryEmpty}</dd>
                </div>
                <div>
                  <dt className="v2-meta">{v.summaryCountry}</dt>
                  <dd className="v2-body">{country ? countryName(country) || country : v.summaryEmpty}</dd>
                </div>
                <div>
                  <dt className="v2-meta">{v.summaryLanguages}</dt>
                  <dd className="v2-body">{langs.length ? langs.map((l) => `${langName(l.code)} (${levelLabel(l.level)})`).join(", ") : v.summaryEmpty}</dd>
                </div>
              </dl>
            </Panel>
            {paid ? (
              <>
                <List aria-busy={matches === null || undefined}>
                  {matches === null ? (
                    <>
                      <LoadingStatus loading={showMatchesSkel} label={v.loadingMatches} />
                      {showMatchesSkel && <RowSkeleton count={3} />}
                    </>
                  ) : matches.length === 0 ? (
                    <p className="v2-flow-listnote v2-meta">{c.s5.none}</p>
                  ) : (
                    matches.map((m) => (
                      <Row
                        key={m.slug}
                        href={`${homeHref}/jobs?job=${encodeURIComponent(m.slug)}`}
                        title={m.title}
                        meta={[m.company, `${m.score}/100 ${c.s5.score}`]}
                        actionLabel={c.s5.open}
                      />
                    ))
                  )}
                </List>
                <p className="v2-meta v2-flow-next">
                  <Sparkles className="size-4" aria-hidden="true" /> {c.s5.next}
                </p>
              </>
            ) : (
              <>
                <List>
                  <Row
                    className="v2-row--invite"
                    href={billingHref}
                    leading={<RowIcon icon={<Sparkles aria-hidden="true" />} tone="brand" />}
                    title={v.inviteTitle}
                    meta={v.inviteMeta}
                    actionLabel={trialAvailable ? v.inviteTrial : v.invitePro}
                  />
                </List>
                {aiNote ? <p className="v2-caption v2-flow-note">{c.locked.aiNote}</p> : null}
              </>
            )}
          </>
        )}

        {error ? (
          <p className="v2-flow-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" hidden tabIndex={-1} aria-hidden="true" />
      </form>

      <AlertDialog
        open={exitOpen}
        onOpenChange={setExitOpen}
        title={v.exitTitle}
        description={v.exitBody}
        confirmLabel={v.exitConfirm}
        cancelLabel={v.exitCancel}
        onConfirm={() => router.push(homeHref)}
      />
    </FlowShell>
  );
}
