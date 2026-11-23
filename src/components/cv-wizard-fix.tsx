"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, Plus, X } from "lucide-react";
import { escoSkills, scoreWizard } from "@/app/actions/cv-flow";
import { CvHtmlPreview } from "@/components/cv-html-preview";
import { buildSentence, evidenceBullets } from "@/lib/cv/evidence-fix";
import { dateChanges, dominantDateStyle, impossibleDates, summaryVariants, suggestedOrder, weakOpeningFixes, writeDate, readDate, type DateStyle, type Lang } from "@/lib/cv/fix-suggest";
import { WEAK } from "@/lib/cv/rules";
import type { PdfTemplate } from "@/lib/cv/pdf";
import type { CvStructure } from "@/lib/cv/structure";
import type { WizardState } from "@/lib/cv/wizard";
import { track } from "@/lib/track";
import type { EvidenceLabels } from "@/components/cv-evidence-cards";

export type FixLabels = {
  next: string; skip: string; finish: string; back: string; score: string; viewCv: string; closeCv: string; points: string; nothing: string;
  summary: { title: string; hint: string; use: string; own: string; keep: string; current: string; none: string; needRole: string; edit: string };
  dates: { title: string; hint: string; styleLabel: string; styles: Record<string, string>; changes: string; before: string; after: string; apply: string; applied: string; ok: string; impossible: string; orderTitle: string; orderHint: string; sections: Record<string, string>; up: string; down: string; suggested: string };
  experience: { title: string; weakTitle: string; weakHint: string; pick: string; evidenceTitle: string; evidenceHint: string; apply: string; applied: string; edit: string; more: string; none: string; truth: string };
  contact: { title: string; hint: string; email: string; phone: string; location: string; links: string; linkPlaceholder: string; add: string; remove: string; personalTitle: string; personalBody: string };
  skills: { title: string; hint: string; yours: string; suggested: string; add: string; addPlaceholder: string; none: string; remove: string };
};

const FIELD = "mt-1 w-full rounded-xl border border-surface-border bg-paper px-3 py-2.5 text-sm text-text focus-visible:outline-2 focus-visible:outline-accent";
const PRIMARY = "inline-flex min-h-12 items-center justify-center rounded-full bg-accent-button px-8 text-base font-semibold text-white hover:opacity-90 disabled:opacity-50";
const GHOST = "inline-flex min-h-11 items-center gap-1 px-3 text-sm font-medium text-text-muted underline hover:text-text";
const OPTION = "rounded-2xl border p-4 text-left";
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/** Everything the fix steps edit lives here, so each step is a small function of the working CV. */
export type FixCtx = { doc: CvStructure; setDoc: (d: CvStructure) => void; order: string[]; setOrder: (o: string[]) => void; roles: WizardState["roles"]; where: WizardState["where"]; language: Lang; countryName: string; token: string };

const allBullets = (d: CvStructure) => d.experience.flatMap((r) => r.bullets);
const replaceBullet = (d: CvStructure, from: string, to: string): CvStructure => {
  let done = false;
  return { ...d, experience: d.experience.map((r) => ({ ...r, bullets: r.bullets.map((b) => (!done && b === from ? ((done = true), to) : b)) })) };
};

/** The score and the CV on the side while the person works; on a phone the CV opens on demand. The score is the official one plus what the changes are worth. */
export function FixShell({ ctx, template, contactLabel, labels, children }: { ctx: FixCtx; template: PdfTemplate; contactLabel: string; labels: FixLabels; children: React.ReactNode }) {
  const [live, setLive] = useState<{ score: number; delta: number } | null>(null);
  const [open, setOpen] = useState(false);
  const key = JSON.stringify([ctx.doc, ctx.order]);
  useEffect(() => {
    const t = setTimeout(async () => {
      const r = await scoreWizard(ctx.token, ctx.doc, ctx.order).catch(() => null);
      if (r?.ok && r.score !== undefined && r.delta !== undefined) setLive({ score: r.score, delta: r.delta });
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ctx.token]);
  const preview = <CvHtmlPreview doc={ctx.doc} template={template} contact={contactLabel} order={ctx.order} maxBullets={5} />;
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
      <div className="min-w-0">
        <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3" role="status" aria-live="polite">
          <span className="text-sm text-text-muted">{labels.score}</span>
          <span className="font-display text-2xl font-semibold text-text">{live ? live.score : "–"}<span className="text-sm font-normal text-text-muted">/100</span>
            {live && live.delta !== 0 && <span className={`ml-2 text-sm font-semibold ${live.delta > 0 ? "text-accent-strong" : "text-red-400"}`}>{fill(labels.points, { n: live.delta > 0 ? `+${live.delta}` : live.delta })}</span>}
          </span>
          <button type="button" onClick={() => setOpen(true)} className="min-h-11 rounded-full border border-line px-4 text-sm font-medium text-text hover:bg-white/[0.04] lg:hidden">{labels.viewCv}</button>
        </div>
        {children}
      </div>
      <aside className="mt-8 hidden lg:sticky lg:top-24 lg:mt-0 lg:block lg:self-start">{preview}</aside>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={labels.viewCv} className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-4 lg:hidden">
          <div className="mx-auto max-w-md">
            <button type="button" onClick={() => setOpen(false)} className="mb-3 inline-flex min-h-11 items-center gap-1 rounded-full bg-surface px-4 text-sm font-semibold text-text"><X className="size-4" aria-hidden />{labels.closeCv}</button>
            {preview}
          </div>
        </div>
      )}
    </div>
  );
}

export function SummaryFix({ ctx, labels }: { ctx: FixCtx; labels: FixLabels["summary"] }) {
  const role = ctx.roles[0]?.title ?? "";
  const variants = useMemo(() => summaryVariants(ctx.doc, { role, lang: ctx.language, remote: ctx.where.kind === "remote", countryName: ctx.countryName }), [ctx.doc, role, ctx.language, ctx.where.kind, ctx.countryName]);
  const [own, setOwn] = useState(false);
  return (
    <section>
      <h1 className="font-display text-3xl font-semibold text-text">{labels.title}</h1>
      <p className="mt-2 text-text-muted">{labels.hint}</p>
      {ctx.doc.summary ? (
        <div className="mt-5 rounded-2xl border border-line p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{labels.current}</p>
          <p className="mt-1 text-[15px] text-text">{ctx.doc.summary}</p>
        </div>
      ) : (
        <p className="mt-5 text-sm text-text-muted">{labels.none}</p>
      )}
      {variants.length === 0 && <p className="mt-4 text-sm text-text-muted">{labels.needRole}</p>}
      <ul className="mt-4 space-y-3">
        {variants.map((v) => {
          const on = ctx.doc.summary === v;
          return (
            <li key={v} className={`${OPTION} ${on ? "border-accent-strong bg-accent-soft" : "border-line"}`}>
              <p className="text-[15px] text-text">{v}</p>
              <button type="button" disabled={on} onClick={() => { ctx.setDoc({ ...ctx.doc, summary: v }); track("cv_fix_summary"); }} className="mt-3 inline-flex min-h-11 items-center gap-1 rounded-full border border-line px-4 text-sm font-semibold text-text hover:bg-white/[0.04] disabled:border-accent-strong disabled:text-accent-strong">
                {on && <Check className="size-4" aria-hidden />}{labels.use}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={() => setOwn(!own)} className={`${GHOST} mt-3`}>{labels.own}</button>
      {own && <label className="mt-2 block text-sm font-medium text-text">{labels.edit}<textarea rows={4} maxLength={700} value={ctx.doc.summary} onChange={(e) => ctx.setDoc({ ...ctx.doc, summary: e.target.value })} className={FIELD} /></label>}
    </section>
  );
}

export function DatesFix({ ctx, labels }: { ctx: FixCtx; labels: FixLabels["dates"] }) {
  const [style, setStyle] = useState<DateStyle>(() => dominantDateStyle(ctx.doc));
  const changes = useMemo(() => dateChanges(ctx.doc, style, ctx.language), [ctx.doc, style, ctx.language]);
  const bad = impossibleDates(ctx.doc);
  const suggested = suggestedOrder(ctx.doc);
  const order = ctx.order.length ? [...ctx.order, ...suggested.filter((k) => !ctx.order.includes(k))] : suggested;
  const apply = () => {
    const next = { ...ctx.doc, experience: ctx.doc.experience.map((r) => ({ ...r, start: writeDate(readDate(r.start), style, ctx.language) || r.start, end: writeDate(readDate(r.end), style, ctx.language) || r.end })) };
    ctx.setDoc(next);
    track("cv_fix_dates");
  };
  const move = (i: number, d: -1 | 1) => {
    const o = [...order];
    const j = i + d;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
    ctx.setOrder(o);
  };
  return (
    <section>
      <h1 className="font-display text-3xl font-semibold text-text">{labels.title}</h1>
      <p className="mt-2 text-text-muted">{labels.hint}</p>
      <div className="mt-5 rounded-2xl border border-line p-4">
        <label className="block text-sm font-medium text-text">{labels.styleLabel}
          <select value={style} onChange={(e) => setStyle(e.target.value as DateStyle)} className={FIELD}>
            {(["month-year", "year"] as const).map((k) => <option key={k} value={k}>{labels.styles[k]}</option>)}
          </select>
        </label>
        {changes.length === 0 ? <p className="mt-3 text-sm text-text-muted">{labels.ok}</p> : (
          <>
            <p className="mt-3 text-sm font-medium text-text">{fill(labels.changes, { n: changes.length })}</p>
            <ul className="mt-2 space-y-1 text-sm text-text-muted">
              {changes.slice(0, 6).map((c, i) => <li key={i}>{c.from} → <span className="font-semibold text-text">{c.to}</span></li>)}
            </ul>
            <button type="button" onClick={apply} className="mt-3 inline-flex min-h-11 items-center rounded-full bg-accent-button px-5 text-sm font-semibold text-white hover:opacity-90">{labels.apply}</button>
          </>
        )}
        {bad.length > 0 && <p role="note" className="mt-3 text-sm text-text">{fill(labels.impossible, { roles: bad.map((i) => ctx.doc.experience[i].title || `#${i + 1}`).join(", ") })}</p>}
      </div>
      <h2 className="mt-8 text-[13px] font-semibold uppercase tracking-wide text-text-muted">{labels.orderTitle}</h2>
      <p className="mt-1 text-sm text-text-muted">{labels.orderHint}</p>
      <ol className="mt-3 space-y-2">
        {order.map((k, i) => (
          <li key={k} className="flex items-center gap-2 rounded-xl border border-line px-4 py-2">
            <span className="flex-1 text-[15px] text-text">{labels.sections[k] ?? k}</span>
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`${labels.up}: ${labels.sections[k]}`} className="inline-flex size-11 items-center justify-center rounded-full hover:bg-white/[0.06] disabled:opacity-30"><ArrowUp className="size-4" aria-hidden /></button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === order.length - 1} aria-label={`${labels.down}: ${labels.sections[k]}`} className="inline-flex size-11 items-center justify-center rounded-full hover:bg-white/[0.06] disabled:opacity-30"><ArrowDown className="size-4" aria-hidden /></button>
          </li>
        ))}
      </ol>
      <button type="button" onClick={() => ctx.setOrder(suggested)} className={`${GHOST} mt-2`}>{labels.suggested}</button>
    </section>
  );
}

type EvCard = { kind: "volume" | "change"; n: string; unit: string; per: "total" | "day" | "week" | "month" | "year"; approx: boolean; direction: "reduce" | "increase"; measure: string };
const blank = (): EvCard => ({ kind: "volume", n: "", unit: "", per: "month", approx: false, direction: "reduce", measure: "" });

export function ExperienceFix({ ctx, labels, ev }: { ctx: FixCtx; labels: FixLabels["experience"]; ev: EvidenceLabels }) {
  const bullets = allBullets(ctx.doc);
  const weak = bullets.filter((b) => WEAK.test(b)).map((b) => ({ b, fixes: weakOpeningFixes(b, ctx.language) })).slice(0, 5);
  const [seenEvidence] = useState(() => evidenceBullets(allBullets(ctx.doc), 5));
  const [cards, setCards] = useState<Record<string, EvCard>>({});
  const [edit, setEdit] = useState<string | null>(null);
  const [applied, setApplied] = useState<Set<string>>(new Set());
  const total = evidenceBullets(bullets, 99).length;
  const shown = seenEvidence.filter((b) => bullets.includes(b) || applied.has(b));
  const card = (b: string) => cards[b] ?? blank();
  const set = (b: string, patch: Partial<EvCard>) => setCards({ ...cards, [b]: { ...card(b), ...patch } });
  const apply = (b: string) => {
    const c = card(b);
    const s = buildSentence({ bullet: b, kind: c.kind, n: c.n, unit: c.unit, per: c.per, approx: c.approx, direction: c.direction, measure: c.measure }, ctx.language);
    if (!s) return;
    ctx.setDoc(replaceBullet(ctx.doc, b, s));
    setApplied(new Set(applied).add(b));
    track("cv_fix_evidence");
  };
  return (
    <section>
      <h1 className="font-display text-3xl font-semibold text-text">{labels.title}</h1>
      {weak.length > 0 && (
        <div className="mt-6">
          <h2 className="font-semibold text-text">{labels.weakTitle}</h2>
          <p className="mt-1 text-sm text-text-muted">{labels.weakHint}</p>
          <ul className="mt-3 space-y-4">
            {weak.map(({ b, fixes }) => (
              <li key={b} className="rounded-2xl border border-line p-4">
                <p lang={ctx.language} className="rounded-xl bg-white/[0.04] p-3 text-[15px] text-text">{b}</p>
                <div className="mt-3 space-y-2">
                  {fixes.map((f) => (
                    <button key={f} type="button" onClick={() => { ctx.setDoc(replaceBullet(ctx.doc, b, f)); track("cv_fix_opening"); }} className="block w-full rounded-xl border border-line p-3 text-left text-[15px] text-text hover:bg-white/[0.04]">
                      <span className="text-xs font-semibold uppercase tracking-wide text-accent-strong">{labels.pick}</span><br />{f}
                    </button>
                  ))}
                  <button type="button" onClick={() => setEdit(edit === b ? null : b)} className={GHOST}>{labels.edit}</button>
                  {edit === b && <textarea rows={3} maxLength={400} defaultValue={b} onBlur={(e) => e.target.value.trim() && ctx.setDoc(replaceBullet(ctx.doc, b, e.target.value.trim()))} className={FIELD} />}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-8">
        <h2 className="font-semibold text-text">{labels.evidenceTitle}</h2>
        <p className="mt-1 text-sm text-text-muted">{labels.evidenceHint}</p>
        {shown.length === 0 && <p className="mt-3 text-sm text-text-muted">{labels.none}</p>}
        <ul className="mt-3 space-y-4">
          {shown.map((b) => {
            const c = card(b);
            const done = applied.has(b);
            const ready = !!buildSentence({ bullet: b, kind: c.kind, n: c.n, unit: c.unit, per: c.per, approx: c.approx, direction: c.direction, measure: c.measure }, ctx.language);
            return (
              <li key={b} className="rounded-2xl border border-line p-4">
                <p lang={ctx.language} className="rounded-xl bg-white/[0.04] p-3 text-[15px] text-text">{b}</p>
                {done ? (
                  <p role="status" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent-strong"><Check className="size-4" aria-hidden />{labels.applied}</p>
                ) : (
                  <>
                    <div role="group" className="mt-3 flex flex-wrap gap-2">
                      {(["volume", "change"] as const).map((k) => (
                        <button key={k} type="button" aria-pressed={c.kind === k} onClick={() => set(b, { kind: k })} className={`min-h-11 rounded-full border px-4 text-sm font-medium ${c.kind === k ? "border-accent-strong bg-accent-soft text-accent-strong" : "border-line text-text hover:bg-white/[0.04]"}`}>{k === "volume" ? ev.kindVolume : ev.kindChange}</button>
                      ))}
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                      {c.kind === "change" && (
                        <>
                          <label className="block text-sm font-medium text-text"><span className="sr-only">{ev.direction.reduce}</span>
                            <select value={c.direction} onChange={(e) => set(b, { direction: e.target.value as EvCard["direction"] })} className={FIELD}>
                              <option value="reduce">{ev.direction.reduce}</option><option value="increase">{ev.direction.increase}</option>
                            </select>
                          </label>
                          <label className="block text-sm font-medium text-text">{ev.measure}<input value={c.measure} maxLength={40} onChange={(e) => set(b, { measure: e.target.value })} className={FIELD} /><span className="mt-1 block text-xs font-normal text-text-muted">{ev.measureHint}</span></label>
                        </>
                      )}
                      <label className="block text-sm font-medium text-text">{ev.number}<input inputMode="decimal" value={c.n} maxLength={12} onChange={(e) => set(b, { n: e.target.value })} className={FIELD} /></label>
                      {c.kind === "volume" && (
                        <>
                          <label className="block text-sm font-medium text-text">{ev.unit}<input value={c.unit} maxLength={40} onChange={(e) => set(b, { unit: e.target.value })} className={FIELD} /><span className="mt-1 block text-xs font-normal text-text-muted">{ev.unitHint}</span></label>
                          <label className="block text-sm font-medium text-text"><span className="sr-only">{ev.per.total}</span>
                            <select value={c.per} onChange={(e) => set(b, { per: e.target.value as EvCard["per"] })} className={`${FIELD} sm:mt-6`}>
                              {(["total", "day", "week", "month", "year"] as const).map((k) => <option key={k} value={k}>{ev.per[k]}</option>)}
                            </select>
                          </label>
                        </>
                      )}
                    </div>
                    <label className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm text-text"><input type="checkbox" checked={c.approx} onChange={(e) => set(b, { approx: e.target.checked })} className="size-4" />{ev.approx}</label>
                    <div><button type="button" onClick={() => apply(b)} disabled={!ready} className="mt-1 inline-flex min-h-11 items-center rounded-full bg-accent-button px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">{labels.apply}</button></div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-sm text-text-muted">{labels.truth}</p>
        {total - shown.filter((b) => bullets.includes(b)).length > 0 && <p className="mt-2 text-[15px] text-text">{fill(labels.more, { n: Math.max(0, total - shown.filter((b) => bullets.includes(b)).length) })}</p>}
      </div>
    </section>
  );
}

export function ContactFix({ ctx, labels }: { ctx: FixCtx; labels: FixLabels["contact"] }) {
  const c = ctx.doc.contact;
  const set = (patch: Partial<CvStructure["contact"]>) => ctx.setDoc({ ...ctx.doc, contact: { ...c, ...patch } });
  const [link, setLink] = useState("");
  const addLink = () => {
    const v = link.trim().replace(/^https?:\/\//i, "");
    if (v.includes(".") && v.length <= 200 && c.links.length < 6 && !c.links.includes(v)) set({ links: [...c.links, v] });
    setLink("");
  };
  return (
    <section>
      <h1 className="font-display text-3xl font-semibold text-text">{labels.title}</h1>
      <p className="mt-2 text-text-muted">{labels.hint}</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-text">{labels.email}<input type="email" value={c.email} maxLength={120} onChange={(e) => set({ email: e.target.value })} className={FIELD} /></label>
        <label className="block text-sm font-medium text-text">{labels.phone}<input type="tel" value={c.phone} maxLength={30} onChange={(e) => set({ phone: e.target.value })} className={FIELD} /></label>
        <label className="block text-sm font-medium text-text sm:col-span-2">{labels.location}<input value={c.location} maxLength={80} onChange={(e) => set({ location: e.target.value })} className={FIELD} /></label>
      </div>
      <h2 className="mt-6 text-sm font-medium text-text">{labels.links}</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {c.links.map((l) => (
          <li key={l} className="inline-flex items-center gap-1 rounded-full bg-accent-soft py-1 pl-3 pr-1 text-sm text-accent-strong">{l}<button type="button" onClick={() => set({ links: c.links.filter((x) => x !== l) })} aria-label={`${labels.remove}: ${l}`} className="inline-flex size-8 items-center justify-center rounded-full hover:bg-white/10"><X className="size-4" aria-hidden /></button></li>
        ))}
      </ul>
      <div className="mt-2 flex gap-2">
        <input value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addLink())} placeholder={labels.linkPlaceholder} aria-label={labels.links} className={`${FIELD} mt-0`} />
        <button type="button" onClick={addLink} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-line px-4 text-sm font-semibold text-text hover:bg-white/[0.04]"><Plus className="size-4" aria-hidden />{labels.add}</button>
      </div>
      <div className="mt-6 rounded-2xl bg-white/[0.04] p-4">
        <p className="font-semibold text-text">{labels.personalTitle}</p>
        <p className="mt-1 text-sm text-text-muted">{labels.personalBody}</p>
      </div>
    </section>
  );
}

export function SkillsFix({ ctx, labels }: { ctx: FixCtx; labels: FixLabels["skills"] }) {
  const [suggested, setSuggested] = useState<string[]>([]);
  const [add, setAdd] = useState("");
  const have = new Set(ctx.doc.skills.map((s) => s.toLowerCase()));
  useEffect(() => {
    let live = true;
    escoSkills(ctx.token).then((s) => live && setSuggested(s)).catch(() => {});
    return () => {
      live = false;
    };
  }, [ctx.token]);
  const put = (s: string) => {
    const v = s.trim().slice(0, 50);
    if (v && !have.has(v.toLowerCase()) && ctx.doc.skills.length < 40) ctx.setDoc({ ...ctx.doc, skills: [...ctx.doc.skills, v] });
  };
  return (
    <section>
      <h1 className="font-display text-3xl font-semibold text-text">{labels.title}</h1>
      <p className="mt-2 text-text-muted">{labels.hint}</p>
      <h2 className="mt-5 text-[13px] font-semibold uppercase tracking-wide text-text-muted">{labels.yours}</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {ctx.doc.skills.map((s) => (
          <li key={s} className="inline-flex items-center gap-1 rounded-full border border-line py-1 pl-3 pr-1 text-sm text-text">{s}<button type="button" onClick={() => ctx.setDoc({ ...ctx.doc, skills: ctx.doc.skills.filter((x) => x !== s) })} aria-label={fill(labels.remove, { t: s })} className="inline-flex size-8 items-center justify-center rounded-full hover:bg-white/10"><X className="size-4" aria-hidden /></button></li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <input value={add} onChange={(e) => setAdd(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), put(add), setAdd(""))} placeholder={labels.addPlaceholder} aria-label={labels.addPlaceholder} maxLength={50} className={`${FIELD} mt-0`} />
        <button type="button" onClick={() => { put(add); setAdd(""); }} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-line px-4 text-sm font-semibold text-text hover:bg-white/[0.04]"><Plus className="size-4" aria-hidden />{labels.add}</button>
      </div>
      <h2 className="mt-6 text-[13px] font-semibold uppercase tracking-wide text-text-muted">{fill(labels.suggested, { role: ctx.roles[0]?.title ?? "" })}</h2>
      {suggested.filter((s) => !have.has(s.toLowerCase())).length === 0 ? <p className="mt-2 text-sm text-text-muted">{labels.none}</p> : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {suggested.filter((s) => !have.has(s.toLowerCase())).map((s) => (
            <li key={s}><button type="button" onClick={() => put(s)} className="inline-flex min-h-11 items-center gap-1 rounded-full border border-dashed border-line px-4 text-sm font-medium text-text hover:bg-white/[0.04]"><Plus className="size-4" aria-hidden />{s}</button></li>
          ))}
        </ul>
      )}
    </section>
  );
}
