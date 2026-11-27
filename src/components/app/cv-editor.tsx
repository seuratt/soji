"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, Eye, Pencil, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { CV_SECTION_LABELS, CV_TEMPLATES, isCvDocLocale, normalizeOrder, type CvSectionKey, type CvTemplate } from "@/lib/cv/cv-options";
import type { CV_COPY } from "@/lib/app/copy-cv";
import type { CvDoc } from "@/lib/cv/render";
import type { CvEditorInput } from "@/lib/app/cv-rows";

type C = (typeof CV_COPY)["en"];
export type EditorInput = CvEditorInput;
type Step = { kind: "intro" } | { kind: "role"; i: number } | { kind: "facts" } | { kind: "skills" } | { kind: "layout" } | { kind: "review" };

const move = <T,>(a: T[], i: number, d: -1 | 1): T[] => {
  const j = i + d;
  if (j < 0 || j >= a.length) return a;
  const b = [...a];
  [b[i], b[j]] = [b[j]!, b[i]!];
  return b;
};

/**
 * CV editor as a step-by-step modal (spec 2026-11-12 §3): one step per section in CV order, a live preview beside it on
 * desktop (a tab on phones). Wording, the order of sections, roles, points and skills, and the model can change; employers,
 * titles, dates, schools, languages and certificates cannot (the server checks the same rule: sameFacts).
 */
export function CvEditor({
  v,
  c,
  pending,
  onClose,
  onSave,
  onDiscardRequest,
  initial,
  onDraft,
}: {
  v: { label: string; doc: CvDoc; locale: string; template: string; sectionOrder: unknown };
  c: C;
  pending: boolean;
  onClose: () => void;
  onSave: (input: EditorInput) => void;
  /**
   * APP-530 (v2 bridge): ask "close without saving?" with the v2 AlertDialog instead of window.confirm. Called with the
   * function that closes; the v1 page leaves it out and keeps window.confirm.
   */
  onDiscardRequest?: (discard: () => void) => void;
  /** APP-530 QA I1: unsaved changes kept by the v2 list (closed with the browser back button) start the editor again. */
  initial?: EditorInput | null;
  /** APP-530 QA I1: the current input while there are unsaved changes (null when clean), so the v2 list can keep it. */
  onDraft?: (input: EditorInput | null) => void;
}) {
  const w = c.wizard;
  const start = initial ?? null;
  const [label, setLabel] = useState(start?.label ?? v.label);
  const [headline, setHeadline] = useState(start?.doc.headline ?? v.doc.headline);
  const [summary, setSummary] = useState(start?.doc.summary ?? v.doc.summary);
  const [roles, setRoles] = useState((start?.doc ?? v.doc).experience.map((e) => ({ ...e, bullets: [...e.bullets] })));
  const [skills, setSkills] = useState([...(start?.doc ?? v.doc).skills]);
  const [newSkill, setNewSkill] = useState("");
  const [order, setOrder] = useState<CvSectionKey[]>(start?.sectionOrder ?? normalizeOrder(v.sectionOrder));
  const [template, setTemplate] = useState<CvTemplate>(start?.template ?? ((CV_TEMPLATES as readonly string[]).includes(v.template) ? (v.template as CvTemplate) : "classic"));
  const [at, setAt] = useState(0);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [dirty, setDirty] = useState(!!start);
  const touch = <T,>(set: (x: T) => void) => (x: T) => {
    setDirty(true);
    set(x);
  };

  const steps: Step[] = useMemo(
    () => [{ kind: "intro" }, ...roles.map((_, i) => ({ kind: "role" as const, i })), { kind: "facts" }, { kind: "skills" }, { kind: "layout" }, { kind: "review" }],
    [roles],
  );
  const step = steps[Math.min(at, steps.length - 1)]!;
  const labels = CV_SECTION_LABELS[isCvDocLocale(v.locale) ? v.locale : "en"];
  const doc: CvDoc = {
    ...v.doc,
    headline: headline.trim().slice(0, 120),
    summary: summary.trim().slice(0, 600),
    experience: roles.map((r) => ({ ...r, bullets: r.bullets.map((b) => b.trim()).filter(Boolean).slice(0, 8).map((b) => b.slice(0, 300)) })),
    skills: skills.map((s) => s.trim()).filter(Boolean).slice(0, 30).map((s) => s.slice(0, 60)),
  };
  // Report the unsaved input to the v2 list (QA I1); the v1 page passes no onDraft.
  const draftKey = dirty ? JSON.stringify([label, doc, template, order]) : "";
  useEffect(() => {
    if (!onDraft) return;
    onDraft(draftKey ? { label, doc, template, sectionOrder: order } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- draftKey covers label, doc, template and order
  }, [draftKey]);
  const title = (s: Step) =>
    s.kind === "role" ? w.roleOf.replace("{n}", String(s.i + 1)).replace("{total}", String(roles.length)) : w.steps[s.kind];
  const close = () => {
    if (!dirty) return onClose();
    if (onDiscardRequest) return onDiscardRequest(onClose);
    if (window.confirm(w.discard)) onClose();
  };
  const setRole = (i: number, fn: (r: (typeof roles)[number]) => (typeof roles)[number]) => touch(setRoles)(roles.map((r, j) => (j === i ? fn(r) : r)));
  const addSkill = () => {
    const s = newSkill.trim();
    if (!s || skills.length >= 30 || skills.some((x) => x.toLowerCase() === s.toLowerCase())) return;
    touch(setSkills)([...skills, s.slice(0, 60)]);
    setNewSkill("");
  };
  const sectionName = (k: CvSectionKey) => (k === "summary" ? c.editor.summary : c.sections[k]);

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent
        className="flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-0 rounded-none p-0 sm:h-[90dvh] sm:max-h-[90dvh] sm:w-[calc(100vw-2rem)] sm:max-w-6xl sm:rounded-xl"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <header className="flex flex-wrap items-center gap-3 border-b px-4 py-3 pr-12 sm:px-6">
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate">{c.editor.title}</DialogTitle>
            <DialogDescription className="text-xs">{w.stepOf.replace("{n}", String(at + 1)).replace("{total}", String(steps.length))} · {title(step)}</DialogDescription>
          </div>
          <div className="inline-flex gap-0.5 rounded-lg bg-muted p-[3px] max-sm:w-full max-sm:basis-full lg:hidden [&>button]:max-sm:flex-1 [&>button]:max-sm:justify-center" role="tablist">
            {(["edit", "preview"] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-xs text-muted-foreground", tab === t && "bg-card text-foreground shadow-xs")}>
                {t === "edit" ? <Pencil className="size-3.5" /> : <Eye className="size-3.5" />}
                {t === "edit" ? w.edit : w.preview}
              </button>
            ))}
          </div>
        </header>

        <div className="grid min-h-0 flex-1 lg:grid-cols-[220px_minmax(0,1fr)_minmax(0,1fr)]">
          {/* Steps (desktop) */}
          <nav aria-label={c.editor.title} className="hidden overflow-y-auto border-r p-3 lg:block">
            <ol className="flex flex-col gap-0.5">
              {steps.map((s, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => setAt(i)}
                    aria-current={i === at ? "step" : undefined}
                    className={cn("flex min-h-9 w-full items-center gap-2 rounded-md px-2 text-left text-sm text-muted-foreground hover:bg-muted", i === at && "bg-brand-soft font-medium text-brand")}
                  >
                    <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border text-[11px] tabular-nums", i < at && "border-brand bg-brand text-white", i === at && "border-brand")}>
                      {i < at ? <Check className="size-3" /> : i + 1}
                    </span>
                    <span className="truncate">{s.kind === "role" ? roles[s.i]?.title || title(s) : title(s)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          {/* Step body */}
          <section className={cn("min-h-0 overflow-y-auto p-4 sm:p-6", tab === "preview" && "max-lg:hidden")}>
            <h2 className="mb-4 text-lg font-semibold">{step.kind === "role" ? [roles[step.i]?.title, roles[step.i]?.company].filter(Boolean).join(" · ") : title(step)}</h2>

            {step.kind === "intro" && (
              <div className="grid gap-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="w-label">{c.editor.label}</Label>
                  <Input id="w-label" value={label} maxLength={80} onChange={(e) => touch(setLabel)(e.target.value)} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="w-head">{c.editor.headline}</Label>
                  <Input id="w-head" value={headline} maxLength={120} onChange={(e) => touch(setHeadline)(e.target.value)} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="w-sum">{c.editor.summary}</Label>
                  <Textarea id="w-sum" rows={7} value={summary} maxLength={600} onChange={(e) => touch(setSummary)(e.target.value)} />
                  <p className="text-right text-xs text-muted-foreground tabular-nums">{summary.length}/600</p>
                </div>
              </div>
            )}

            {step.kind === "role" && roles[step.i] && (
              <div className="grid gap-4">
                <p className="text-sm text-muted-foreground">
                  {[roles[step.i]!.start, roles[step.i]!.end].filter(Boolean).join(" – ")} · {c.editor.facts}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted-foreground">{w.roleOrder}</span>
                  <Button size="sm" variant="outline" disabled={step.i === 0} onClick={() => { touch(setRoles)(move(roles, step.i, -1)); setAt(at - 1); }}>
                    <ArrowUp /> {w.moveUp}
                  </Button>
                  <Button size="sm" variant="outline" disabled={step.i === roles.length - 1} onClick={() => { touch(setRoles)(move(roles, step.i, 1)); setAt(at + 1); }}>
                    <ArrowDown /> {w.moveDown}
                  </Button>
                </div>
                <ol className="grid gap-3">
                  {roles[step.i]!.bullets.length === 0 && <p className="text-sm text-muted-foreground">{w.noBullets}</p>}
                  {roles[step.i]!.bullets.map((b, k) => (
                    <li key={k} className="flex items-start gap-2">
                      <Textarea
                        aria-label={`${c.editor.bullets.replace("{role}", roles[step.i]!.title)} ${k + 1}`}
                        rows={2}
                        value={b}
                        maxLength={300}
                        placeholder={w.bulletPh}
                        onChange={(e) => setRole(step.i, (r) => ({ ...r, bullets: r.bullets.map((x, j) => (j === k ? e.target.value : x)) }))}
                        className="min-w-0 flex-1"
                      />
                      <div className="flex flex-col gap-1">
                        <Button size="icon" variant="ghost" className="size-9" aria-label={w.moveUp} disabled={k === 0} onClick={() => setRole(step.i, (r) => ({ ...r, bullets: move(r.bullets, k, -1) }))}>
                          <ArrowUp />
                        </Button>
                        <Button size="icon" variant="ghost" className="size-9" aria-label={w.moveDown} disabled={k === roles[step.i]!.bullets.length - 1} onClick={() => setRole(step.i, (r) => ({ ...r, bullets: move(r.bullets, k, 1) }))}>
                          <ArrowDown />
                        </Button>
                        <Button size="icon" variant="ghost" className="size-9 text-destructive" aria-label={w.remove} onClick={() => setRole(step.i, (r) => ({ ...r, bullets: r.bullets.filter((_, j) => j !== k) }))}>
                          <X />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ol>
                <Button variant="outline" className="justify-self-start" disabled={roles[step.i]!.bullets.length >= 8} onClick={() => setRole(step.i, (r) => ({ ...r, bullets: [...r.bullets, ""] }))}>
                  <Plus /> {w.addBullet}
                </Button>
              </div>
            )}

            {step.kind === "facts" && (
              <div className="grid gap-4 text-sm">
                <p className="rounded-lg bg-muted px-3 py-2 text-muted-foreground">{w.factsNote}</p>
                {([
                  [c.sections.education, doc.education.map((e) => [e.degree, e.institution, e.year].filter(Boolean).join(" · "))],
                  [c.sections.languages, doc.languages.map((l) => `${l.language} (${l.level})`)],
                  [c.sections.certifications, doc.certifications],
                  [c.sections.links, doc.links],
                ] as const).map(([h, items]) =>
                  items.length ? (
                    <section key={h}>
                      <h3 className="mb-1 font-medium">{h}</h3>
                      <ul className="list-disc space-y-0.5 pl-5 text-muted-foreground">
                        {items.map((x, i) => (
                          <li key={i} className="break-words">{x}</li>
                        ))}
                      </ul>
                    </section>
                  ) : null,
                )}
              </div>
            )}

            {step.kind === "skills" && (
              <div className="grid gap-3">
                <div className="flex gap-2">
                  <Input
                    aria-label={c.editor.skills}
                    value={newSkill}
                    maxLength={60}
                    placeholder={w.skillPh}
                    onChange={(e) => setNewSkill(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addSkill();
                      }
                    }}
                  />
                  <Button variant="outline" onClick={addSkill} disabled={!newSkill.trim() || skills.length >= 30}>
                    <Plus /> {w.addSkill}
                  </Button>
                </div>
                <ol className="divide-y rounded-lg border">
                  {skills.map((s, k) => (
                    <li key={`${s}-${k}`} className="flex items-center gap-2 px-3 py-1.5">
                      <span className="w-6 text-xs text-muted-foreground tabular-nums">{k + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-sm">{s}</span>
                      <Button size="icon" variant="ghost" className="size-9" aria-label={`${w.moveUp}: ${s}`} disabled={k === 0} onClick={() => touch(setSkills)(move(skills, k, -1))}>
                        <ArrowUp />
                      </Button>
                      <Button size="icon" variant="ghost" className="size-9" aria-label={`${w.moveDown}: ${s}`} disabled={k === skills.length - 1} onClick={() => touch(setSkills)(move(skills, k, 1))}>
                        <ArrowDown />
                      </Button>
                      <Button size="icon" variant="ghost" className="size-9 text-destructive" aria-label={`${w.remove}: ${s}`} onClick={() => touch(setSkills)(skills.filter((_, j) => j !== k))}>
                        <X />
                      </Button>
                    </li>
                  ))}
                </ol>
                <p className="text-xs text-muted-foreground">{c.editor.skillsHint}</p>
              </div>
            )}

            {step.kind === "layout" && (
              <div className="grid gap-6">
                <section>
                  <h3 className="font-medium">{w.sectionsTitle}</h3>
                  <p className="mb-2 text-xs text-muted-foreground">{w.sectionsHint}</p>
                  <ol className="divide-y rounded-lg border">
                    {order.map((k, i) => (
                      <li key={k} className="flex items-center gap-2 px-3 py-1.5">
                        <span className="w-6 text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                        <span className="min-w-0 flex-1 text-sm">{sectionName(k)}</span>
                        <Button size="icon" variant="ghost" className="size-9" aria-label={`${w.moveUp}: ${sectionName(k)}`} disabled={i === 0} onClick={() => touch(setOrder)(move(order, i, -1))}>
                          <ArrowUp />
                        </Button>
                        <Button size="icon" variant="ghost" className="size-9" aria-label={`${w.moveDown}: ${sectionName(k)}`} disabled={i === order.length - 1} onClick={() => touch(setOrder)(move(order, i, 1))}>
                          <ArrowDown />
                        </Button>
                      </li>
                    ))}
                  </ol>
                </section>
                <section>
                  <h3 className="mb-2 font-medium">{c.templates.label}</h3>
                  <div role="radiogroup" aria-label={c.templates.label} className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {CV_TEMPLATES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        role="radio"
                        aria-checked={template === t}
                        onClick={() => touch(setTemplate)(t)}
                        className={cn("flex flex-col gap-1.5 rounded-lg border p-1.5 text-left text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", template === t && "border-brand ring-2 ring-brand/20")}
                      >
                        <TemplateSketch t={t} />
                        {c.templates.names[t]}
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {step.kind === "review" && <p className="text-sm text-muted-foreground">{w.reviewBody}</p>}
          </section>

          {/* Live preview */}
          <aside aria-label={w.preview} className={cn("min-h-0 overflow-y-auto border-l bg-muted/40 p-4 sm:p-6", tab === "edit" && "max-lg:hidden")}>
            <CvPreview doc={doc} order={order} labels={labels} template={template} />
          </aside>
        </div>

        <footer className="flex items-center gap-2 border-t px-4 py-3 sm:px-6">
          <Button variant="ghost" className="max-sm:hidden" onClick={close}>
            {w.close}
          </Button>
          <div className="ml-auto flex gap-2 max-sm:w-full max-sm:[&>button]:flex-1">
            <Button variant="outline" disabled={at === 0} onClick={() => setAt(at - 1)}>
              {w.back}
            </Button>
            {at < steps.length - 1 ? (
              <Button className="bg-brand-button text-white hover:bg-brand-button/90" onClick={() => setAt(at + 1)}>
                {w.next}
              </Button>
            ) : null}
            <Button
              variant={at < steps.length - 1 ? "outline" : "default"}
              className={cn(at === steps.length - 1 ? "bg-brand-button text-white hover:bg-brand-button/90" : "max-sm:hidden")}
              disabled={pending || !label.trim()}
              onClick={() => onSave({ label, doc, template, sectionOrder: order })}
            >
              {w.save}
            </Button>
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

const ACCENT: Record<CvTemplate, string> = { classic: "text-[#2f5fe0] border-[#2f5fe0]/60", compact: "text-slate-800 border-slate-300", modern: "text-slate-800 border-slate-300", executive: "text-slate-700 border-slate-500 tracking-[0.12em]", minimal: "text-black border-transparent" };

function H({ acc, children }: { acc: string; children: React.ReactNode }) {
  return <h4 className={cn("mt-4 border-b pb-0.5 text-[11px] font-semibold uppercase", acc)}>{children}</h4>;
}

/** Page-like preview of the version in its own language and order (an approximation of the PDF: same text, same order). */
export function CvPreview({ doc, order, labels, template }: { doc: CvDoc; order: CvSectionKey[]; labels: (typeof CV_SECTION_LABELS)["en"]; template: CvTemplate }) {
  const acc = ACCENT[template];
  const blocks: Record<CvSectionKey, React.ReactNode> = {
    summary: doc.summary ? (
      <>
        <H acc={acc}>{labels.summary}</H>
        <p className="mt-1">{doc.summary}</p>
      </>
    ) : null,
    experience: doc.experience.length ? (
      <>
        <H acc={acc}>{labels.experience}</H>
        {doc.experience.map((e, i) => (
          <div key={i} className="mt-2">
            <p className="flex justify-between gap-2 font-semibold">
              <span>{[e.title, e.company].filter(Boolean).join(", ")}</span>
              <span className="shrink-0 font-normal text-slate-500">{[e.start, e.end].filter(Boolean).join(" – ")}</span>
            </p>
            <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
              {e.bullets.map((b, j) => (
                <li key={j}>{b}</li>
              ))}
            </ul>
          </div>
        ))}
      </>
    ) : null,
    education: doc.education.length ? (
      <>
        <H acc={acc}>{labels.education}</H>
        {doc.education.map((e, i) => (
          <p key={i} className="mt-1">{`${e.degree}, ${e.institution}${e.year ? ` (${e.year})` : ""}`}</p>
        ))}
      </>
    ) : null,
    skills: doc.skills.length ? (
      <>
        <H acc={acc}>{labels.skills}</H>
        <p className="mt-1">{doc.skills.join(", ")}</p>
      </>
    ) : null,
    languages: doc.languages.length ? (
      <>
        <H acc={acc}>{labels.languages}</H>
        <p className="mt-1">{doc.languages.map((l) => `${l.language} (${l.level})`).join(", ")}</p>
      </>
    ) : null,
    certifications: doc.certifications.length ? (
      <>
        <H acc={acc}>{labels.certifications}</H>
        <ul className="mt-1 list-disc pl-4">
          {doc.certifications.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      </>
    ) : null,
    links: doc.links.length ? (
      <>
        <H acc={acc}>{labels.links}</H>
        {doc.links.map((x, i) => (
          <p key={i} className="mt-1 break-all">{x}</p>
        ))}
      </>
    ) : null,
  };
  return (
    <div className={cn("mx-auto max-w-[620px] rounded-md bg-white text-[12px] leading-snug text-slate-900 shadow-sm", template === "compact" ? "p-5 text-[11px]" : template === "minimal" ? "p-9" : "p-7")}>
      {doc.headline && <p className={cn("text-[14px] font-semibold", template === "minimal" ? "text-black" : "")}>{doc.headline}</p>}
      {order.map((k) => (
        <div key={k}>{blocks[k]}</div>
      ))}
    </div>
  );
}

/** A tiny drawing of the page: decorative (the name and hint carry the meaning). */
export function TemplateSketch({ t }: { t: CvTemplate }) {
  const head = { classic: "bg-[#2f5fe0]", compact: "bg-slate-700", modern: "bg-slate-700", executive: "bg-slate-500", minimal: "bg-black" }[t];
  const rule = { classic: "bg-[#2f5fe0]/60", compact: "bg-slate-300", modern: "bg-slate-300 h-[2px]", executive: "bg-slate-400", minimal: "bg-transparent" }[t];
  const pad = { classic: "p-3", compact: "p-2", modern: "p-3.5", executive: "p-3", minimal: "p-4" }[t];
  const gap = { classic: "gap-1", compact: "gap-0.5", modern: "gap-1.5", executive: "gap-1", minimal: "gap-2" }[t];
  const name = { classic: "w-1/2 h-2", compact: "w-1/2 h-1.5", modern: "w-2/3 h-2.5", executive: "w-1/2 h-2", minimal: "w-1/2 h-2" }[t];
  return (
    <span aria-hidden className={cn("flex aspect-[3/4] w-full flex-col rounded-md border bg-white dark:bg-zinc-100", pad, gap)}>
      <span className={cn("rounded-sm", name, head)} />
      <span className="h-1 w-2/3 rounded-sm bg-slate-300" />
      {[0, 1].map((i) => (
        <span key={i} className={cn("mt-1 flex flex-col", gap)}>
          <span className={cn("h-1 rounded-sm", t === "executive" ? "w-1/4" : "w-1/3", head)} />
          <span className={cn("h-px w-full", rule)} />
          <span className="h-1 w-full rounded-sm bg-slate-200" />
          <span className="h-1 w-5/6 rounded-sm bg-slate-200" />
          {t !== "compact" && <span className="h-1 w-4/6 rounded-sm bg-slate-200" />}
        </span>
      ))}
    </span>
  );
}
