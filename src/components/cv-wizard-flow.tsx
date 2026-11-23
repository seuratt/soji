"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Check, Plus, X } from "lucide-react";
import { searchOccupations, saveWizard } from "@/app/actions/cv-flow";
import { CvHtmlPreview } from "@/components/cv-html-preview";
import { ContactFix, DatesFix, ExperienceFix, FixShell, SkillsFix, SummaryFix, type FixCtx, type FixLabels } from "@/components/cv-wizard-fix";
import type { EvidenceLabels } from "@/components/cv-evidence-cards";
import { CampaignNote, CampaignPrice, type CampaignView } from "@/components/cv-campaign";
import { Link } from "@/i18n/navigation";
import type { PdfTemplate } from "@/lib/cv/pdf";
import { countsFor, type MarketSnapshot } from "@/lib/cv/market/snapshot-core";
import type { CvStructure } from "@/lib/cv/structure";
import type { WizardRole, WizardState, WizardStep } from "@/lib/cv/wizard";
import { track } from "@/lib/track";

export type FlowScore = {
  quality: number;
  fit: number | null;
  band: "low" | "mid" | "high";
  reasons: { id: string; title: string; why: string; points: number; chip?: string }[];
  more: number;
  steps: number;
  minutes: number;
  categories: { key: string; score: number; max: number }[];
  supported: boolean;
};

export type FlowPlan = { level: 1 | 2; title: string; price: string; campaign?: CampaignView; delivery: string; base?: string; items: string[]; cta: string; href?: string; status?: string; recommended?: boolean };

export type FlowLabels = {
  score: { title: string; title2: string; outOf: string; fit: string; fitNone: string; band: Record<"low" | "mid" | "high", string>; reasons: string; more: string; plan: string; cont: string; categories: Record<string, string>; unsupported: string };
  role: { title: string; hint: string; fromCv: string; suggested: string; search: string; searchPlaceholder: string; use: string; main: string; pick: string; unsure: string; next: string; back: string; remove: string };
  where: { title: string; remote: string; country: string; countries: string; city: string; cityPlaceholder: string; language: string; languages: Record<string, string>; next: string; back: string; pick: string; hintRemote: string; hintCountry: string };
  template: { title: string; hint: string; suggested: string; use: string; next: string; back: string; names: Record<string, string> };
  confirm: { title: string; intro: string; low: string; roles: string; role: string; company: string; start: string; end: string; bullets: string; removeRole: string; addRole: string; education: string; degree: string; institution: string; year: string; skills: string; skillsHint: string; summary: string; ok: string; back: string; none: string };
  done: { title: string; body: string; cta: string };
  paywall: { title: string; choose: string; once: string; whyTitle: string; guaranteesTitle: string; guarantees: string[]; guarantee2: string; secure: string; popular: string; why1: string[] };
  fix: FixLabels;
  evidence: EvidenceLabels;
  counts: { title: string; line: string; anywhere: string; note: string; none: string; low: string };
  saving: string;
  error: string;
};

const FIELD = "mt-1 w-full rounded-xl border border-surface-border bg-paper px-3 py-2.5 text-sm text-text focus-visible:outline-2 focus-visible:outline-accent";
const PRIMARY = "inline-flex min-h-12 items-center justify-center rounded-full bg-accent-button px-8 text-base font-semibold text-white hover:opacity-90 disabled:opacity-50";
const GHOST = "inline-flex min-h-11 items-center gap-1 px-3 text-sm font-medium text-text-muted underline hover:text-text";
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
const ORDER: WizardStep[] = ["score", "role", "where", "template", "confirm", "summary", "dates", "experience", "contact", "skills", "done"];
const FIX_STEPS: WizardStep[] = ["summary", "dates", "experience", "contact", "skills"];

/**
 * The guided flow after the upload: the score, then one question per screen (role, where, layout), then a check that we read the CV right.
 * Every step is saved on the request, so closing the tab loses nothing.
 */
export function CvWizardFlow({ token, initial, suggestions, countries, score, labels, resultHref, contact, suggestedTemplate, plans, snapshot, locale }: { snapshot: MarketSnapshot | null; locale: string; plans: FlowPlan[]; token: string; initial: WizardState; suggestions: WizardRole[]; countries: { code: string; name: string }[]; score: FlowScore; labels: FlowLabels; resultHref: string; contact: string; suggestedTemplate: PdfTemplate }) {
  const [step, setStep] = useState<WizardStep>(ORDER.includes(initial.step) ? initial.step : "score");
  const [roles, setRoles] = useState<WizardRole[]>(initial.roles);
  const [where, setWhere] = useState(initial.where);
  const [language, setLanguage] = useState(initial.language);
  const [template, setTemplate] = useState<PdfTemplate>(initial.template ?? suggestedTemplate);
  const [doc, setDoc] = useState<CvStructure | null>(initial.structure);
  const [order, setOrder] = useState<string[]>(initial.order);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const idx = ORDER.indexOf(step);
  const mounted = useRef(false);

  useEffect(() => {
    if (mounted.current) window.scrollTo({ top: 0, behavior: "smooth" });
    mounted.current = true;
  }, [step]);

  const go = (next: WizardStep, patch: Partial<WizardState> = {}) => {
    setError(null);
    start(async () => {
      const r = await saveWizard(token, { step: next, ...patch }).catch(() => ({ ok: false }));
      if (!r.ok) return setError(labels.error);
      track("cv_flow_step", { step: next });
      setStep(next);
    });
  };
  const back = () => setStep(ORDER[Math.max(0, idx - 1)]);
  const ctx: FixCtx | null = doc ? { doc, setDoc, order, setOrder, roles, where, language, countryName: countries.find((c) => c.code === where.countries[0])?.name ?? "", token } : null;

  return (
    <div className={`mx-auto w-full ${FIX_STEPS.includes(step) || step === "done" ? "max-w-5xl" : "max-w-2xl"}`}>
      {step !== "score" && (
        <div className="mb-6">
          <div className="flex items-center gap-3">
            <button type="button" onClick={back} aria-label={labels.role.back} className="inline-flex size-11 items-center justify-center rounded-full text-text-muted hover:bg-white/[0.06] hover:text-text"><ArrowLeft className="size-5" aria-hidden /></button>
            <div role="progressbar" aria-valuemin={0} aria-valuemax={ORDER.length - 1} aria-valuenow={idx} className="h-2 flex-1 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-accent transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(idx / (ORDER.length - 1)) * 100}%` }} />
            </div>
          </div>
        </div>
      )}
      {error && <p role="alert" className="mb-4 text-sm text-danger">{error}</p>}
      <div key={step} className="cv-step-in">

      {step === "score" && <ScoreStep score={score} labels={labels} onNext={() => go("role")} pending={pending} />}
      {step === "role" && <RoleStep roles={roles} setRoles={setRoles} suggestions={suggestions} language={language} labels={labels} pending={pending} onNext={() => go("where", { roles })} onBack={back} />}
      {step === "where" && <WhereStep snapshot={snapshot} locale={locale} where={where} setWhere={setWhere} language={language} setLanguage={setLanguage} countries={countries} labels={labels} pending={pending} onNext={() => go("template", { where, language })} onBack={back} />}
      {step === "template" && doc && <TemplateStep doc={doc} template={template} setTemplate={setTemplate} suggested={suggestedTemplate} contact={contact} labels={labels} pending={pending} onNext={() => go("confirm", { template })} onBack={back} />}
      {step === "confirm" && doc && <ConfirmStep doc={doc} setDoc={setDoc} labels={labels} pending={pending} onNext={() => go("summary", { structure: doc, confirmed: true })} onBack={back} />}
      {FIX_STEPS.includes(step) && doc && (
        <FixShell ctx={ctx!} template={template} contactLabel={contact} labels={labels.fix}>
          {step === "summary" && <SummaryFix ctx={ctx!} labels={labels.fix.summary} />}
          {step === "dates" && <DatesFix ctx={ctx!} labels={labels.fix.dates} />}
          {step === "experience" && <ExperienceFix ctx={ctx!} labels={labels.fix.experience} ev={labels.evidence} />}
          {step === "contact" && <ContactFix ctx={ctx!} labels={labels.fix.contact} />}
          {step === "skills" && <SkillsFix ctx={ctx!} labels={labels.fix.skills} />}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => go(ORDER[idx + 1], { structure: doc, order, fixed: [...new Set([...initial.fixed, step])] })} disabled={pending} className={PRIMARY}>{labels.fix.next}</button>
            <button type="button" onClick={() => go(ORDER[idx + 1], { structure: doc, order })} disabled={pending} className={GHOST}>{labels.fix.skip}</button>
            <button type="button" onClick={() => go("done", { structure: doc, order })} disabled={pending} className={GHOST}>{labels.fix.finish}</button>
            <button type="button" onClick={back} className={GHOST}>{labels.fix.back}</button>
          </div>
        </FixShell>
      )}
      {step === "done" && <Paywall plans={plans} labels={labels} resultHref={resultHref} />}
      </div>
    </div>
  );
}

const WHY1 = ["🎁"];
const WHY_T1 = ["📄", "🎯", "📊", "🔄"];
const WHY_T2 = ["🔎", "✉️", "🌍"];
const GUARANTEE = ["🧾", "↩️", "🧑‍💼", "🔒", "🗑️"];

/** Prices on the left, why the plan is worth it on the right, the guarantees under the cards. One plan is selected; the button belongs to it. */
function Paywall({ plans, labels, resultHref }: { plans: FlowPlan[]; labels: FlowLabels; resultHref: string }) {
  const [level, setLevel] = useState<1 | 2>(plans.find((p) => p.recommended)?.level ?? 1);
  const pw = labels.paywall;
  const sel = plans.find((p) => p.level === level) ?? plans[0];
  const why: [string, string][] = [
    ...pw.why1.map((x, i): [string, string] => [WHY1[i] ?? "🎁", x]),
    ...sel.items.map((x, i): [string, string] => [(sel.level === 1 ? WHY_T1 : WHY_T2)[i] ?? "✅", sel.level === 1 ? x : `+ ${x}`]),
  ];
  const guarantees = [...pw.guarantees, ...(level === 2 ? [pw.guarantee2] : [])];
  return (
    <section className="cv-rise">
      <h1 className="font-display text-3xl font-semibold text-text sm:text-5xl">🎉 {pw.title}</h1>
      <p className="mt-3 max-w-2xl text-lg text-text-muted">{labels.done.body}</p>
      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
        <div>
          <h2 className="sr-only">{pw.choose}</h2>
          <div role="radiogroup" aria-label={pw.choose} className="grid gap-4 pt-3 sm:grid-cols-2">
            {plans.map((p, n) => {
              const on = p.level === level;
              return (
                <button
                  key={p.level}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setLevel(p.level)}
                  style={{ "--i": n } as React.CSSProperties}
                  className={`cv-rise relative flex flex-col rounded-3xl border-2 p-5 text-left transition-[transform,box-shadow,background-color,border-color] duration-300 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-accent active:scale-[0.99] ${on ? "border-accent bg-accent-soft shadow-xl shadow-accent/25" : "border-line bg-surface hover:border-accent/50"}`}
                >
                  {p.recommended && <span className="absolute -top-3 left-5 rounded-full bg-accent-button px-3 py-0.5 text-xs font-semibold text-white shadow-md">⭐ {labels.paywall.popular}</span>}
                  <span className="text-3xl" aria-hidden>{p.level === 1 ? "📄" : "🚀"}</span>
                  <span className="font-display mt-2 text-lg font-semibold text-text">{p.title}</span>
                  <span className="mt-3">
                    {p.campaign ? (<><CampaignPrice view={p.campaign} /><CampaignNote labels={p.campaign.labels} /></>) : <span className="font-display block text-4xl font-semibold text-text">{p.price}</span>}
                  </span>
                  <span className="mt-1 text-[13px] text-text-muted">{p.status ? `${p.status} · ` : ""}{pw.once}</span>
                  <span aria-hidden className={`absolute right-4 top-4 grid size-6 place-items-center rounded-full border transition-colors ${on ? "border-accent bg-accent-button text-white" : "border-line"}`}>{on && <Check className="cv-pop block size-3.5" strokeWidth={3} />}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-text-muted">{pw.guaranteesTitle}</h2>
            <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {guarantees.map((g, n) => (
                <li key={g} style={{ "--i": n } as React.CSSProperties} className="cv-rise flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-[15px] text-text">
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-lg">{level === 2 && n === guarantees.length - 1 ? "💶" : GUARANTEE[n] ?? "✅"}</span>
                  <span>{g}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[13px] text-text-muted">{pw.secure}</p>
          </div>
        </div>
        <div key={level} className="cv-step-in rounded-3xl border border-line bg-surface p-6 shadow-xl shadow-black/10 sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-text">{pw.whyTitle}</h2>
          <p className="mt-1 text-sm font-medium text-accent-strong">{sel.title}</p>
          <ul className="mt-5 grid gap-3 xl:grid-cols-2">
            {why.map(([e, it], n) => (
              <li key={it} style={{ "--i": n } as React.CSSProperties} className="cv-rise flex items-start gap-3 rounded-2xl bg-white/[0.04] p-4 text-[15px] text-text">
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/15 text-lg">{e}</span>
                <span className="pt-1">{it}</span>
              </li>
            ))}
          </ul>
          {sel.href ? (
            <a href={sel.href} onClick={() => track("cv_flow_plan", { level: sel.level })} className={`${PRIMARY} mt-7 w-full text-lg shadow-lg shadow-accent/30 transition-transform hover:-translate-y-0.5 active:scale-[0.99]`}>{sel.cta} 🙌</a>
          ) : (
            <p className="mt-7 rounded-2xl bg-white/[0.04] p-4 text-sm text-text-muted">{sel.cta}</p>
          )}
        </div>
      </div>
      <Link href={resultHref} className={`${GHOST} mt-6`}>{labels.done.cta}</Link>
    </section>
  );
}

function ScoreStep({ score, labels, onNext, pending }: { score: FlowScore; labels: FlowLabels; onNext: () => void; pending: boolean }) {
  const l = labels.score;
  const color = score.band === "high" ? "text-accent-strong" : score.band === "mid" ? "text-[color:var(--color-signal)]" : "text-red-400";
  return (
    <section>
      <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">{score.band === "high" ? l.title2 : l.title}</h1>
      <div className="mt-6 rounded-3xl bg-surface p-6">
        <div className="flex items-center gap-5">
          <div className="text-center">
            <p className={`font-display text-6xl font-semibold ${color}`}>{score.quality}</p>
            <p className="text-sm text-text-muted">{l.outOf}</p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-base text-text">{l.band[score.band]}</p>
            <p className="mt-2 text-sm text-text-muted">{l.fit}: {score.fit !== null ? <span className="font-semibold text-text">{score.fit}{l.outOf}</span> : l.fitNone}</p>
          </div>
        </div>
        {!score.supported && <p className="mt-4 text-sm text-text-muted">{l.unsupported}</p>}
        <ul className="mt-5 space-y-3 border-t border-line pt-5">
          {score.categories.map((c) => (
            <li key={c.key}>
              <div className="flex justify-between text-sm"><span className="text-text">{l.categories[c.key]}</span><span className="text-text-muted">{c.score}/{c.max}</span></div>
              <div className="mt-1 h-2 rounded-full bg-line" aria-hidden><div className="h-full rounded-full bg-accent" style={{ width: `${(c.score / c.max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      </div>
      {score.reasons.length > 0 && (
        <div className="mt-6">
          <h2 className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">{l.reasons}</h2>
          <ol className="mt-3 space-y-3">
            {score.reasons.map((r) => (
              <li key={r.id} className="rounded-2xl border border-line p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-text">{r.title}</p>
                  {r.chip && <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-xs font-semibold text-text-muted">{r.chip}</span>}
                  {r.points > 0 && <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent-strong">−{r.points}</span>}
                </div>
                <p className="mt-1 text-[15px] text-text-muted">{r.why}</p>
              </li>
            ))}
          </ol>
          {score.more > 0 && <p className="mt-3 text-sm text-text-muted">{fill(l.more, { n: score.more })}</p>}
        </div>
      )}
      <p className="mt-6 text-[15px] text-text">{fill(l.plan, { n: score.steps, min: score.minutes })}</p>
      <button type="button" onClick={onNext} disabled={pending} className={`${PRIMARY} mt-4 w-full`}>{l.cont}</button>
    </section>
  );
}

function RoleStep({ roles, setRoles, suggestions, language, labels, pending, onNext, onBack }: { roles: WizardRole[]; setRoles: (r: WizardRole[]) => void; suggestions: WizardRole[]; language: string; labels: FlowLabels; pending: boolean; onNext: () => void; onBack: () => void }) {
  const l = labels.role;
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ title: string; uri?: string }[]>([]);
  const chosen = new Set(roles.map((r) => r.title.toLowerCase()));
  const toggle = (r: WizardRole) => setRoles(chosen.has(r.title.toLowerCase()) ? roles.filter((x) => x.title.toLowerCase() !== r.title.toLowerCase()) : roles.length >= 3 ? roles : [...roles, r]);

  useEffect(() => {
    if (q.trim().length < 3) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFound([]);
      return;
    }
    let live = true;
    const t = setTimeout(async () => {
      const r = await searchOccupations(q, language).catch(() => []);
      if (live) setFound(r);
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, language]);

  const chip = (r: WizardRole) => {
    const on = chosen.has(r.title.toLowerCase());
    return (
      <button key={r.title} type="button" aria-pressed={on} onClick={() => toggle(r)} className={`min-h-11 rounded-full border px-4 text-sm font-medium ${on ? "border-accent-strong bg-accent-soft text-accent-strong" : "border-line text-text hover:bg-white/[0.04]"}`}>
        {on && <Check className="mr-1 inline size-4" aria-hidden />}{r.title}
      </button>
    );
  };
  return (
    <section>
      <h1 className="font-display text-3xl font-semibold text-text">{l.title}</h1>
      <p className="mt-2 text-text-muted">{l.hint}</p>
      {roles.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {roles.map((r, i) => (
            <li key={r.title} className="inline-flex items-center gap-2 rounded-full bg-accent-button py-1 pl-4 pr-1 text-sm font-semibold text-white">
              {r.title}{i === 0 && <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">{l.main}</span>}
              <button type="button" onClick={() => toggle(r)} aria-label={fill(l.remove, { t: r.title })} className="inline-flex size-8 items-center justify-center rounded-full hover:bg-white/20"><X className="size-4" aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      {suggestions.length > 0 && (
        <div className="mt-6">
          <h2 className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">{l.fromCv}</h2>
          <div className="mt-2 flex flex-wrap gap-2">{suggestions.map(chip)}</div>
        </div>
      )}
      <div className="mt-6">
        <label className="block text-sm font-medium text-text">
          {l.search}
          <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={60} placeholder={l.searchPlaceholder} className={FIELD} />
        </label>
        {(found.length > 0 || q.trim().length >= 3) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {found.map((f) => chip({ title: f.title, source: "esco", ...(f.uri ? { uri: f.uri } : {}) }))}
            {!found.some((f) => f.title.toLowerCase() === q.trim().toLowerCase()) && (
              <button type="button" onClick={() => { toggle({ title: q.trim(), source: "custom" }); setQ(""); }} className="inline-flex min-h-11 items-center gap-1 rounded-full border border-dashed border-line px-4 text-sm font-medium text-text hover:bg-white/[0.04]"><Plus className="size-4" aria-hidden />{fill(l.use, { q: q.trim() })}</button>
            )}
          </div>
        )}
      </div>
      {roles.length === 0 && <p className="mt-6 text-sm text-text-muted">{l.pick}</p>}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onNext} disabled={pending || roles.length === 0} className={PRIMARY}>{l.next}</button>
        <button type="button" onClick={onBack} className={GHOST}>{l.back}</button>
      </div>
    </section>
  );
}

function WhereStep({ snapshot, locale, where, setWhere, language, setLanguage, countries, labels, pending, onNext, onBack }: { snapshot: MarketSnapshot | null; locale: string; where: WizardState["where"]; setWhere: (w: WizardState["where"]) => void; language: WizardState["language"]; setLanguage: (l: WizardState["language"]) => void; countries: { code: string; name: string }[]; labels: FlowLabels; pending: boolean; onNext: () => void; onBack: () => void }) {
  const l = labels.where;
  const names = new Map(countries.map((c) => [c.code, c.name]));
  const need = where.kind === "country" && where.countries.length === 0;
  return (
    <section>
      <h1 className="font-display text-3xl font-semibold text-text">{l.title}</h1>
      <div className="mt-6 space-y-3" role="radiogroup" aria-label={l.title}>
        {(["remote", "country"] as const).map((k) => (
          <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${where.kind === k ? "border-accent-strong bg-accent-soft" : "border-line"}`}>
            <input type="radio" name="where" checked={where.kind === k} onChange={() => setWhere({ ...where, kind: k })} className="mt-1 size-5" />
            <span>
              <span className="block font-semibold text-text">{k === "remote" ? l.remote : l.country}</span>
              <span className="block text-sm text-text-muted">{k === "remote" ? l.hintRemote : l.hintCountry}</span>
            </span>
          </label>
        ))}
      </div>
      {where.kind === "country" && (
        <div className="mt-5">
          <label className="block text-sm font-medium text-text">
            {l.countries}
            <select value="" onChange={(e) => e.target.value && where.countries.length < 5 && !where.countries.includes(e.target.value) && setWhere({ ...where, countries: [...where.countries, e.target.value] })} className={FIELD}>
              <option value="">…</option>
              {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </label>
          {where.countries.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {where.countries.map((c) => (
                <li key={c} className="inline-flex items-center gap-1 rounded-full bg-accent-soft py-1 pl-3 pr-1 text-sm font-medium text-accent-strong">
                  {names.get(c) ?? c}
                  <button type="button" onClick={() => setWhere({ ...where, countries: where.countries.filter((x) => x !== c) })} aria-label={`${names.get(c) ?? c} ×`} className="inline-flex size-8 items-center justify-center rounded-full hover:bg-white/10"><X className="size-4" aria-hidden /></button>
                </li>
              ))}
            </ul>
          )}
          <label className="mt-4 block text-sm font-medium text-text">
            {l.city}
            <input value={where.city} onChange={(e) => setWhere({ ...where, city: e.target.value })} maxLength={60} placeholder={l.cityPlaceholder} className={FIELD} />
          </label>
          {need && <p className="mt-2 text-sm text-text-muted">{l.pick}</p>}
        </div>
      )}
      <CountsBox snapshot={snapshot} locale={locale} countries={where.kind === "country" ? where.countries : []} anywhere={where.kind === "remote"} names={names} labels={labels.counts} />
      <label className="mt-6 block text-sm font-medium text-text">
        {l.language}
        <select value={language} onChange={(e) => setLanguage(e.target.value as WizardState["language"])} className={FIELD}>
          {(["en", "pt", "es"] as const).map((k) => <option key={k} value={k}>{l.languages[k]}</option>)}
        </select>
      </label>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onNext} disabled={pending || need} className={PRIMARY}>{l.next}</button>
        <button type="button" onClick={onBack} className={GHOST}>{l.back}</button>
      </div>
    </section>
  );
}

function TemplateStep({ doc, template, setTemplate, suggested, contact, labels, pending, onNext, onBack }: { doc: CvStructure; template: PdfTemplate; setTemplate: (t: PdfTemplate) => void; suggested: PdfTemplate; contact: string; labels: FlowLabels; pending: boolean; onNext: () => void; onBack: () => void }) {
  const l = labels.template;
  return (
    <section>
      <h1 className="font-display text-3xl font-semibold text-text">{l.title}</h1>
      <p className="mt-2 text-text-muted">{l.hint}</p>
      <ul className="mt-6 grid gap-4 sm:grid-cols-3">
        {(["classic", "compact", "modern"] as const).map((t) => (
          <li key={t}>
            <button type="button" aria-pressed={template === t} onClick={() => setTemplate(t)} className={`block w-full rounded-2xl border-2 p-2 text-left ${template === t ? "border-accent-strong bg-accent-soft" : "border-transparent hover:bg-white/[0.04]"}`}>
              <CvHtmlPreview doc={doc} template={t} contact={contact} />
              <span className="mt-2 flex items-center justify-between px-1 text-sm font-semibold text-text">
                {l.names[t]}
                {t === suggested && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent-strong">{l.suggested}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onNext} disabled={pending} className={PRIMARY}>{l.next}</button>
        <button type="button" onClick={onBack} className={GHOST}>{l.back}</button>
      </div>
    </section>
  );
}

function ConfirmStep({ doc, setDoc, labels, pending, onNext, onBack }: { doc: CvStructure; setDoc: (d: CvStructure) => void; labels: FlowLabels; pending: boolean; onNext: () => void; onBack: () => void }) {
  const l = labels.confirm;
  const setRole = (i: number, patch: Partial<CvStructure["experience"][number]>) => setDoc({ ...doc, experience: doc.experience.map((r, k) => (k === i ? { ...r, ...patch } : r)) });
  const setEdu = (i: number, patch: Partial<CvStructure["education"][number]>) => setDoc({ ...doc, education: doc.education.map((r, k) => (k === i ? { ...r, ...patch } : r)) });
  return (
    <section>
      <h1 className="font-display text-3xl font-semibold text-text">{l.title}</h1>
      <p className="mt-2 text-text-muted">{l.intro}</p>
      {doc.confidence === "low" && <p role="note" className="mt-3 rounded-xl bg-white/[0.04] p-3 text-sm text-text">{l.low}</p>}

      <h2 className="mt-6 text-[13px] font-semibold uppercase tracking-wide text-text-muted">{l.roles}</h2>
      {doc.experience.length === 0 && <p className="mt-2 text-sm text-text-muted">{l.none}</p>}
      <ul className="mt-3 space-y-4">
        {doc.experience.map((r, i) => (
          <li key={i} className="rounded-2xl border border-line p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium text-text">{l.role}<input value={r.title} maxLength={120} onChange={(e) => setRole(i, { title: e.target.value })} className={FIELD} /></label>
              <label className="block text-sm font-medium text-text">{l.company}<input value={r.company} maxLength={120} onChange={(e) => setRole(i, { company: e.target.value })} className={FIELD} /></label>
              <label className="block text-sm font-medium text-text">{l.start}<input value={r.start} maxLength={20} onChange={(e) => setRole(i, { start: e.target.value })} className={FIELD} /></label>
              <label className="block text-sm font-medium text-text">{l.end}<input value={r.end} maxLength={20} onChange={(e) => setRole(i, { end: e.target.value })} className={FIELD} /></label>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm text-text-muted">
              <span>{fill(l.bullets, { n: r.bullets.length })}</span>
              <button type="button" onClick={() => setDoc({ ...doc, experience: doc.experience.filter((_, k) => k !== i) })} className={GHOST}>{l.removeRole}</button>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setDoc({ ...doc, experience: [...doc.experience, { title: "", company: "", start: "", end: "", bullets: [] }] })} className="mt-3 inline-flex min-h-11 items-center gap-1 rounded-full border border-dashed border-line px-4 text-sm font-medium text-text hover:bg-white/[0.04]"><Plus className="size-4" aria-hidden />{l.addRole}</button>

      {doc.education.length > 0 && (
        <>
          <h2 className="mt-8 text-[13px] font-semibold uppercase tracking-wide text-text-muted">{l.education}</h2>
          <ul className="mt-3 space-y-3">
            {doc.education.map((e, i) => (
              <li key={i} className="grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-3">
                <label className="block text-sm font-medium text-text">{l.degree}<input value={e.degree} maxLength={140} onChange={(ev) => setEdu(i, { degree: ev.target.value })} className={FIELD} /></label>
                <label className="block text-sm font-medium text-text">{l.institution}<input value={e.institution} maxLength={140} onChange={(ev) => setEdu(i, { institution: ev.target.value })} className={FIELD} /></label>
                <label className="block text-sm font-medium text-text">{l.year}<input value={e.year} maxLength={20} onChange={(ev) => setEdu(i, { year: ev.target.value })} className={FIELD} /></label>
              </li>
            ))}
          </ul>
        </>
      )}

      <label className="mt-8 block text-sm font-medium text-text">
        {l.skills}
        <textarea rows={3} value={doc.skills.join(", ")} onChange={(e) => setDoc({ ...doc, skills: e.target.value.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 40) })} className={FIELD} />
        <span className="mt-1 block text-xs font-normal text-text-muted">{l.skillsHint}</span>
      </label>
      <label className="mt-5 block text-sm font-medium text-text">
        {l.summary}
        <textarea rows={4} value={doc.summary} maxLength={700} onChange={(e) => setDoc({ ...doc, summary: e.target.value })} className={FIELD} />
      </label>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onNext} disabled={pending} className={PRIMARY}>{l.ok}</button>
        <button type="button" onClick={onBack} className={GHOST}>{l.back}</button>
      </div>
    </section>
  );
}

/** What exists today for the places the person chose, from the last count (never an estimate). Says so when there is no count, and when the kind they want is scarce. */
function CountsBox({ snapshot, locale, countries, anywhere, names, labels }: { snapshot: MarketSnapshot | null; locale: string; countries: string[]; anywhere: boolean; names: Map<string, string>; labels: FlowLabels["counts"] }) {
  const c = countsFor(snapshot, countries, anywhere);
  if (!snapshot || !c) return null;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(snapshot.updatedAt));
  const scarce = !anywhere && c.hybrid + c.onsite < 3;
  return (
    <div className="mt-5 rounded-2xl bg-white/[0.04] p-4 text-sm">
      <p className="font-semibold text-text">{labels.title}</p>
      <p className="mt-1 text-text">
        {anywhere ? fill(labels.anywhere, { remote: c.remote }) : fill(labels.line, { country: countries.map((x) => names.get(x) ?? x).join(", "), remote: c.remote, hybrid: c.hybrid, onsite: c.onsite })}
      </p>
      {scarce && <p className="mt-1 text-text-muted">{labels.low}</p>}
      <p className="mt-1 text-xs text-text-muted">{fill(labels.note, { date })}</p>
    </div>
  );
}
