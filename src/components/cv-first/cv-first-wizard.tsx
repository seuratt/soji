"use client";

import * as React from "react";
import Script from "next/script";
import {
  Check,
  CircleDashed,
  Copy,
  Loader2,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input, Textarea } from "@/components/app/v2/ui/field";
import { FileDrop } from "@/components/app/v2/ui/file-drop";
import { ChoiceList } from "@/components/app/v2/ui/choice-list";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { Combobox } from "@/components/app/v2/ui/combobox";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { Chip } from "@/components/app/v2/ui/chip";
import { Panel } from "@/components/app/v2/ui/panel";
import { FitScore } from "@/components/app/v2/ui/fit-score";
import { FlowShell } from "@/components/app/v2/shell/flow-shell";
import { CodeAuthForm } from "@/components/app/v2/screens/auth/code-auth";
import { RegisterFormV2 } from "@/components/app/v2/screens/auth/auth-forms";
import { CV_EXTENSIONS } from "@/components/app/v2/screens/profile/cv-check-dialog";
import { deviceId } from "@/components/app/v2/screens/invites/invite-share";
import { MAX_UPLOAD_BYTES } from "@/lib/app/upload-guard";
import { PASTE_MAX, PASTE_MIN } from "@/lib/app/onda-a";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { ROLE_TYPES } from "@/lib/cv/constants";
import {
  COUNTRIES_MAX,
  DRAFT_KEY,
  QUIZ_SKILLS_MAX,
  QUIZ_YEARS,
  draftFresh,
  quizProfile,
  ruleSummary,
  suggestedRoles,
  type CvFirstAnswers,
  type CvFirstDraft,
  type CvFirstProfile,
  type QuizYears,
} from "@/lib/app/cv-first/core";
import { fillCf, type CvFirstCopy } from "@/lib/app/copy-cv-first";
import type { AppAuthCopy } from "@/lib/app/copy-auth";
import type { AuthV2Copy } from "@/lib/app/copy-auth-v2";
import type { GuestMatch } from "@/lib/app/cv-first/match";
import type { OfferState } from "@/lib/app/cv-first/guest-offer";
import {
  cvFirstMatch,
  cvFirstOffer,
  cvFirstOfferState,
  cvFirstRead,
} from "@/app/actions/cv-first";

const ACCEPT =
  ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
type Step = "cv" | "weak" | "quiz" | "q" | "search" | "result" | "account";
type Mode = "REMOTE" | "HYBRID" | "ONSITE" | "ANY";
const STEP_INDEX: Record<Step, number> = {
  cv: 1,
  weak: 1,
  quiz: 1,
  q: 2,
  search: 3,
  result: 4,
  account: 4,
};

export type CvFirstProps = {
  locale: string;
  appLocale: "en" | "pt" | "es";
  copy: CvFirstCopy;
  /** `passwords` (switch password_auth, Pedro 17/12): name + e-mail + password and a confirmation link instead of the code. */
  auth: {
    c: AppAuthCopy;
    v: AuthV2Copy;
    termsHref: string;
    privacyHref: string;
    forgotHref: string;
    passwords?: boolean;
  };
  origin: string | null;
  siteKey: string | null;
  consentVersion: string;
  providers: string;
  studioHref: string;
  homeHref: string;
};

function readDraft(): CvFirstDraft | null {
  try {
    const d = JSON.parse(
      window.localStorage.getItem(DRAFT_KEY) ?? "null",
    ) as CvFirstDraft | null;
    return d && d.v === 1 && draftFresh(d) ? d : null;
  } catch {
    return null;
  }
}
function writeDraft(d: Omit<CvFirstDraft, "v" | "savedAt">) {
  try {
    window.localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        ...d,
        v: 1,
        savedAt: Date.now(),
      } satisfies CvFirstDraft),
    );
  } catch {
    /* private mode: the wizard still works, only nothing is kept */
  }
}
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "·";

/** Cloudflare Turnstile (anti-abuse for the offered AI message): renders once the script is there; the token goes up. */
function Turnstile({
  siteKey,
  onToken,
}: {
  siteKey: string;
  onToken: (t: string | null) => void;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    const w = window as unknown as {
      turnstile?: {
        render: (el: HTMLElement, o: Record<string, unknown>) => string;
        remove: (id: string) => void;
      };
    };
    if (!ready && !w.turnstile) return;
    if (!ref.current || !w.turnstile) return;
    const id = w.turnstile.render(ref.current, {
      sitekey: siteKey,
      size: "flexible",
      callback: (t: string) => onToken(t),
      "expired-callback": () => onToken(null),
      "error-callback": () => onToken(null),
    });
    return () => w.turnstile?.remove(id);
  }, [ready, siteKey, onToken]);
  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />
      <div
        ref={ref}
        className="cf-turnstile-slot"
        data-testid="cv-first-turnstile"
      />
    </>
  );
}

export function CvFirstWizard(p: CvFirstProps) {
  const t = p.copy;
  const [step, setStep] = React.useState<Step>("cv");
  const [mode, setMode] = React.useState<"file" | "paste">("file");
  const [file, setFile] = React.useState<File | null>(null);
  const [paste, setPaste] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [reading, setReading] = React.useState(false);
  const [from, setFrom] = React.useState<CvFirstDraft["from"]>("cv");
  const [profile, setProfile] = React.useState<CvFirstProfile | null>(null);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [suggested, setSuggested] = React.useState<string[]>([]);
  // Quiz ("Não tenho CV").
  const [qRole, setQRole] = React.useState("");
  const [qYears, setQYears] = React.useState<QuizYears | "">("");
  const [qSkill, setQSkill] = React.useState("");
  const [qSkills, setQSkills] = React.useState<string[]>([]);
  const [qErr, setQErr] = React.useState(false);
  // The 3 questions.
  const [roles, setRoles] = React.useState<string[]>([]);
  const [allAreas, setAllAreas] = React.useState(false);
  const [modes, setModes] = React.useState<Mode[]>([]);
  const [countries, setCountries] = React.useState<string[]>([]);
  const [countryText, setCountryText] = React.useState("");
  const [anyRemote, setAnyRemote] = React.useState(false);
  // Search + offer.
  const [match, setMatch] = React.useState<GuestMatch | null>(null);
  const [matchErr, setMatchErr] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);
  const [seenShown, setSeenShown] = React.useState(0);
  const [token, setToken] = React.useState<string | null>(null);
  const [offerId, setOfferId] = React.useState<string | null>(null);
  const [offer, setOffer] = React.useState<OfferState | null>(null);
  const [offerRefused, setOfferRefused] = React.useState<string | null>(null);
  const [asking, setAsking] = React.useState(false);
  const [moreSummary, setMoreSummary] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const readJob = React.useRef<Promise<void> | null>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  const nameOf = React.useMemo(() => {
    let dn: Intl.DisplayNames | null = null;
    try {
      dn = new Intl.DisplayNames([p.locale], { type: "region" });
    } catch {
      dn = null;
    }
    return (c: string) => dn?.of(c) ?? c;
  }, [p.locale]);
  const countryOptions = React.useMemo(
    () =>
      COUNTRY_CODES.map((c) => ({ value: c, label: nameOf(c) })).sort((a, b) =>
        a.label.localeCompare(b.label, p.locale),
      ),
    [nameOf, p.locale],
  );

  // A draft from the last 30 days picks up where the person left (decision 14).
  React.useEffect(() => {
    const d = readDraft();
    if (!d) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state (storage, cookie or URL) read once after mount so the first client render matches the server HTML
    setProfile(d.profile);
    setFrom(d.from);
    setName(d.name);
    setEmail(d.email);
    if (d.answers) {
      setRoles(d.answers.roles);
      setCountries(d.answers.countries);
      setAnyRemote(d.answers.anyRemote);
      setModes(
        d.answers.workplaces.length === 3
          ? ["ANY"]
          : (d.answers.workplaces as Mode[]),
      );
    }
    if (d.offerId) setOfferId(d.offerId);
    setStep("q");
  }, []);

  React.useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const answers = React.useCallback((): CvFirstAnswers => {
    const wp = modes.includes("ANY")
      ? (["REMOTE", "HYBRID", "ONSITE"] as const)
      : (modes as ("REMOTE" | "HYBRID" | "ONSITE")[]);
    return {
      roles: roles as CvFirstAnswers["roles"],
      workplaces: [...wp],
      countries,
      anyRemote,
    };
  }, [modes, roles, countries, anyRemote]);

  const save = React.useCallback(
    (extra: Partial<CvFirstDraft> = {}) => {
      if (!profile) return;
      writeDraft({
        from,
        profile,
        answers: answers(),
        name,
        email,
        origin: p.origin,
        offerId,
        shown: match?.jobs.map((j) => j.slug) ?? [],
        ...extra,
      });
    },
    [profile, from, answers, name, email, p.origin, offerId, match],
  );

  // Step 1: the CV is read in the background while the 3 questions show (decision 4).
  function startRead() {
    setError(null);
    const fd = new FormData();
    if (mode === "file") {
      if (!file) return setError(t.cv.errors.unsupported);
      fd.set("file", file);
    } else {
      const v = paste.trim();
      if (v.length < PASTE_MIN) return setError(t.cv.errors.invalid);
      fd.set("text", v);
    }
    setReading(true);
    setFrom("cv");
    setStep("q");
    readJob.current = cvFirstRead(fd)
      .then((r) => {
        if (!r.ok) {
          const k = (
            r.error in t.cv.errors ? r.error : "generic"
          ) as keyof CvFirstCopy["cv"]["errors"];
          setError(t.cv.errors[k]);
          setStep("cv");
          return;
        }
        if (r.weak) {
          setStep("weak");
          return;
        }
        setProfile(r.profile);
        setName(r.name);
        setEmail(r.email);
        setSuggested(r.roles);
        setRoles((cur) => (cur.length ? cur : r.roles.slice(0, 2)));
        if (r.profile.country)
          setCountries((cur) => (cur.length ? cur : [r.profile.country!]));
      })
      .catch(() => {
        setError(t.cv.errors.generic);
        setStep("cv");
      })
      .finally(() => setReading(false));
  }

  function finishQuiz() {
    if (qRole.trim().length < 2) return setQErr(true);
    const prof = quizProfile(
      { role: qRole.trim(), years: qYears || null, skills: qSkills },
      new Date(),
    );
    setProfile(prof);
    const sug = suggestedRoles(prof);
    setSuggested(sug);
    setRoles((cur) => (cur.length ? cur : sug.slice(0, 2)));
    setFrom("quiz");
    setStep("q");
  }

  async function runSearch() {
    if (readJob.current) await readJob.current;
    if (!profile) return;
    setElapsed(0);
    setStep("search");
    setMatch(null);
    setMatchErr(false);
    save();
    const r = await cvFirstMatch({
      locale: p.appLocale,
      profile,
      answers: answers(),
      origin: p.origin,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }).catch(() => null);
    if (!r || !r.ok) return setMatchErr(true);
    setMatch(r.match);
    save({ shown: r.match.jobs.map((j) => j.slug) });
  }

  // The timer and the "N vistas · agora X" line while the engine runs.
  React.useEffect(() => {
    if (step !== "search") return;
    const id = window.setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => window.clearInterval(id);
  }, [step]);
  React.useEffect(() => {
    if (!match) return;
    let n = 0;
    const id = window.setInterval(() => {
      n = Math.min(match.seen, n + Math.max(1, Math.round(match.seen / 12)));
      setSeenShown(n);
      if (n >= match.seen) window.clearInterval(id);
    }, 120);
    return () => window.clearInterval(id);
  }, [match]);

  async function askMessage() {
    const first = match?.jobs[0];
    if (!first || !profile) return;
    setAsking(true);
    setOfferRefused(null);
    const dev = deviceId() ?? "";
    const r = await cvFirstOffer({
      profile,
      jobRef: first.slug,
      dev,
      token: token ?? "",
      consentVersion: p.consentVersion,
      locale: p.appLocale,
    }).catch(() => null);
    setAsking(false);
    if (!r) return setOfferRefused("generic");
    if (!r.ok) return setOfferRefused(r.error);
    setOfferId(r.id);
    save({ offerId: r.id });
  }

  // Poll the offered message until it is written (or failed).
  React.useEffect(() => {
    if (!offerId) return;
    let stop = false;
    const dev = deviceId() ?? "";
    const tick = async () => {
      const s = await cvFirstOfferState(offerId, dev).catch(() => null);
      if (stop) return;
      setOffer(s);
      if (!s || s.status === "QUEUED" || s.status === "RUNNING")
        window.setTimeout(tick, 3000);
    };
    void tick();
    return () => {
      stop = true;
    };
  }, [offerId]);

  const summary = profile ? ruleSummary(profile, new Date(), t.words) : null;
  const firstJob = match?.jobs[0] ?? null;
  const writing =
    !!offerId &&
    (!offer || offer.status === "QUEUED" || offer.status === "RUNNING");
  // No Turnstile key (production before Pedro creates them) means the server refuses every offer: say the message comes
  // after sign-up instead of a button that always ends in "something went wrong" (2026-12-17, a tester's screenshot).
  const later = !p.siteKey || offerRefused === "daily_cap" || offerRefused === "paused" || offerRefused === "captcha";
  const index = STEP_INDEX[step];
  const stepName = t.stepNames[index - 1]!;
  const areaOptions = (
    allAreas
      ? [...ROLE_TYPES]
      : [
          ...new Set([
            ...suggested,
            ...roles,
            "support",
            "software_it",
            "admin_va",
            "sales_marketing",
            "writing",
            "operations",
          ]),
        ].slice(0, 6)
  ).map((r) => ({ value: r, label: t.areas[r] ?? r }));

  const footer = (() => {
    if (step === "cv")
      return (
        <Button block size="lg" onClick={startRead} loading={reading}>
          {t.cv.read}
        </Button>
      );
    if (step === "quiz")
      return (
        <Button block size="lg" onClick={finishQuiz}>
          {t.quiz.next}
        </Button>
      );
    if (step === "q")
      return (
        <Button
          block
          size="lg"
          onClick={() => void runSearch()}
          loading={reading}
          data-testid="cv-first-search"
        >
          {t.q.next}
        </Button>
      );
    if (step === "search")
      return (
        <Button
          block
          size="lg"
          disabled={!match}
          onClick={() => setStep("result")}
          data-testid="cv-first-results"
        >
          {t.search.next}
        </Button>
      );
    if (step === "result")
      return (
        <Button
          block
          size="lg"
          onClick={() => setStep("account")}
          data-testid="cv-first-save"
        >
          {t.result.cta}
        </Button>
      );
    return null;
  })();

  return (
    <FlowShell
      end={
        <Button
          variant="ghost"
          onClick={() => (window.location.href = p.homeHref)}
        >
          {t.exit}
        </Button>
      }
      progress={{
        step: index,
        total: 4,
        label: t.progress,
        valueText: fillCf(t.stepOf, { n: index, name: stepName }),
      }}
      footer={footer}
    >
      <div className="v2-flow-step" data-cv-first-step={step}>
        <p className="v2-meta v2-flow-stepof">
          {fillCf(t.stepOf, { n: index, name: stepName })}
        </p>

        {step === "cv" && (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">
              {t.cv.title}
            </h1>
            <p className="v2-body v2-flow-sub">{t.cv.body}</p>
            <Segmented
              ariaLabel={t.cv.title}
              block
              options={[
                { value: "file", label: t.cv.file },
                { value: "paste", label: t.cv.paste },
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
                error={error ?? undefined}
                disabled={reading}
                onFile={(f) => {
                  setFile(f);
                  setError(null);
                }}
                onError={(why) => {
                  setFile(null);
                  setError(why === "size" ? t.cv.fileSize : t.cv.fileType);
                }}
              />
            ) : (
              <Field
                label={t.cv.pasteLabel}
                hint={t.cv.pasteHint}
                error={error ?? undefined}
              >
                <Textarea
                  rows={8}
                  maxLength={PASTE_MAX}
                  value={paste}
                  placeholder={t.cv.pastePlaceholder}
                  onChange={(e) => setPaste(e.target.value)}
                />
              </Field>
            )}
            <p className="v2-caption v2-flow-note">{t.cv.privacy}</p>
            <div className="v2-cf-alt">
              <Button
                variant="secondary"
                onClick={() => setStep("quiz")}
                data-testid="cv-first-no-cv"
              >
                {t.cv.noCv}
              </Button>
              <Button variant="link" asChild>
                <a href={p.studioHref}>{t.cv.studio}</a>
              </Button>
            </div>
          </>
        )}

        {step === "weak" && (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">
              {t.weak.title}
            </h1>
            <p className="v2-body v2-flow-sub">{t.weak.body}</p>
            <div className="v2-cf-alt">
              <Button
                onClick={() => {
                  setMode("paste");
                  setStep("cv");
                }}
              >
                {t.weak.paste}
              </Button>
              <Button variant="secondary" onClick={() => setStep("quiz")}>
                {t.weak.quiz}
              </Button>
            </div>
          </>
        )}

        {step === "quiz" && (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">
              {t.quiz.title}
            </h1>
            <p className="v2-body v2-flow-sub">{t.quiz.body}</p>
            <Field
              label={t.quiz.role}
              required
              error={qErr ? t.quiz.needRole : undefined}
            >
              <Input
                value={qRole}
                maxLength={80}
                placeholder={t.quiz.rolePlaceholder}
                onChange={(e) => {
                  setQRole(e.target.value);
                  setQErr(false);
                }}
              />
            </Field>
            <p id="cf-quiz-years" className="v2-label">
              {t.quiz.years}
            </p>
            <ChoiceList
              type="single"
              label={t.quiz.years}
              labelledBy="cf-quiz-years"
              density="compact"
              value={qYears}
              onChange={(v) => setQYears(v as QuizYears)}
              options={QUIZ_YEARS.map((y) => ({
                value: y,
                label: t.quiz.yearsOptions[y],
              }))}
            />
            <Field label={t.quiz.skills}>
              <div className="v2-cf-inline">
                <Input
                  value={qSkill}
                  maxLength={40}
                  placeholder={t.quiz.skillsPlaceholder}
                  disabled={qSkills.length >= QUIZ_SKILLS_MAX}
                  onChange={(e) => setQSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    const v = qSkill.trim();
                    if (
                      v &&
                      qSkills.length < QUIZ_SKILLS_MAX &&
                      !qSkills.includes(v)
                    )
                      setQSkills([...qSkills, v]);
                    setQSkill("");
                  }}
                />
                <Button
                  variant="secondary"
                  aria-label={t.quiz.add}
                  disabled={!qSkill.trim() || qSkills.length >= QUIZ_SKILLS_MAX}
                  onClick={() => {
                    const v = qSkill.trim();
                    if (v && !qSkills.includes(v)) setQSkills([...qSkills, v]);
                    setQSkill("");
                  }}
                >
                  <Plus aria-hidden="true" />
                </Button>
              </div>
            </Field>
            {qSkills.length > 0 && (
              <div className="v2-cf-chips">
                {qSkills.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="v2-cf-chipbtn"
                    aria-label={fillCf(t.quiz.remove, { x: s })}
                    onClick={() => setQSkills(qSkills.filter((x) => x !== s))}
                  >
                    <Chip icon={<X />}>{s}</Chip>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {step === "q" && (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">
              {from === "quiz" ? t.q.titleQuiz : t.q.title}
            </h1>
            {from === "cv" && (
              <p className="v2-meta v2-cf-reading" role="status">
                {reading ? (
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Check className="size-3.5" aria-hidden="true" />
                )}
                {reading ? t.q.reading : t.q.readingDone}
              </p>
            )}
            <p className="v2-caption v2-flow-note">{t.q.optional}</p>
            <p id="cf-q-area" className="v2-label">
              {t.q.area}
            </p>
            <ChoiceList
              type="multi"
              label={t.q.area}
              labelledBy="cf-q-area"
              density="compact"
              value={roles}
              onChange={setRoles}
              max={3}
              options={areaOptions}
            />
            {!allAreas && (
              <Button variant="link" onClick={() => setAllAreas(true)}>
                {t.q.more}
              </Button>
            )}
            <p id="cf-q-mode" className="v2-label">
              {t.q.mode}
            </p>
            <ChoiceList
              type="multi"
              label={t.q.mode}
              labelledBy="cf-q-mode"
              density="compact"
              value={modes}
              onChange={(v) => {
                const added = v.find((x) => !modes.includes(x as Mode));
                setModes(
                  added === "ANY"
                    ? ["ANY"]
                    : (v.filter((x) => x !== "ANY") as Mode[]),
                );
              }}
              options={(["REMOTE", "HYBRID", "ONSITE", "ANY"] as const).map(
                (m) => ({ value: m, label: t.q.modes[m] }),
              )}
            />
            <Field label={t.q.countries}>
              <Combobox
                value={countryText}
                onValueChange={setCountryText}
                onSelect={(o) => {
                  if (
                    !countries.includes(o.value) &&
                    countries.length < COUNTRIES_MAX
                  )
                    setCountries([...countries, o.value]);
                  setCountryText("");
                }}
                options={countryOptions.filter(
                  (o) => !countries.includes(o.value),
                )}
                filter
                max={8}
                placeholder={t.q.search}
                emptyText={t.q.searchNone}
              />
            </Field>
            {countries.length > 0 && (
              <div className="v2-cf-chips">
                {countries.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="v2-cf-chipbtn"
                    aria-label={fillCf(t.quiz.remove, { x: nameOf(c) })}
                    onClick={() =>
                      setCountries(countries.filter((x) => x !== c))
                    }
                  >
                    <Chip icon={<X />}>{nameOf(c)}</Chip>
                  </button>
                ))}
              </div>
            )}
            <Checkbox
              checked={anyRemote}
              onCheckedChange={(v) => setAnyRemote(v === true)}
              label={t.q.anyRemote}
            />
          </>
        )}

        {step === "search" && (
          <>
            <div className="v2-cf-who">
              {name.trim() && (
                <span className="v2-cf-avatar" aria-hidden="true">
                  {initials(name)}
                </span>
              )}
              <div>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className="v2-title v2-flow-q"
                >
                  {t.search.title}
                </h1>
                {summary && <p className="v2-body v2-flow-sub">{summary}</p>}
              </div>
            </div>
            {profile && profile.summary && (
              <Panel>
                <p className="v2-meta">{t.search.summaryLabel}</p>
                <p className={moreSummary ? "v2-body" : "v2-body line-clamp-2"}>
                  {profile.summary}
                </p>
                <Button
                  variant="link"
                  onClick={() => setMoreSummary((x) => !x)}
                >
                  {moreSummary ? t.search.readLess : t.search.readMore}
                </Button>
              </Panel>
            )}
            <ol className="v2-cf-steps" aria-live="polite">
              {from === "cv" && (
                <li data-state="done">
                  <Check aria-hidden="true" />
                  <span className="v2-body">{t.q.readingDone}</span>
                </li>
              )}
              <li data-state={match ? "done" : "running"}>
                {match ? (
                  <Check aria-hidden="true" />
                ) : (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                )}
                <span className="v2-body">
                  {t.search.searching}
                  {match ? (
                    <span className="v2-meta">
                      {" "}
                      ·{" "}
                      {fillCf(t.search.seen, {
                        n: seenShown,
                        company:
                          match.companies[
                            Math.min(
                              match.companies.length - 1,
                              Math.floor(
                                seenShown /
                                  Math.max(
                                    1,
                                    match.seen /
                                      Math.max(1, match.companies.length),
                                  ),
                              ),
                            )
                          ] ?? "",
                      })}
                    </span>
                  ) : (
                    <span className="v2-meta">
                      {" "}
                      · {fillCf(t.search.timer, { s: elapsed })}
                    </span>
                  )}
                </span>
              </li>
              {matchErr && <li className="v2-meta">{t.cv.errors.generic}</li>}
              {match && firstJob && (
                <li
                  data-state={
                    offer?.status === "READY"
                      ? "done"
                      : writing
                        ? "running"
                        : "pending"
                  }
                >
                  {offer?.status === "READY" ? (
                    <Check aria-hidden="true" />
                  ) : writing ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <CircleDashed aria-hidden="true" />
                  )}
                  <div className="v2-cf-offer">
                    <span className="v2-body">{t.search.message}</span>
                    {writing && (
                      <span className="v2-meta">
                        {fillCf(t.search.messageWriting, {
                          job: firstJob.title,
                        })}
                      </span>
                    )}
                    {offer?.status === "FAILED" && (
                      <span className="v2-meta">{t.search.messageFailed}</span>
                    )}
                    {later && (
                      <span className="v2-meta">{t.search.messageLater}</span>
                    )}
                    {offerRefused &&
                      !later &&
                      offerRefused !== "device_used" && (
                        <span className="v2-meta">{t.cv.errors.generic}</span>
                      )}
                    {!offerId && !later && offerRefused !== "device_used" && (
                      <>
                        <span className="v2-caption">
                          {fillCf(t.search.messageConsent, {
                            providers: p.providers,
                          })}
                        </span>
                        {p.siteKey && (
                          <Turnstile siteKey={p.siteKey} onToken={setToken} />
                        )}
                        <Button
                          variant="secondary"
                          onClick={() => void askMessage()}
                          loading={asking}
                          disabled={!!p.siteKey && !token}
                          data-testid="cv-first-ask"
                        >
                          <Sparkles aria-hidden="true" />
                          {t.search.messageAsk}
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              )}
            </ol>
            {offer?.status === "READY" && offer.highlights.length > 0 && (
              <Panel>
                <p className="v2-meta">{t.search.highlight}</p>
                <ul className="v2-flow-checks">
                  {offer.highlights.map((h) => (
                    <li key={h}>
                      <Check className="size-3.5" aria-hidden="true" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </>
        )}

        {step === "result" && match && (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">
              {match.jobs.length === 0
                ? t.result.none
                : name
                  ? fillCf(t.result.title, {
                      name: name.split(/\s+/)[0]!,
                      n: match.jobs.length,
                    })
                  : fillCf(t.result.titleNoName, { n: match.jobs.length })}
            </h1>
            {match.jobs.length === 0 && (
              <p className="v2-body v2-flow-sub">{t.result.noneBody}</p>
            )}
            <ul className="v2-cf-jobs" data-testid="cv-first-jobs">
              {match.jobs.map((j, i) => (
                <li key={j.slug}>
                  <Panel>
                    <div className="v2-cf-job">
                      {j.percent != null && (
                        <FitScore
                          score={j.percent}
                          text={fillCf(t.result.level, { p: j.percent })}
                          label={fillCf(t.result.match, { p: j.percent })}
                        />
                      )}
                      <div className="min-w-0">
                        {j.origin && (
                          <Chip tone="brand" size="sm">
                            {t.result.origin}
                          </Chip>
                        )}
                        <p className="v2-label">{j.title}</p>
                        <p className="v2-meta">
                          {j.company}
                          {j.where ? ` · ${j.where}` : ""}
                        </p>
                      </div>
                    </div>
                    {j.why.length > 0 && (
                      <div className="v2-cf-why">
                        <p className="v2-meta">{t.result.why}</p>
                        <ul className="v2-flow-checks">
                          {j.why.map((w) => (
                            <li key={w}>
                              <Check className="size-3.5" aria-hidden="true" />
                              <span>{w}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {/* Pedro 17/12: the other jobs say the message can be written in the App. */}
                    {i > 0 && (
                      <p
                        className="v2-meta v2-cf-inapp"
                        data-testid="cv-first-inapp"
                      >
                        <Sparkles aria-hidden="true" /> {t.result.inApp}
                      </p>
                    )}
                    {i === 0 && offer?.status === "READY" && (
                      <div
                        className="v2-cf-message"
                        data-testid="cv-first-message"
                      >
                        <p className="v2-meta">
                          {fillCf(t.result.messageTitle, { job: j.title })}
                        </p>
                        <p className="v2-body whitespace-pre-line">
                          {offer.message}
                        </p>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            void navigator.clipboard
                              ?.writeText(offer.message)
                              .then(() => setCopied(true));
                          }}
                        >
                          <Copy aria-hidden="true" />
                          {copied ? t.result.copied : t.result.copy}
                        </Button>
                      </div>
                    )}
                  </Panel>
                </li>
              ))}
            </ul>
            {match.count > match.jobs.length && (
              <p className="v2-meta">
                {fillCf(t.result.others, {
                  n: match.count - match.jobs.length,
                })}
              </p>
            )}
            <Button variant="link" onClick={() => setStep("q")}>
              {t.result.editAnswers}
            </Button>
          </>
        )}

        {step === "account" && (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="v2-title v2-flow-q">
              {t.account.title}
            </h1>
            <p className="v2-body v2-flow-sub">{p.auth.passwords ? t.account.bodyPw : t.account.body}</p>
            {p.auth.passwords ? (
              <RegisterFormV2
                c={p.auth.c}
                v={p.auth.v}
                locale={p.appLocale}
                legalHref={p.auth.termsHref}
                src="cv-first"
                defaults={{ name, email }}
                extra={{ cvDraft: JSON.stringify(readDraft() ?? {}) }}
                device
              />
            ) : (
              <CodeAuthForm
                c={p.auth.c}
                v={p.auth.v}
                locale={p.appLocale}
                src="cv-first"
                termsHref={p.auth.termsHref}
                privacyHref={p.auth.privacyHref}
                forgotHref={p.auth.forgotHref}
                defaultEmail={email}
                nameField={{ label: t.account.name, value: name }}
                noPassword
              />
            )}
            <Button variant="link" onClick={() => setStep("result")}>
              {t.account.back}
            </Button>
          </>
        )}
      </div>
    </FlowShell>
  );
}
