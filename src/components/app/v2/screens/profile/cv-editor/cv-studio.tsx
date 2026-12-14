"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Check, ChevronDown, CircleAlert, Download, Plus, Sparkles, X } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input, Textarea, focusFirstInvalid } from "@/components/app/v2/ui/field";
import { ProgressRing } from "@/components/app/v2/ui/progress-ring";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/app/v2/ui/sheet";
import { CV_DOC_LIMITS as L } from "@/lib/cv/cv-limits";
import { CV_ACCENTS, CV_SECTION_LABELS, CV_TEMPLATES, CV_TEMPLATE_META, isCvDocLocale, type CvAccent, type CvSectionKey } from "@/lib/cv/cv-options";
import { docToText, type Contact } from "@/lib/cv/render";
import { previewBlocks } from "@/lib/app/cv-editor-v2";
import {
  STUDIO_LIMITS as S,
  STUDIO_SECTIONS,
  blankEdu,
  blankLang,
  blankRole,
  blankText,
  moveAt,
  sectionOfField,
  studioInput,
  studioKey,
  studioStateFrom,
  validateStudio,
  type StudioError,
  type StudioErrors,
  type StudioInput,
  type StudioSection,
  type StudioState,
} from "@/lib/app/cv-studio";
import type { VersionRow } from "@/lib/app/cv-rows";
import type { CV_COPY } from "@/lib/app/copy-cv";
import type { StudioCopy } from "@/lib/app/copy-cv-studio";
import type { StudioCheck } from "@/app/actions/app-cv";
import { CvPaper } from "./cv-editor";

type C = (typeof CV_COPY)["en"];
export type StudioSaveResult = { ok: true } | { ok: false; error: string };
type Tab = "write" | "design" | "check";
type CheckState = { status: "idle" | "checking" | "done" | "failed"; result?: StudioCheck };

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

/**
 * CV Studio (Pedro 2026-12-14, JobLime-style): replaces the step editor. A wide Sheet with three tabs on the left —
 * Escrever (every part of the CV, the person's own contact block included), Design (model and section order) and
 * Verificar (the CV Review rule engine on the unsaved draft, live, with "Corrigir" opening the section where the issue
 * is fixed) — and the page on the right, as a person sees it or as a parser reads it (`docToText`, the same text the
 * TXT export gives). Below 1200 px the page is a toggle.
 *
 * - Everything is editable (poll 14/12 "Pode editar tudo"): the server no longer checks sameFacts.
 * - Validation mirrors the server schema (cv-studio.ts); saving jumps to the first field with an error.
 * - Closing with changes asks through `onDiscardRequest` (the list's AlertDialog); the list keeps the draft (`onDraft`).
 * - The check never stores anything and never calls an AI; it runs 700 ms after the last keystroke.
 */
export function CvStudio({
  v,
  c,
  s: copy,
  locale,
  onClose,
  onSave,
  onCheck,
  onDiscardRequest,
  initial,
  onDraft,
  fallbackContact,
  pdfHref,
  gate,
  onImprove,
}: {
  v: Pick<VersionRow, "label" | "doc" | "template" | "sectionOrder" | "contact" | "accent" | "locale">;
  c: C;
  s: StudioCopy;
  locale: string;
  onClose: () => void;
  onSave: (input: StudioInput) => Promise<StudioSaveResult>;
  onCheck: (draft: { doc: StudioInput["doc"]; contact: Contact }) => Promise<({ ok: true } & StudioCheck) | { ok: false; error: string }>;
  onDiscardRequest: (discard: () => void) => void;
  initial: StudioState | null;
  onDraft: (state: StudioState | null) => void;
  fallbackContact: Contact;
  pdfHref: string;
  /**
   * Public mode (/cv-review/editor, Pedro 14/12): no Sheet, nothing saved on the server. Saving and the PDF ask for a
   * free account (`onNeedAccount` keeps the draft and sends the person to sign up); the check shows the score and the
   * first 3 issues, the rest is counted (`hidden`) and unlocked in the App.
   */
  /** "Melhorar com IA": opens the App's AI review for this saved CV (credits, consent and checks as in the list). */
  onImprove?: () => void;
  gate?: { title: string; sub: string; saveLabel: string; footNote: string; lockedTitle: string; lockedCta: string; headEnd?: React.ReactNode; /** Every change (public mode keeps the draft in the browser). */ onChange?: (input: StudioInput) => void; onNeedAccount: (why: "save" | "pdf" | "check", input: StudioInput) => void };
}) {
  const [st, setSt] = React.useState<StudioState>(() => initial ?? studioStateFrom(v, fallbackContact));
  const [dirty, setDirty] = React.useState(!!initial);
  const [tab, setTab] = React.useState<Tab>("write");
  const [open, setOpen] = React.useState<StudioSection>("personal");
  const [pageView, setPageView] = React.useState<"person" | "parser">("person");
  const [showPage, setShowPage] = React.useState<"edit" | "page">("edit");
  const [errors, setErrors] = React.useState<StudioErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [newSkill, setNewSkill] = React.useState("");
  const [live, setLive] = React.useState("");
  const [check, setCheck] = React.useState<CheckState>({ status: "idle" });
  const pendingFocus = React.useRef<string | null>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);

  const input = React.useMemo(() => studioInput(st), [st]);
  const labels = CV_SECTION_LABELS[isCvDocLocale(v.locale) ? v.locale : "en"];
  const liveErrors = React.useMemo(() => validateStudio(st), [st]);
  const key = JSON.stringify(input);

  const update = (fn: (x: StudioState) => StudioState, clear?: string[]) => {
    setDirty(true);
    setFormError(null);
    setSt(fn);
    if (clear?.length) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !clear.includes(k))));
  };

  // The unsaved state goes to the list so the browser back button keeps it.
  React.useEffect(() => {
    gate?.onChange?.(input);
    onDraft(dirty ? st : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key covers the state
  }, [key, dirty]);

  // Live check: 700 ms after the last change, only when the draft passes the schema limits; stale answers are dropped.
  const seq = React.useRef(0);
  React.useEffect(() => {
    if (Object.keys(liveErrors).length) return;
    const n = ++seq.current;
    const h = setTimeout(() => {
      setCheck((x) => ({ ...x, status: "checking" }));
      onCheck({ doc: input.doc, contact: input.contact })
        .then((r) => {
          if (n !== seq.current) return;
          setCheck(r.ok ? { status: "done", result: r } : (x) => ({ ...x, status: "failed" }));
        })
        .catch(() => n === seq.current && setCheck((x) => ({ ...x, status: "failed" })));
    }, 700);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key covers the input
  }, [key]);

  React.useEffect(() => {
    const id = pendingFocus.current;
    if (!id) return;
    pendingFocus.current = null;
    const el = document.getElementById(id);
    if (el) focusFirstInvalid(el);
  }, [open, tab, errors]);

  const msg = (e: StudioError | undefined) =>
    !e ? undefined : e.key === "required" ? copy.errors.required : e.key === "email" ? copy.errors.email : fill(e.key === "tooLong" ? copy.errors.tooLong : copy.errors.tooMany, { n: e.n ?? 0 });
  const err = (id: string) => msg(errors[id] ?? (dirty ? liveErrors[id] : undefined));

  const close = () => (dirty ? onDiscardRequest(onClose) : onClose());
  const openSection = (sec: StudioSection, focusId?: string) => {
    setTab("write");
    setShowPage("edit");
    setOpen(sec);
    if (focusId) pendingFocus.current = focusId;
    requestAnimationFrame(() => document.getElementById(`studio-sec-${sec}`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };

  const save = async () => {
    const found = validateStudio(st);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      setFormError(copy.errors.fix);
      openSection(sectionOfField(first), first);
      return;
    }
    setSaving(true);
    const r = await onSave(input).catch(() => ({ ok: false as const, error: "network" }));
    setSaving(false);
    if (!r.ok) setFormError(r.error in c.errors ? c.errors[r.error as keyof C["errors"]] : copy.errors.invalid);
    else setDirty(false);
  };

  const say = (m: string) => {
    setLive("");
    requestAnimationFrame(() => setLive(m));
  };
  const moved = (to: number, total: number) => say(fill(copy.moved, { n: to + 1, total }));

  /** Up / down / remove for one item of a list. */
  const Tools = ({ i, n, name, onMove, onRemove }: { i: number; n: number; name: string; onMove: (d: -1 | 1) => void; onRemove: () => void }) => (
    <div className="v2-studio-tools">
      <Button variant="icon" aria-label={`${copy.moveUp}: ${name}`} disabled={i === 0} onClick={() => (onMove(-1), moved(i - 1, n))}>
        <ArrowUp aria-hidden="true" />
      </Button>
      <Button variant="icon" aria-label={`${copy.moveDown}: ${name}`} disabled={i === n - 1} onClick={() => (onMove(1), moved(i + 1, n))}>
        <ArrowDown aria-hidden="true" />
      </Button>
      <Button variant="icon" aria-label={`${copy.remove}: ${name}`} onClick={() => (onRemove(), say(copy.removed))}>
        <X aria-hidden="true" />
      </Button>
    </div>
  );

  const count = (sec: StudioSection) =>
    sec === "experience" ? st.roles.length : sec === "education" ? st.education.length : sec === "skills" ? st.skills.length : sec === "languages" ? st.languages.length : sec === "certifications" ? st.certifications.length : sec === "links" ? st.links.length : null;
  const issuesIn = (sec: StudioSection) => (check.result?.findings ?? []).filter((f) => f.section === sec).length;
  const hasError = (sec: StudioSection) => Object.keys({ ...errors, ...(dirty ? liveErrors : {}) }).some((id) => sectionOfField(id) === sec);

  const setRole = (i: number, fn: (r: StudioState["roles"][number]) => StudioState["roles"][number], clear?: string[]) => update((x) => ({ ...x, roles: x.roles.map((r, j) => (j === i ? fn(r) : r)) }), clear);
  const addSkill = () => {
    const t = newSkill.trim();
    if (!t || st.skills.some((x) => x.text.trim().toLowerCase() === t.toLowerCase())) return;
    update((x) => ({ ...x, skills: [...x.skills, { key: studioKey(), text: t.slice(0, L.skillLength) }] }), ["cv-skills"]);
    setNewSkill("");
  };

  const sectionBody = (sec: StudioSection) => {
    switch (sec) {
      case "personal":
        return (
          <div className="v2-studio-grid">
            <Field id="cv-name" label={copy.fields.name} error={err("cv-name")}>
              <Input autoComplete="name" value={st.contact.name} onChange={(e) => update((x) => ({ ...x, contact: { ...x.contact, name: e.target.value } }), ["cv-name"])} />
            </Field>
            <Field id="cv-email" label={copy.fields.email} error={err("cv-email")}>
              <Input type="email" autoComplete="email" value={st.contact.email} onChange={(e) => update((x) => ({ ...x, contact: { ...x.contact, email: e.target.value } }), ["cv-email"])} />
            </Field>
            <Field id="cv-phone" label={copy.fields.phone} error={err("cv-phone")}>
              <Input type="tel" autoComplete="tel" value={st.contact.phone} onChange={(e) => update((x) => ({ ...x, contact: { ...x.contact, phone: e.target.value } }), ["cv-phone"])} />
            </Field>
            <Field id="cv-location" label={copy.fields.location} error={err("cv-location")}>
              <Input value={st.contact.location} onChange={(e) => update((x) => ({ ...x, contact: { ...x.contact, location: e.target.value } }), ["cv-location"])} />
            </Field>
            <Field id="cv-label" label={copy.fields.label} hint={copy.fields.labelHint} error={err("cv-label")} required className="v2-studio-wide">
              <Input value={st.label} onChange={(e) => update((x) => ({ ...x, label: e.target.value }), ["cv-label"])} />
            </Field>
          </div>
        );
      case "summary":
        return (
          <div className="flex flex-col gap-4">
            <Field id="cv-headline" label={copy.fields.headline} hint={`${st.headline.length}/${L.headline}`} error={err("cv-headline")}>
              <Input value={st.headline} onChange={(e) => update((x) => ({ ...x, headline: e.target.value }), ["cv-headline"])} />
            </Field>
            <Field id="cv-summary" label={copy.fields.summary} hint={`${st.summary.length}/${L.summary}`} error={err("cv-summary")}>
              <Textarea rows={5} value={st.summary} onChange={(e) => update((x) => ({ ...x, summary: e.target.value }), ["cv-summary"])} />
            </Field>
          </div>
        );
      case "experience":
        return (
          <div className="flex flex-col gap-4">
            {st.roles.map((r, i) => {
              const name = [r.title, r.company].filter(Boolean).join(" · ") || fill(copy.roleN, { n: i + 1 });
              return (
                <div key={r.key} className="v2-studio-card">
                  <div className="v2-studio-card-h">
                    <h4 className="v2-label">{name}</h4>
                    <Tools
                      i={i}
                      n={st.roles.length}
                      name={name}
                      onMove={(d) => update((x) => ({ ...x, roles: moveAt(x.roles, i, d) }))}
                      onRemove={() => update((x) => ({ ...x, roles: x.roles.filter((_, j) => j !== i) }), ["cv-roles"])}
                    />
                  </div>
                  <div className="v2-studio-grid">
                    <Field id={`cv-role-${i}-title`} label={copy.fields.role} error={err(`cv-role-${i}-title`)}>
                      <Input value={r.title} onChange={(e) => setRole(i, (y) => ({ ...y, title: e.target.value }), [`cv-role-${i}-title`])} />
                    </Field>
                    <Field id={`cv-role-${i}-company`} label={copy.fields.company} error={err(`cv-role-${i}-company`)}>
                      <Input value={r.company} onChange={(e) => setRole(i, (y) => ({ ...y, company: e.target.value }), [`cv-role-${i}-company`])} />
                    </Field>
                    <Field id={`cv-role-${i}-start`} label={copy.fields.start} error={err(`cv-role-${i}-start`)}>
                      <Input value={r.start} placeholder="2022-03" onChange={(e) => setRole(i, (y) => ({ ...y, start: e.target.value }), [`cv-role-${i}-start`])} />
                    </Field>
                    <Field id={`cv-role-${i}-end`} label={copy.fields.end} error={err(`cv-role-${i}-end`)}>
                      <Input value={r.end} onChange={(e) => setRole(i, (y) => ({ ...y, end: e.target.value }), [`cv-role-${i}-end`])} />
                    </Field>
                    <Field id={`cv-role-${i}-location`} label={copy.fields.place} error={err(`cv-role-${i}-location`)} className="v2-studio-wide">
                      <Input value={r.location} onChange={(e) => setRole(i, (y) => ({ ...y, location: e.target.value }), [`cv-role-${i}-location`])} />
                    </Field>
                  </div>
                  <ol className="v2-studio-list">
                    {r.bullets.map((b, k) => {
                      const id = `cv-role-${i}-b-${k}`;
                      return (
                        <li key={b.key} className="v2-studio-item">
                          <Field id={id} label={fill(copy.fields.point, { n: k + 1 })} hint={`${b.text.length}/${L.bulletLength}`} error={err(id)}>
                            <Textarea rows={2} value={b.text} placeholder={copy.fields.pointPh} onChange={(e) => setRole(i, (y) => ({ ...y, bullets: y.bullets.map((z, j) => (j === k ? { ...z, text: e.target.value } : z)) }), [id])} />
                          </Field>
                          <Tools
                            i={k}
                            n={r.bullets.length}
                            name={b.text.slice(0, 40) || fill(copy.fields.point, { n: k + 1 })}
                            onMove={(d) => setRole(i, (y) => ({ ...y, bullets: moveAt(y.bullets, k, d) }))}
                            onRemove={() => setRole(i, (y) => ({ ...y, bullets: y.bullets.filter((_, j) => j !== k) }), [`cv-role-${i}-bullets`])}
                          />
                        </li>
                      );
                    })}
                  </ol>
                  {err(`cv-role-${i}-bullets`) && <p className="v2-meta text-v2-danger" role="alert">{err(`cv-role-${i}-bullets`)}</p>}
                  <div>
                    <Button variant="ghost" disabledReason={r.bullets.length >= L.bullets ? fill(copy.errors.tooMany, { n: L.bullets }) : undefined} onClick={() => setRole(i, (y) => ({ ...y, bullets: [...y.bullets, blankText()] }))}>
                      <Plus aria-hidden="true" /> {copy.add.point}
                    </Button>
                  </div>
                </div>
              );
            })}
            <div>
              <Button variant="secondary" disabledReason={st.roles.length >= L.roles ? fill(copy.errors.tooMany, { n: L.roles }) : undefined} onClick={() => update((x) => ({ ...x, roles: [blankRole(), ...x.roles] }))}>
                <Plus aria-hidden="true" /> {copy.add.role}
              </Button>
            </div>
          </div>
        );
      case "education":
        return (
          <div className="flex flex-col gap-4">
            {st.education.map((x, i) => (
              <div key={x.key} className="v2-studio-card">
                <div className="v2-studio-card-h">
                  <h4 className="v2-label">{x.degree || x.institution || copy.sections.education}</h4>
                  <Tools i={i} n={st.education.length} name={x.degree || x.institution || String(i + 1)} onMove={(d) => update((y) => ({ ...y, education: moveAt(y.education, i, d) }))} onRemove={() => update((y) => ({ ...y, education: y.education.filter((_, j) => j !== i) }))} />
                </div>
                <div className="v2-studio-grid">
                  <Field id={`cv-edu-${i}-degree`} label={copy.fields.degree} error={err(`cv-edu-${i}-degree`)}>
                    <Input value={x.degree} onChange={(e) => update((y) => ({ ...y, education: y.education.map((z, j) => (j === i ? { ...z, degree: e.target.value } : z)) }), [`cv-edu-${i}-degree`])} />
                  </Field>
                  <Field id={`cv-edu-${i}-institution`} label={copy.fields.institution} error={err(`cv-edu-${i}-institution`)}>
                    <Input value={x.institution} onChange={(e) => update((y) => ({ ...y, education: y.education.map((z, j) => (j === i ? { ...z, institution: e.target.value } : z)) }), [`cv-edu-${i}-institution`])} />
                  </Field>
                  <Field id={`cv-edu-${i}-year`} label={copy.fields.year} error={err(`cv-edu-${i}-year`)}>
                    <Input value={x.year} inputMode="numeric" onChange={(e) => update((y) => ({ ...y, education: y.education.map((z, j) => (j === i ? { ...z, year: e.target.value } : z)) }), [`cv-edu-${i}-year`])} />
                  </Field>
                </div>
              </div>
            ))}
            <div>
              <Button variant="secondary" disabledReason={st.education.length >= S.education ? fill(copy.errors.tooMany, { n: S.education }) : undefined} onClick={() => update((y) => ({ ...y, education: [...y.education, blankEdu()] }))}>
                <Plus aria-hidden="true" /> {copy.add.education}
              </Button>
            </div>
          </div>
        );
      case "skills":
        return (
          <div className="flex flex-col gap-3">
            <div className="flex items-end gap-2">
              <Field id="cv-skill-new" label={copy.fields.skill} error={err("cv-skills")} className="min-w-0 flex-1">
                <Input
                  value={newSkill}
                  placeholder={copy.fields.skillPh}
                  maxLength={L.skillLength}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSkill();
                    }
                  }}
                />
              </Field>
              <Button variant="secondary" onClick={addSkill} disabled={!newSkill.trim()} disabledReason={st.skills.length >= L.skills ? fill(copy.errors.tooMany, { n: L.skills }) : undefined}>
                <Plus aria-hidden="true" /> {copy.add.skill}
              </Button>
            </div>
            {st.skills.length > 0 && (
              <ul className="v2-studio-chips">
                {st.skills.map((x, k) => (
                  <li key={x.key} className="v2-studio-chip">
                    <span>{x.text}</span>
                    <button type="button" className="v2-studio-chip-x" aria-label={`${copy.remove}: ${x.text}`} onClick={() => (update((y) => ({ ...y, skills: y.skills.filter((_, j) => j !== k) }), ["cv-skills"]), say(copy.removed))}>
                      <X size={14} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      case "languages":
        return (
          <div className="flex flex-col gap-3">
            {st.languages.map((x, i) => (
              <div key={x.key} className="v2-studio-item">
                <div className="v2-studio-grid">
                  <Field id={`cv-lang-${i}-language`} label={copy.fields.language} error={err(`cv-lang-${i}-language`)}>
                    <Input value={x.language} onChange={(e) => update((y) => ({ ...y, languages: y.languages.map((z, j) => (j === i ? { ...z, language: e.target.value } : z)) }), [`cv-lang-${i}-language`])} />
                  </Field>
                  <Field id={`cv-lang-${i}-level`} label={copy.fields.level} error={err(`cv-lang-${i}-level`)}>
                    <Input value={x.level} onChange={(e) => update((y) => ({ ...y, languages: y.languages.map((z, j) => (j === i ? { ...z, level: e.target.value } : z)) }), [`cv-lang-${i}-level`])} />
                  </Field>
                </div>
                <Tools i={i} n={st.languages.length} name={x.language || String(i + 1)} onMove={(d) => update((y) => ({ ...y, languages: moveAt(y.languages, i, d) }))} onRemove={() => update((y) => ({ ...y, languages: y.languages.filter((_, j) => j !== i) }))} />
              </div>
            ))}
            <div>
              <Button variant="secondary" disabledReason={st.languages.length >= S.languages ? fill(copy.errors.tooMany, { n: S.languages }) : undefined} onClick={() => update((y) => ({ ...y, languages: [...y.languages, blankLang()] }))}>
                <Plus aria-hidden="true" /> {copy.add.language}
              </Button>
            </div>
          </div>
        );
      case "certifications":
      case "links": {
        const isLink = sec === "links";
        const list = isLink ? st.links : st.certifications;
        const max = isLink ? S.links : S.certifications;
        const set = (fn: (a: StudioState["links"]) => StudioState["links"], clear?: string[]) => update((y) => (isLink ? { ...y, links: fn(y.links) } : { ...y, certifications: fn(y.certifications) }), clear);
        return (
          <div className="flex flex-col gap-3">
            {list.map((x, i) => {
              const id = isLink ? `cv-link-${i}` : `cv-cert-${i}`;
              return (
                <div key={x.key} className="v2-studio-item">
                  <Field id={id} label={fill(isLink ? copy.fields.link : copy.fields.certification, { n: i + 1 })} error={err(id)}>
                    <Input value={x.text} type={isLink ? "url" : "text"} placeholder={isLink ? copy.fields.linkPh : undefined} onChange={(e) => set((a) => a.map((z, j) => (j === i ? { ...z, text: e.target.value } : z)), [id])} />
                  </Field>
                  <Tools i={i} n={list.length} name={x.text.slice(0, 40) || String(i + 1)} onMove={(d) => set((a) => moveAt(a, i, d))} onRemove={() => set((a) => a.filter((_, j) => j !== i))} />
                </div>
              );
            })}
            <div>
              <Button variant="secondary" disabledReason={list.length >= max ? fill(copy.errors.tooMany, { n: max }) : undefined} onClick={() => set((a) => [...a, blankText()])}>
                <Plus aria-hidden="true" /> {isLink ? copy.add.link : copy.add.certification}
              </Button>
            </div>
          </div>
        );
      }
    }
  };

  const findings = check.result?.findings ?? [];
  const total = findings.length + (check.result?.hidden ?? 0);
  const checkLabel = total ? fill(copy.tabs.checkCount, { n: total }) : copy.tabs.check;
  const score = check.result?.score ?? null;
  const parserText = docToText(input.doc, input.contact, input.sectionOrder, labels);
  // Thumbnails: the person's own CV, first role only, so ten small pages stay light.
  const thumbBlocks = tab === "design" ? previewBlocks({ ...input.doc, experience: input.doc.experience.slice(0, 2) }, st.order, labels) : [];
  const sectionName = (k: CvSectionKey) => (k === "summary" ? labels.summary : c.sections[k]);

  const content = (
    <>
        <div className="v2-studio-bar">
          <Segmented
            ariaLabel={copy.title}
            value={tab}
            onChange={(x) => (setTab(x), setShowPage("edit"))}
            options={[
              { value: "write", label: copy.tabs.write },
              { value: "design", label: copy.tabs.design },
              { value: "check", label: checkLabel },
            ]}
          />
          {onImprove && (
            <Button variant="secondary" size="sm" className="v2-studio-ai" disabledReason={dirty ? copy.ai.saveFirst : undefined} onClick={onImprove}>
              <Sparkles aria-hidden="true" /> {copy.ai.button}
            </Button>
          )}
          <div className="v2-studio-pagetoggle">
            <Segmented
              size="sm"
              ariaLabel={copy.page.show}
              value={showPage}
              onChange={setShowPage}
              options={[
                { value: "edit", label: copy.tabs[tab] },
                { value: "page", label: copy.page.show },
              ]}
            />
          </div>
        </div>

        <div className="v2-studio" data-view={showPage}>
          <div ref={bodyRef} className="v2-studio-body" lang={locale}>
            {tab === "write" &&
              STUDIO_SECTIONS.map((sec) => {
                const isOpen = open === sec;
                const n = count(sec);
                const issues = issuesIn(sec);
                return (
                  <section key={sec} id={`studio-sec-${sec}`} className="v2-studio-sec" data-open={isOpen ? "" : undefined}>
                    <h3 className="m-0">
                      <button type="button" className="v2-studio-sec-h" aria-expanded={isOpen} aria-controls={`studio-body-${sec}`} onClick={() => setOpen(isOpen ? ("" as StudioSection) : sec)}>
                        <span className="v2-studio-sec-name">{copy.sections[sec]}</span>
                        {n !== null && n > 0 && <span className="v2-studio-sec-n">{n}</span>}
                        {hasError(sec) ? <span className="v2-studio-dot" data-tone="danger" aria-label={copy.errors.fix} /> : issues > 0 ? <span className="v2-studio-dot" data-tone="warn" aria-label={fill(copy.check.issues, { n: issues })} /> : null}
                        <ChevronDown className="v2-studio-chev" size={18} aria-hidden="true" />
                      </button>
                    </h3>
                    {isOpen && (
                      <div id={`studio-body-${sec}`} className="v2-studio-sec-body">
                        <p className="v2-meta mb-3 text-v2-fg-2">{copy.sectionHints[sec]}</p>
                        {sectionBody(sec)}
                      </div>
                    )}
                  </section>
                );
              })}

            {tab === "design" && (
              <div className="flex flex-col gap-6">
<section>
                  <h3 className="v2-label">{copy.design.template}</h3>
                  <div className="v2-studio-thumbs" role="radiogroup" aria-label={copy.design.template}>
                    {CV_TEMPLATES.map((x) => {
                      const on = st.template === x;
                      const ats = CV_TEMPLATE_META[x].ats;
                      return (
                        <button key={x} type="button" role="radio" aria-checked={on} className="v2-studio-thumb" onClick={() => update((y) => ({ ...y, template: x }))}>
                          <span className="v2-studio-thumb-page" aria-hidden="true" inert>
                            <CvPaper contact={input.contact} headline={input.doc.headline} blocks={thumbBlocks} template={x} accent={st.accent} contactLabel={copy.design.contact} />
                          </span>
                          <span className="v2-studio-thumb-name">{c.templates.names[x]}</span>
                          <span className="v2-studio-thumb-tag" data-ats={ats ? "" : undefined}>{ats ? copy.design.oneCol : copy.design.twoCol}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="v2-meta mt-2 text-v2-fg-2">{c.templates.hints[st.template]}</p>
                  {!CV_TEMPLATE_META[st.template].ats && (
                    <p className="v2-meta mt-1 flex items-start gap-1.5 text-v2-warn">
                      <CircleAlert size={16} className="mt-0.5 flex-none" aria-hidden="true" /> {copy.design.twoColNote}
                    </p>
                  )}
                </section>
                <section>
                  <h3 className="v2-label mb-2">{copy.design.colour}</h3>
                  <div className="v2-studio-swatches" role="radiogroup" aria-label={copy.design.colour}>
                    <button type="button" role="radio" aria-checked={st.accent === null} className="v2-studio-swatch v2-studio-swatch--own" onClick={() => update((y) => ({ ...y, accent: null }))}>
                      {copy.design.colourOwn}
                    </button>
                    {(Object.keys(CV_ACCENTS) as CvAccent[]).map((k) => (
                      <button key={k} type="button" role="radio" aria-checked={st.accent === k} aria-label={copy.design.colours[k]} title={copy.design.colours[k]} className="v2-studio-swatch" style={{ "--sw": CV_ACCENTS[k] } as React.CSSProperties} onClick={() => update((y) => ({ ...y, accent: k }))}>
                        {st.accent === k && <Check size={16} aria-hidden="true" />}
                      </button>
                    ))}
                  </div>
                </section>
                <section>
                  <h3 className="v2-label">{copy.design.order}</h3>
                  <p className="v2-meta mb-2 text-v2-fg-2">{copy.design.orderHint}</p>
                  <ol className="v2-panel m-0 list-none p-0">
                    {st.order.map((k, i) => (
                      <li key={k} className="v2-cved-row">
                        <span className="v2-cved-row-n" aria-hidden="true">{i + 1}</span>
                        <span className="v2-cved-row-name">{sectionName(k)}</span>
                        <Button variant="icon" aria-label={`${copy.moveUp}: ${sectionName(k)}`} disabled={i === 0} onClick={() => (update((x) => ({ ...x, order: moveAt(x.order, i, -1) })), moved(i - 1, st.order.length))}>
                          <ArrowUp aria-hidden="true" />
                        </Button>
                        <Button variant="icon" aria-label={`${copy.moveDown}: ${sectionName(k)}`} disabled={i === st.order.length - 1} onClick={() => (update((x) => ({ ...x, order: moveAt(x.order, i, 1) })), moved(i + 1, st.order.length))}>
                          <ArrowDown aria-hidden="true" />
                        </Button>
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
            )}

            {tab === "check" && (
              <div className="flex flex-col gap-4" aria-busy={check.status === "checking"}>
                <div className="v2-studio-score">
                  <ProgressRing size="lg" value={score ?? 0} text={score === null ? "–" : String(score)} label={score === null ? copy.check.thin : fill(copy.check.scoreOf, { n: score })} />
                  <div className="min-w-0">
                    <p className="v2-heading m-0">{score === null ? copy.check.thin : total ? fill(copy.check.issues, { n: total }) : copy.check.none}</p>
                    <p className="v2-meta m-0 text-v2-fg-2" role="status">
                      {Object.keys(liveErrors).length ? copy.check.invalid : check.status === "checking" ? copy.check.checking : check.status === "failed" ? copy.check.failed : copy.check.intro}
                    </p>
                  </div>
                </div>
                {check.result && check.result.categories.length > 0 && (
                  <ul className="v2-studio-cats">
                    {check.result.categories.map((x) => (
                      <li key={x.key}>
                        <span className="v2-meta text-v2-fg-2">{c.score.categories[x.key as keyof C["score"]["categories"]] ?? x.key}</span>
                        <span className="v2-studio-bar-track" aria-hidden="true">
                          <span style={{ width: `${x.max ? Math.round((x.score / x.max) * 100) : 0}%` }} />
                        </span>
                        <span className="v2-meta tabular-nums">
                          {x.score}/{x.max}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <ol className="v2-studio-issues">
                  {findings.map((f, i) => (
                    <li key={`${f.id}-${i}`} className="v2-studio-issue" data-severity={f.severity}>
                      <div className="min-w-0 flex-1">
                        <p className="v2-studio-sev">{copy.check.severity[f.severity]} · {copy.sections[f.section]}</p>
                        <p className="v2-label m-0">{f.title}</p>
                        <p className="v2-meta m-0 text-v2-fg-2">{f.fix || f.why}</p>
                      </div>
                      <Button variant="secondary" size="sm" onClick={() => openSection(f.section)}>
                        {copy.check.fix}
                      </Button>
                    </li>
                  ))}
                </ol>
                {onImprove && findings.length > 0 && (
                  <div className="v2-studio-locked">
                    <p className="v2-meta m-0 flex-1">{copy.ai.checkHint}</p>
                    <Button variant="primary" disabledReason={dirty ? copy.ai.saveFirst : undefined} onClick={onImprove}>
                      <Sparkles aria-hidden="true" /> {copy.ai.button}
                    </Button>
                  </div>
                )}
                {gate && (check.result?.hidden ?? 0) > 0 && (
                  <div className="v2-studio-locked">
                    <p className="v2-label m-0">{fill(gate.lockedTitle, { n: check.result!.hidden! })}</p>
                    <Button variant="primary" onClick={() => gate.onNeedAccount("check", input)}>
                      {gate.lockedCta}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          <aside className="v2-studio-page" aria-label={copy.page.show}>
            <div className="v2-studio-page-bar">
              <Segmented
                size="sm"
                ariaLabel={copy.page.show}
                value={pageView}
                onChange={setPageView}
                options={[
                  { value: "person", label: copy.page.person },
                  { value: "parser", label: copy.page.parser },
                ]}
              />
            </div>
            {pageView === "person" ? (
              <CvPaper contact={input.contact} headline={input.doc.headline} blocks={previewBlocks(input.doc, st.order, labels)} template={st.template} accent={st.accent} contactLabel={copy.design.contact} />
            ) : (
              <div className="v2-studio-parser">
                <p className="v2-meta mb-2 text-v2-fg-2">{copy.page.parserNote}</p>
                <pre tabIndex={0}>{parserText}</pre>
              </div>
            )}
          </aside>
        </div>

        <p className="sr-only" aria-live="polite">
          {live}
        </p>
    </>
  );

  if (gate)
    return (
      <div className="v2-studio-public">
        <div className="v2-studio-public-head">
          <div className="min-w-0">
            <h1 className="v2-studio-public-title">{gate.title}</h1>
            <p className="v2-meta m-0 text-v2-fg-2">{gate.sub}</p>
          </div>
          {gate.headEnd}
        </div>
        {content}
        <div className="v2-studio-public-foot">
          {formError && (
            <p className="v2-meta w-full text-v2-danger" role="alert">
              {formError}
            </p>
          )}
          <p className="v2-meta m-0 text-v2-fg-2">{gate.footNote}</p>
          <div className="v2-cved-footer-end">
            <Button variant="secondary" onClick={() => gate.onNeedAccount("pdf", input)}>
              <Download aria-hidden="true" /> {copy.pdf}
            </Button>
            <Button variant="primary" onClick={() => gate.onNeedAccount("save", input)}>
              {gate.saveLabel}
            </Button>
          </div>
        </div>
      </div>
    );

  return (
    <Sheet open onOpenChange={(o) => !o && close()}>
      <SheetContent size="wide" onCloseAutoFocus={(e) => e.preventDefault()}>
        <SheetHeader closeLabel={copy.close}>
          <SheetTitle>{copy.title}</SheetTitle>
          <SheetDescription>{st.label || v.label}</SheetDescription>
        </SheetHeader>
        {content}
        <SheetFooter className="v2-cved-footer">
          {formError && (
            <p className="v2-meta w-full text-v2-danger" role="alert">
              {formError}
            </p>
          )}
          <Button variant="ghost" className="v2-cved-close" onClick={close}>
            {copy.close}
          </Button>
          <div className="v2-cved-footer-end">
            {dirty ? (
              <Button variant="secondary" disabledReason={copy.pdfSaveFirst}>
                <Download aria-hidden="true" /> {copy.pdf}
              </Button>
            ) : (
              <Button variant="secondary" asChild>
                <a href={pdfHref} download>
                  <Download aria-hidden="true" /> {copy.pdf}
                </a>
              </Button>
            )}
            <Button variant="primary" loading={saving} onClick={save}>
              {copy.save}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
