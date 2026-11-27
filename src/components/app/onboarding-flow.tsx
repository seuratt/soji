"use client";

import { FileDrop } from "./file-drop";

import { callUpload, fileTooLarge } from "@/lib/app/upload-guard";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, FileUp, Lock, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { applyProfileDraft, readCvForProfile, saveProfileSection } from "@/app/actions/app-profile";
import { firstMatches, setOnboardingStep, type FirstMatch } from "@/app/actions/app-onboarding";
import type { ProfileDraft } from "@/lib/app/profile";
import { duplicateLanguageIndex, nextFreeLanguage } from "@/lib/app/onboarding-v2";
import { LANGUAGE_LEVELS, MAX_TARGET_ROLES } from "@/lib/app/profile-schema";
import type { ONBOARDING_COPY } from "@/lib/app/copy-onboarding";
import type { PROFILE_COPY } from "@/lib/app/copy-profile";

type C = (typeof ONBOARDING_COPY)["en"];
type P = (typeof PROFILE_COPY)["en"];
type Opt = { code?: string; slug?: string; name?: string; label?: string };

/**
 * Five-step onboarding (spec §8.1, APP-060): full screen, one question per screen, sticky Back/Continue bar.
 * Every step can be skipped; progress is saved (onboardingStep) so leaving and coming back resumes where the person was.
 * Free plan: steps 1–2 work (CV read, languages saved); 3–5 show a locked card with the trial call to action.
 */
export function OnboardingFlow({
  c,
  pc,
  start,
  paid,
  locale,
  homeHref,
  billingHref,
  file,
  roles,
  fields,
  countries,
  languages,
  initial,
  aiNote = false,
}: {
  c: C;
  pc: P;
  start: number;
  paid: boolean;
  locale: string;
  homeHref: string;
  billingHref: string;
  file: { pick: string; hint: string };
  roles: { slug: string; label: string }[];
  fields: { slug: string; label: string }[];
  countries: { code: string; name: string }[];
  languages: { code: string; name: string }[];
  initial: { targetRoles: string[]; targetField: string | null; minHourlyUsd: number | null; hoursPerWeek: number | null; country: string; languages: { code: string; level: string }[] };
  /** Spec CV IA §9.4: say the AI review is Pro only (shown once the feature is on). */
  aiNote?: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState(Math.min(Math.max(start, 0), 4) + 1);
  const [pending, run] = useTransition();
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [prefs, setPrefs] = useState({ targetRoles: initial.targetRoles, targetField: initial.targetField, minHourlyUsd: initial.minHourlyUsd, hoursPerWeek: initial.hoursPerWeek });
  const [elig, setElig] = useState({ country: initial.country, languages: initial.languages });
  const [matches, setMatches] = useState<FirstMatch[] | null>(null);

  const go = (n: number) => {
    void setOnboardingStep(n - 1);
    setStep(n);
    if (n === 5 && paid && matches === null) run(async () => setMatches((await firstMatches(locale)) ?? []));
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  };
  const finish = () =>
    run(async () => {
      await setOnboardingStep(5);
      router.push(homeHref);
    });

  // UX O1: no paywall in the middle of the setup. The free plan fills in what it looks for and where it can work;
  // the 7-day offer comes at the end, on step 5, where the paid plan sees its first matches.
  const lockedStep = !paid && step === 5;
  const chip = (on: boolean) => cn("rounded-full border px-3 py-1.5 text-sm disabled:opacity-50", on ? "border-brand bg-brand-soft text-brand" : "hover:bg-muted");
  const sel = "h-11 rounded-md border bg-card px-2 text-sm";

  const nextAction = (): (() => void) => {
    if (step === 2 && draft)
      return () =>
        run(async () => {
          const r = await applyProfileDraft(draft);
          if (!r.ok) return void toast.error(pc.errors[r.error]);
          go(3);
        });
    if (step === 3)
      return () =>
        run(async () => {
          const r = await saveProfileSection("preferences", { ...prefs });
          if (!r.ok) return void toast.error(pc.errors[r.error]);
          go(4);
        });
    if (step === 4)
      return () =>
        run(async () => {
          if (duplicateLanguageIndex(elig.languages) >= 0) return void toast.error(pc.errors.invalid);
          const r = await saveProfileSection("eligibility", { country: elig.country || null, languages: elig.languages });
          if (!r.ok) return void toast.error(pc.errors[r.error]);
          go(5);
        });
    if (step === 5) return finish;
    return () => go(step + 1);
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 pt-6 pb-28">
      <header className="mb-8">
        <div className="mb-3 flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-brand-button font-bold text-white">S</span>
          <span className="font-semibold">SOJI</span>
          <span className="ml-auto text-sm text-muted-foreground">{c.stepOf.replace("{n}", String(step))}</span>
        </div>
        <ol className="grid grid-cols-5 gap-1.5" aria-label={c.stepOf.replace("{n}", String(step))}>
          {c.steps.map((label, i) => (
            <li key={label} aria-current={i + 1 === step ? "step" : undefined}>
              <span className={cn("block h-1.5 rounded-full", i + 1 <= step ? "bg-brand" : "bg-muted")} />
              <span className={cn("mt-1.5 hidden text-xs sm:block", i + 1 === step ? "font-medium text-foreground" : "text-muted-foreground")}>{label}</span>
            </li>
          ))}
        </ol>
      </header>

      <main className="flex-1">
        {lockedStep ? (
          <div className="rounded-xl border bg-card p-6 text-center">
            <span className="mx-auto grid size-11 place-items-center rounded-full bg-brand-soft text-brand">
              <Lock className="size-5" aria-hidden />
            </span>
            <h1 className="mt-4 text-xl font-semibold">{c.locked.title}</h1>
            <p className="mt-2 text-muted-foreground">{c.locked.body}</p>
            {aiNote && <p className="mt-2 text-sm text-muted-foreground">{c.locked.aiNote}</p>}
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button asChild className="h-11 bg-brand-button text-white hover:bg-brand-button/90">
                <Link href={billingHref}>{c.locked.cta}</Link>
              </Button>
              <Button variant="outline" className="h-11" onClick={finish}>
                {c.locked.later}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {step === 1 && (
              <section>
                <h1 className="text-2xl font-semibold tracking-tight">{c.s1.title}</h1>
                <p className="mt-2 text-muted-foreground">{c.s1.body}</p>
                <form
                  className="mt-6 grid gap-3 rounded-xl border border-dashed bg-card p-6"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    if (fileTooLarge(fd)) return void toast.error(pc.errors.file_too_large);
                    run(async () => {
                      const r = await callUpload(() => readCvForProfile(fd));
                      if (!r.ok) return void toast.error(pc.errors[r.error]);
                      setDraft(r.draft);
                      go(2);
                    });
                  }}
                >
                  <FileDrop label={file.pick} hint={file.hint} required className="border-0 bg-transparent" />
                  <Button type="submit" disabled={pending} className="h-11 bg-brand-button text-white hover:bg-brand-button/90">
                    {pending ? c.s1.reading : c.s1.choose}
                  </Button>
                </form>
                <p className="mt-3 text-xs text-muted-foreground">{c.s1.privacy}</p>
                <Button type="button" variant="outline" className="mt-4 h-11 w-full sm:w-auto" onClick={() => go(3)}>
                  {c.s1.noCv}
                </Button>
              </section>
            )}

            {step === 2 && (
              <section>
                <h1 className="text-2xl font-semibold tracking-tight">{c.s2.title}</h1>
                <p className="mt-2 text-muted-foreground">{c.s2.body}</p>
                <div className="mt-6 grid gap-4 rounded-xl border bg-card p-5">
                  {!draft || (draft.experiences.length === 0 && draft.skills.length === 0 && draft.languages.length === 0) ? (
                    <p className="text-muted-foreground">{c.s2.nothing}</p>
                  ) : (
                    <>
                      {draft.headline && <p className="font-medium">{draft.headline}</p>}
                      <div>
                        <p className="text-xs font-medium text-muted-foreground uppercase">{c.s2.roles}</p>
                        <ul className="mt-1.5 grid gap-1">
                          {draft.experiences.map((e, i) => (
                            <li key={i} className="flex items-baseline gap-2">
                              <Check className="size-3.5 shrink-0 text-success" aria-hidden />
                              <span>
                                {e.title}
                                {e.company && <span className="text-muted-foreground"> · {e.company}</span>}
                                {e.startDate && <span className="text-xs text-muted-foreground"> · {e.startDate}–{e.current ? "…" : (e.endDate ?? "")}</span>}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      {draft.skills.length > 0 && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase">{c.s2.skills}</p>
                          <p className="mt-1">{draft.skills.join(", ")}</p>
                        </div>
                      )}
                      {draft.languages.length > 0 && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase">{c.s2.languages}</p>
                          <p className="mt-1">{draft.languages.map((l) => `${languages.find((x) => x.code === l.code)?.name ?? l.code} (${l.level === "native" ? pc.elig.native : l.level})`).join(", ")}</p>
                        </div>
                      )}
                      {draft.confidence === "low" && <p className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">{pc.importCv.lowConfidence}</p>}
                      {!paid && <p className="text-sm text-muted-foreground">{pc.importCv.freeOnly}</p>}
                    </>
                  )}
                </div>
              </section>
            )}

            {step === 3 && (
              <section className="grid gap-5">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight">{c.s3.title}</h1>
                  <p className="mt-2 text-muted-foreground">{c.s3.body}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {roles.map((r) => {
                    const on = prefs.targetRoles.includes(r.slug);
                    return (
                      <button
                        key={r.slug}
                        type="button"
                        aria-pressed={on}
                        disabled={!on && prefs.targetRoles.length >= MAX_TARGET_ROLES}
                        onClick={() => setPrefs({ ...prefs, targetRoles: on ? prefs.targetRoles.filter((x) => x !== r.slug) : [...prefs.targetRoles, r.slug] })}
                        className={chip(on)}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="o-field">{pc.prefs.field}</Label>
                  <select id="o-field" className={sel} value={prefs.targetField ?? ""} onChange={(e) => setPrefs({ ...prefs, targetField: e.target.value || null })}>
                    <option value="">{pc.elig.countryNone}</option>
                    {fields.map((f) => (
                      <option key={f.slug} value={f.slug}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="o-rate">{pc.prefs.minRate}</Label>
                    <Input id="o-rate" className="h-11" type="number" min={0} max={1000} inputMode="numeric" value={prefs.minHourlyUsd ?? ""} onChange={(e) => setPrefs({ ...prefs, minHourlyUsd: e.target.value === "" ? null : Number(e.target.value) })} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="o-hours">{pc.prefs.hours}</Label>
                    <Input id="o-hours" className="h-11" type="number" min={1} max={80} inputMode="numeric" value={prefs.hoursPerWeek ?? ""} onChange={(e) => setPrefs({ ...prefs, hoursPerWeek: e.target.value === "" ? null : Number(e.target.value) })} />
                  </div>
                </div>
              </section>
            )}

            {step === 4 && (
              <section className="grid gap-5">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight">{c.s4.title}</h1>
                  <p className="mt-2 text-muted-foreground">{c.s4.body}</p>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="o-country">{pc.elig.country}</Label>
                  <select id="o-country" className={sel} value={elig.country} onChange={(e) => setElig({ ...elig, country: e.target.value })}>
                    <option value="">{pc.elig.countryNone}</option>
                    {countries.map((x) => (
                      <option key={x.code} value={x.code}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-2">
                  <span className="text-sm font-medium">{pc.elig.languages}</span>
                  {elig.languages.map((l, i) => (
                    <div key={i} className="flex gap-2">
                      <select aria-label={pc.elig.languages} className={cn(sel, "flex-1")} value={l.code} onChange={(e) => setElig({ ...elig, languages: elig.languages.map((x, j) => (j === i ? { ...x, code: e.target.value } : x)) })}>
                        {languages.map((x) => (
                          <option key={x.code} value={x.code}>
                            {x.name}
                          </option>
                        ))}
                      </select>
                      <select aria-label={pc.elig.level} className={sel} value={l.level} onChange={(e) => setElig({ ...elig, languages: elig.languages.map((x, j) => (j === i ? { ...x, level: e.target.value } : x)) })}>
                        {LANGUAGE_LEVELS.map((lv) => (
                          <option key={lv} value={lv}>
                            {lv === "native" ? pc.elig.native : lv}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                  <Button variant="outline" className="justify-self-start" onClick={() => {
                      const code = nextFreeLanguage(elig.languages.map((l) => l.code), languages.map((x) => x.code));
                      if (code) setElig({ ...elig, languages: [...elig.languages, { code, level: "B2" }] });
                    }}>
                    {pc.elig.addLanguage}
                  </Button>
                </div>
              </section>
            )}

            {step === 5 && (
              <section>
                <h1 className="text-2xl font-semibold tracking-tight">{c.s5.title}</h1>
                <p className="mt-2 text-muted-foreground">{c.s5.body}</p>
                <ul className="mt-6 divide-y overflow-hidden rounded-xl border bg-card">
                  {matches === null && <li className="px-5 py-8 text-center text-muted-foreground">…</li>}
                  {matches?.length === 0 && <li className="px-5 py-8 text-center text-muted-foreground">{c.s5.none}</li>}
                  {matches?.map((m) => (
                    <li key={m.slug} className="flex items-center gap-3 px-5 py-3.5">
                      <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg font-semibold tabular-nums", m.score >= 85 ? "bg-brand-soft text-brand" : "bg-muted")} aria-label={`${m.score} ${c.s5.score}`}>
                        {m.score}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{m.title}</p>
                        <p className="truncate text-xs text-muted-foreground">{m.company}</p>
                      </div>
                      <a href={`${locale === "en" ? "" : `/${locale}`}/jobs/${m.slug}`} target="_blank" rel="noreferrer" className="text-sm font-medium text-brand hover:underline">
                        {c.s5.open}
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                  <Sparkles className="size-4 text-brand" aria-hidden /> {c.s5.next}
                </p>
              </section>
            )}
          </>
        )}
      </main>

      {!lockedStep && (
        <footer className="fixed inset-x-0 bottom-0 border-t bg-card/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center gap-2">
            {step > 1 && (
              <Button variant="ghost" onClick={() => setStep(step - 1)} disabled={pending}>
                {c.back}
              </Button>
            )}
            {step < 5 && step !== 1 && (
              <Button variant="ghost" className="ml-auto" onClick={() => go(step + 1)} disabled={pending}>
                {c.skip}
              </Button>
            )}
            {step !== 1 && (
              <Button onClick={nextAction()} disabled={pending} className={cn("h-11 bg-brand-button px-6 text-white hover:bg-brand-button/90", step === 5 && "ml-auto")}>
                {step === 5 ? c.finish : step === 2 && draft ? c.s2.save : c.next}
              </Button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
