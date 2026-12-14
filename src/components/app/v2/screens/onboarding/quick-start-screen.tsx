"use client";

import { MatchRingLocked } from "@/components/app/v2/ui/match-ring";
import { LockedStrong } from "@/components/app/v2/screens/jobs/locked-strong";
import * as React from "react";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";
import { Check, Sparkles } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input, Textarea } from "@/components/app/v2/ui/field";
import { Combobox } from "@/components/app/v2/ui/combobox";
import { FileDrop } from "@/components/app/v2/ui/file-drop";
import { ChoiceList } from "@/components/app/v2/ui/choice-list";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { List } from "@/components/app/v2/ui/list";
import { Panel } from "@/components/app/v2/ui/panel";
import { Row } from "@/components/app/v2/ui/row";
import { FitScore } from "@/components/app/v2/ui/fit-score";
import { RowSkeleton, LoadingStatus } from "@/components/app/v2/ui/skeleton";
import { FlowShell } from "@/components/app/v2/shell/flow-shell";
import { CV_EXTENSIONS } from "@/components/app/v2/screens/profile/cv-check-dialog";
import { useDelayedFlag } from "@/components/app/v2/hooks/use-delayed-flag";
import { callUpload, MAX_UPLOAD_BYTES } from "@/lib/app/upload-guard";
import { applyProfileDraft, readCvForProfile, readCvText } from "@/app/actions/app-profile";
import { quickFinish, quickMatch, quickSaveBasics, type QuickMatch } from "@/app/actions/app-quickstart";
import { setAlertFrequency } from "@/app/actions/app-alerts";
import { areaRoleSlugs } from "@/lib/app/profile-profession";
import { PASTE_MAX, PASTE_MIN, QUICK_STEPS, type ImproveId, type QuickStep } from "@/lib/app/onda-a";
import type { OndaACopy } from "@/lib/app/copy-onda-a";
import type { ProfileDraft } from "@/lib/app/profile";
import type { PROFILE_COPY } from "@/lib/app/copy-profile";

const ACCEPT = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const WORKPLACE_KINDS = ["REMOTE", "HYBRID", "ONSITE"] as const;
type Workplace = (typeof WORKPLACE_KINDS)[number];

export type QuickInitial = { country: string; profession: string; roles: string[]; workplaces: Workplace[] };

/**
 * Onda A · the 3-step wizard (AUDITORIA_JOBLIME §5.3; Pedro 2026-12-13): (1) the CV, or pasted LinkedIn / free text read
 * by the local parser, fills role, experience, skills and languages; (2) country of residence, the role and its areas,
 * remote / hybrid / on-site, pre-filled; (3) "O teu match": the 10 best fits with their level (free) or % (Pro), the alert
 * offer and the optional "Melhora o teu match" list (the old wizard's other steps). Every save reuses the existing actions.
 */
export function QuickStartScreen({
  t,
  pc,
  locale,
  startStep,
  initial,
  countries,
  roles,
  improve,
  homeHref,
  jobsHref,
  doneHref,
  billingHref,
  fullWizardHref,
  ondaC = null,
}: {
  t: OndaACopy;
  pc: (typeof PROFILE_COPY)["en"];
  locale: string;
  startStep: QuickStep;
  initial: QuickInitial;
  countries: { code: string; name: string }[];
  roles: { slug: string; label: string }[];
  improve: { id: ImproveId; done: boolean }[];
  homeHref: string;
  jobsHref: string;
  /** Where "finish" goes; the jobs list by default, a job's panel when the wizard was opened for that job. */
  doneHref?: string;
  billingHref: string;
  /** The full wizard at one step: `${fullWizardHref}<stepId>`. */
  fullWizardHref: string;
  /** Onda C: "Start with the best one" — the first prepared application, on the best match (opens its apply dialog). */
  ondaC?: { title: string; body: string; cta: string } | null;
}) {
  const nav = useNavigate();
  const [step, setStepState] = React.useState<QuickStep>(startStep);
  const [dir, setDir] = React.useState<"next" | "back">("next");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const moved = React.useRef(false);

  // Step 1
  const [mode, setMode] = React.useState<"file" | "paste">("file");
  const [file, setFile] = React.useState<File | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [paste, setPaste] = React.useState("");
  const [pasteError, setPasteError] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<ProfileDraft | null>(null);
  const [cvTitle, setCvTitle] = React.useState<string | null>(null);

  // Step 2
  const countryName = (code: string) => countries.find((x) => x.code === code)?.name ?? "";
  const [country, setCountry] = React.useState(initial.country);
  const [countryText, setCountryText] = React.useState(countryName(initial.country));
  const [profession, setProfession] = React.useState(initial.profession);
  const [roleSel, setRoleSel] = React.useState<string[]>(initial.roles);
  const rolesTouched = React.useRef(initial.roles.length > 0);
  /** Edited by hand on this screen: a CV read now must not overwrite it. */
  const roleTyped = React.useRef(false);
  const areasPicked = React.useRef(false);
  const [workplaces, setWorkplaces] = React.useState<Workplace[]>(initial.workplaces.length ? initial.workplaces : ["REMOTE"]);
  const [errs, setErrs] = React.useState<{ country?: boolean; role?: boolean; areas?: boolean; workplace?: boolean }>({});

  // Step 3
  const [match, setMatch] = React.useState<QuickMatch | null | undefined>(undefined);
  const [matchFailed, setMatchFailed] = React.useState(false);
  const [matchTry, setMatchTry] = React.useState(0);
  const [alertFreq, setAlertFreq] = React.useState<string | null>(null);
  const [alertNote, setAlertNote] = React.useState<string | null>(null);
  const showSkel = useDelayedFlag(step === "match" && match === undefined && !matchFailed);

  const roleOptions = React.useMemo(() => {
    const known = new Set(roles.map((r) => r.slug));
    return { known };
  }, [roles]);
  /** Areas suggested by the role text (and the CV's last title) until the person picks them by hand. */
  const suggest = React.useCallback((text: string, extra: string | null) => areaRoleSlugs([text, extra]).filter((r) => roleOptions.known.has(r)), [roleOptions]);

  const show = (n: QuickStep, d: "next" | "back") => {
    setDir(d);
    setError(null);
    moved.current = true;
    setStepState(n);
    const url = new URL(window.location.href);
    url.searchParams.set("step", n);
    window.history.replaceState(null, "", url);
  };
  React.useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  React.useEffect(() => {
    if (step !== "match" || match !== undefined) return;
    let alive = true;
    void quickMatch(locale)
      .then((m) => {
        if (!alive) return;
        setMatchFailed(false);
        setMatch(m);
        // Seeing the match finishes the wizard, even if the tab is closed here.
        void quickFinish().catch(() => undefined);
      })
      .catch(() => alive && setMatchFailed(true));
    return () => {
      alive = false;
    };
  }, [step, match, locale, matchTry]);

  const readCv = async () => {
    setError(null);
    if (mode === "paste") {
      const text = paste.trim();
      if (text.length < PASTE_MIN) return setPasteError(t.cv.pasteShort.replace("{n}", String(PASTE_MIN)));
      setPending(true);
      const r = await readCvText(text).catch(() => null);
      setPending(false);
      if (!r || !r.ok) return setError(pc.errors[r ? r.error : "file_unreadable"]);
      return setDraft(r.draft);
    }
    if (!file) return;
    setPending(true);
    const fd = new FormData();
    fd.append("file", file);
    const r = await callUpload(() => readCvForProfile(fd));
    setPending(false);
    if (!r.ok) return setError(pc.errors[r.error]);
    setDraft(r.draft);
  };

  const saveDraft = async () => {
    if (!draft) return;
    setPending(true);
    const r = await applyProfileDraft(draft, { quiet: true }).catch(() => null);
    setPending(false);
    if (!r || !r.ok) return setError(pc.errors[r ? r.error : "invalid"]);
    // Pre-fill step 2 from the CV (the person confirms it there).
    const title = draft.experiences.find((e) => e.title.trim())?.title.trim() ?? (draft.headline.trim() || null);
    setCvTitle(title);
    // A CV read now is newer than a role saved before: it wins unless typed here.
    if (title && (!profession.trim() || !roleTyped.current)) setProfession(title.slice(0, 80));
    if (!areasPicked.current) {
      const s = suggest(title ?? "", draft.headline || null);
      if (s.length) setRoleSel(s);
    }
    setDraft(null);
    show("basics", "next");
  };

  const saveBasics = async () => {
    const e = { country: !country, role: profession.trim().length < 2, areas: roleSel.length === 0, workplace: workplaces.length === 0 };
    setErrs(e);
    if (e.country || e.role || e.areas || e.workplace) return;
    setPending(true);
    const r = await quickSaveBasics({ country, profession: profession.trim(), roles: roleSel as never, workplaces }).catch(() => null);
    setPending(false);
    if (!r || !r.ok) return setError(pc.errors.invalid);
    setMatch(undefined);
    show("match", "next");
  };

  const finish = async () => {
    setPending(true);
    await quickFinish().catch(() => undefined);
    nav.push(doneHref ?? jobsHref);
  };

  const primary = async () => {
    if (pending) return;
    if (step === "cv") return draft ? saveDraft() : readCv();
    if (step === "basics") return saveBasics();
    return finish();
  };

  const cvReady = mode === "file" ? !!file : paste.trim().length > 0;
  const primaryLabel = step === "cv" ? (draft ? t.cv.save : pending ? t.cv.reading : t.cv.read) : step === "basics" ? t.continue : t.match.finish;
  const index = QUICK_STEPS.indexOf(step);
  const headingId = `quick-q-${step}`;
  const nf = new Intl.NumberFormat(locale);

  const footer = (
    <>
      {index > 0 ? (
        <Button variant="ghost" onClick={() => show(QUICK_STEPS[index - 1], "back")} disabled={pending}>
          {t.back}
        </Button>
      ) : null}
      <span className="v2-flow-bar-gap" />
      {step === "cv" ? (
        <Button
          variant="ghost"
          onClick={() => {
            setDraft(null);
            show("basics", "next");
          }}
          disabled={pending}
        >
          {draft ? t.back : t.skip}
        </Button>
      ) : null}
      <Button onClick={() => void primary()} loading={pending} disabledReason={step === "cv" && !draft && !cvReady ? t.cv.body : undefined}>
        {primaryLabel}
      </Button>
    </>
  );

  return (
    <FlowShell
      end={
        <Button variant="ghost" onClick={() => nav.push(homeHref)}>
          {t.exit}
        </Button>
      }
      progress={{ step: index + 1, total: 3, label: t.progress, valueText: t.stepOf.replace("{n}", String(index + 1)).replace("{name}", t.stepNames[step]) }}
      footer={footer}
    >
      <form
        key={`${step}:${draft ? 1 : 0}`}
        className="v2-flow-step"
        data-dir={dir}
        data-quick-step={step}
        noValidate
        aria-labelledby={headingId}
        onSubmit={(e) => {
          e.preventDefault();
          void primary();
        }}
      >
        <p className="v2-meta v2-flow-stepof">{t.stepOf.replace("{n}", String(index + 1)).replace("{name}", t.stepNames[step])}</p>

        {step === "cv" && !draft && (
          <>
            <h1 id={headingId} ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">
              {t.cv.title}
            </h1>
            <p className="v2-body v2-flow-sub">{t.cv.body}</p>
            <Segmented
              ariaLabel={t.cv.title}
              block
              options={[
                { value: "file", label: t.cv.tabs.file },
                { value: "paste", label: t.cv.tabs.paste },
              ]}
              value={mode}
              onChange={(v) => {
                setMode(v as "file" | "paste");
                setError(null);
              }}
            />
            {mode === "file" ? (
              <FileDrop
                label={t.cv.fileLabel}
                hint={t.cv.fileHint}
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
                  setFileError(why === "size" ? t.cv.fileSize : t.cv.fileType);
                }}
              />
            ) : (
              <Field label={t.cv.pasteLabel} hint={t.cv.pasteHint} error={pasteError ?? undefined}>
                <Textarea
                  rows={8}
                  maxLength={PASTE_MAX}
                  value={paste}
                  placeholder={t.cv.pastePlaceholder}
                  disabled={pending}
                  onChange={(e) => {
                    setPaste(e.target.value);
                    setPasteError(null);
                  }}
                />
              </Field>
            )}
            <p className="v2-caption v2-flow-note">{t.cv.privacy}</p>
          </>
        )}

        {step === "cv" && draft && (
          <>
            <h1 id={headingId} ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">
              {t.cv.found}
            </h1>
            <Panel>
              {draft.experiences.length === 0 && draft.skills.length === 0 && draft.languages.length === 0 ? (
                <p className="v2-body v2-flow-sub">{t.cv.foundNothing}</p>
              ) : (
                <dl className="v2-flow-dl">
                  {draft.experiences.length > 0 && (
                    <div>
                      <dt className="v2-meta">{t.basics.role}</dt>
                      <dd>
                        <ul className="v2-flow-checks">
                          {draft.experiences.slice(0, 5).map((e, i) => (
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
                      <dt className="v2-meta">{pc.tabs.skills}</dt>
                      <dd className="v2-body">{draft.skills.slice(0, 15).join(", ")}</dd>
                    </div>
                  )}
                  {draft.languages.length > 0 && (
                    <div>
                      <dt className="v2-meta">{pc.elig.languages}</dt>
                      <dd className="v2-body">{draft.languages.map((l) => `${l.code.toUpperCase()} (${l.level})`).join(", ")}</dd>
                    </div>
                  )}
                </dl>
              )}
              {draft.confidence === "low" ? <p className="v2-caption v2-flow-warn mt-3">{t.cv.lowConfidence}</p> : null}
            </Panel>
          </>
        )}

        {step === "basics" && (
          <>
            <h1 id={headingId} ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">
              {t.basics.title}
            </h1>
            <p className="v2-body v2-flow-sub">{t.basics.body}</p>
            <Field label={t.basics.country} required error={errs.country ? t.basics.needCountry : undefined}>
              <Combobox
                value={countryText}
                onValueChange={(x) => {
                  setCountryText(x);
                  setCountry("");
                }}
                onSelect={(o) => {
                  setCountry(o.value);
                  setCountryText(o.label);
                  setErrs((e) => ({ ...e, country: false }));
                }}
                options={countries.map((c) => ({ value: c.code, label: c.name }))}
                filter
                max={8}
                emptyText={t.basics.countryNone}
                disabled={pending}
              />
            </Field>
            <Field label={t.basics.role} hint={cvTitle ? `${t.basics.fromCv}: ${cvTitle}` : t.basics.roleHint} required error={errs.role ? t.basics.needRole : undefined}>
              <Input
                value={profession}
                maxLength={80}
                placeholder={t.basics.rolePlaceholder}
                disabled={pending}
                onChange={(e) => {
                  const v = e.target.value;
                  roleTyped.current = true;
                  setProfession(v);
                  setErrs((x) => ({ ...x, role: false }));
                  if (!rolesTouched.current) setRoleSel(suggest(v, null));
                }}
              />
            </Field>
            <div className="grid gap-2">
              <p id="quick-areas" className="v2-label">
                {t.basics.areas}
              </p>
              <p className="v2-meta">{t.basics.areasHint}</p>
              <ChoiceList
                type="multi"
                density="compact"
                labelledBy="quick-areas"
                label={t.basics.areas}
                options={roles.map((r) => ({ value: r.slug, label: r.label }))}
                value={roleSel}
                onChange={(v) => {
                  rolesTouched.current = true;
                  areasPicked.current = true;
                  setRoleSel(v);
                  setErrs((x) => ({ ...x, areas: false }));
                }}
              />
              {errs.areas ? <p className="v2-field-error">{t.basics.needAreas}</p> : null}
            </div>
            <div className="grid gap-2">
              <p id="quick-where" className="v2-label">
                {t.basics.workplace}
              </p>
              <ChoiceList
                type="multi"
                density="compact"
                labelledBy="quick-where"
                label={t.basics.workplace}
                options={WORKPLACE_KINDS.map((w) => ({ value: w, label: t.basics.workplaces[w] }))}
                value={workplaces}
                onChange={(v) => {
                  setWorkplaces(v as Workplace[]);
                  setErrs((x) => ({ ...x, workplace: false }));
                }}
              />
              {errs.workplace ? <p className="v2-field-error">{t.basics.needWorkplace}</p> : null}
            </div>
          </>
        )}

        {step === "match" && (
          <>
            <h1 id={headingId} ref={headingRef} tabIndex={-1} className="v2-display v2-flow-q" aria-live="polite" aria-busy={(match === undefined && !matchFailed) || undefined}>
              {match === undefined ? <span className="v2-sr-only">{t.match.loading}</span> : match === null ? t.match.noRole : match.count === 0 ? t.match.titleNone : match.count === 1 ? t.match.countOne : t.match.countMany.replace("{n}", nf.format(match.count))}
            </h1>
            {match === undefined && matchFailed ? (
              <div className="flex flex-col items-start gap-2" role="alert">
                <p className="v2-body">{t.match.failed}</p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setMatchFailed(false);
                    setMatchTry((n) => n + 1);
                  }}
                >
                  {t.match.retry}
                </Button>
              </div>
            ) : match === undefined ? (
              <List aria-busy>
                <LoadingStatus loading={showSkel} label={t.match.loading} />
                {showSkel && <RowSkeleton count={4} />}
              </List>
            ) : match === null ? (
              <Button type="button" variant="secondary" className="v2-flow-alt" onClick={() => show("basics", "back")}>
                {t.match.pickRole}
              </Button>
            ) : (
              <>
                {ondaC && match.jobs[0] ? (
                  <Panel className="v2-aura" data-testid="quick-first-prep">
                    <p className="v2-label flex items-center gap-1.5">
                      <Sparkles aria-hidden="true" className="size-4 text-v2-brand-text" />
                      {ondaC.title}
                    </p>
                    <p className="v2-body mt-1">
                      {match.jobs[0].title} · {match.jobs[0].company}
                    </p>
                    <p className="v2-meta mt-1">{ondaC.body}</p>
                    <Button asChild className="mt-3">
                      <a href={`${jobsHref}?job=${encodeURIComponent(match.jobs[0].slug)}&apply=1`}>{ondaC.cta}</a>
                    </Button>
                  </Panel>
                ) : null}
                {match.jobs.length > 0 ? (
                  <>
                    <p className="v2-body v2-flow-sub">{match.paid ? t.match.bodyPaid : t.match.bodyFree}</p>
                    <List data-testid="quick-match-list">
                      {match.jobs.map((j) => (
                        <Row
                          key={j.slug}
                          href={`${jobsHref}?job=${encodeURIComponent(j.slug)}`}
                          title={j.title}
                          meta={[j.company]}
                          chevron
                          trailing={
                            match.paid && j.score != null ? (
                              <FitScore score={j.score} text={`${j.score} %`} label={`${t.level[j.level]} · ${j.score} %`} />
                            ) : (
                              <MatchRingLocked label={t.lockedPctLabel} />
                            )
                          }
                        />
                      ))}
                      {!match.paid && match.lockedStrong > 0 ? <LockedStrong count={match.lockedStrong} href={billingHref} copy={t.panel} rows={1} /> : null}
                    </List>
                  </>
                ) : null}
                {!match.paid && match.jobs.length > 0 ? (
                  <Panel className="v2-aura" data-testid="quick-lock">
                    <p className="v2-label flex items-center gap-1.5">
                      <Sparkles aria-hidden="true" className="size-4 text-v2-brand-text" />
                      {t.match.lockTitle}
                    </p>
                    <p className="v2-body v2-flow-sub mt-1">{t.match.lockBody}</p>
                    <Button variant="secondary" asChild className="mt-3">
                      <a href={billingHref}>{t.match.lockCta}</a>
                    </Button>
                  </Panel>
                ) : null}
                <div className="grid gap-2" data-testid="quick-alerts">
                  <p id="quick-alerts" className="v2-label">
                    {t.match.alertsTitle}
                  </p>
                  <p className="v2-meta">{t.match.alertsBody}</p>
                  <ChoiceList
                    type="single"
                    density="compact"
                    labelledBy="quick-alerts"
                    label={t.match.alertsTitle}
                    options={[
                      { value: "WEEKLY", label: t.match.alertsWeekly },
                      { value: "DAILY", label: t.match.alertsDaily, disabledReason: match.alerts.daily ? undefined : t.match.alertsDailyPro },
                      { value: "OFF", label: t.match.alertsOff },
                    ]}
                    value={alertFreq ?? match.alerts.frequency ?? ""}
                    onChange={(f) => {
                      setAlertFreq(f);
                      setAlertNote(null);
                      void setAlertFrequency(f)
                        .then((r) => setAlertNote(r.ok ? t.match.alertsSaved : t.match.alertsError))
                        .catch(() => setAlertNote(t.match.alertsError));
                    }}
                  />
                  <p className="v2-meta" role="status">
                    {alertNote}
                  </p>
                </div>
              </>
            )}
            {match !== undefined ? (
              <div className="grid gap-2" data-testid="quick-improve">
                <p className="v2-label">{t.match.improveTitle}</p>
                <p className="v2-meta">{t.match.improveBody}</p>
                <List>
                  {improve.map((i) => (
                    <Row key={i.id} href={`${fullWizardHref}${i.id}`} title={t.match.improve[i.id]} meta={i.done ? [t.match.improveDone] : undefined} trailing={i.done ? <Check aria-hidden className="size-4 text-v2-success" /> : undefined} chevron />
                  ))}
                </List>
              </div>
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
    </FlowShell>
  );
}
