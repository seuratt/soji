"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Check, Plus, X } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input, Textarea, focusFirstInvalid } from "@/components/app/v2/ui/field";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { Select } from "@/components/app/v2/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/app/v2/ui/sheet";
import { useReorder, type MoveDir } from "@/components/app/v2/hooks/use-reorder";
import { CV_DOC_LIMITS as L } from "@/lib/cv/cv-limits";
import { CV_ACCENTS, CV_SECTION_LABELS, CV_TEMPLATES, CV_TEMPLATE_META, SIDE_SECTIONS, isCvAccent, isCvDocLocale, type CvSectionKey, type CvTemplate } from "@/lib/cv/cv-options";
import {
  editorInput,
  editorStateFrom,
  itemName,
  newKey,
  editorSteps,
  moveItem,
  previewBlocks,
  skillBlock,
  stepOfField,
  validateCvEditor,
  type CvEditorError,
  type CvEditorErrors,
  type CvEditorState,
  type CvStep,
  type PreviewBlock,
} from "@/lib/app/cv-editor-v2";
import type { CvEditorInput, VersionRow } from "@/lib/app/cv-rows";
import type { CV_COPY } from "@/lib/app/copy-cv";
import type { CV_V2_COPY } from "@/lib/app/copy-cv-v2";

type C = (typeof CV_COPY)["en"];
type V = (typeof CV_V2_COPY)["en"];
export type CvSaveResult = { ok: true } | { ok: false; error: string };

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

/**
 * CV editor v2 (APP-532 D, replaces the v1 modal and the bridge): a wide Sheet (full screen below 900 px) with the steps
 * on the left, the step in the middle and the page preview on the right from 1200 px (a "Ver" toggle below that).
 *
 * - Same rule as before: wording, the order of roles, points, skills and sections, and the model change; employers,
 *   titles, dates, schools, languages and certificates come from the profile (the server checks: sameFacts).
 * - Validation uses CV_DOC_LIMITS, the numbers of the server schema; errors sit next to the field and saving jumps to
 *   the step of the first one. A server refusal keeps the editor open with the reason.
 * - Closing with changes (Esc, scrim, ×, Fechar) asks through `onDiscardRequest` (the list's AlertDialog); the browser
 *   back button closes and the list keeps the draft (`onDraft`/`initial`).
 * - The preview draws the same strings the text export and the PDF use (`previewBlocks`, parity test).
 */
export function CvEditorV2({
  v,
  c,
  t,
  onClose,
  onSave,
  onDiscardRequest,
  initial,
  onDraft,
  contact,
}: {
  v: VersionRow;
  c: C;
  t: V;
  onClose: () => void;
  onSave: (input: CvEditorInput) => Promise<CvSaveResult>;
  onDiscardRequest: (discard: () => void) => void;
  initial: CvEditorInput | null;
  onDraft: (input: CvEditorInput | null) => void;
  /** Name and e-mail at the top of the page, as the text export and the PDF print them (QA M1). */
  contact: { name?: string; email?: string };
}) {
  const w = c.wizard;
  const [s, setS] = React.useState<CvEditorState>(() => editorStateFrom(v, initial));
  const [dirty, setDirty] = React.useState(!!initial);
  const [at, setAt] = React.useState(0);
  const [view, setView] = React.useState<"edit" | "preview">("edit");
  const [errors, setErrors] = React.useState<CvEditorErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [newSkill, setNewSkill] = React.useState("");
  const [skillError, setSkillError] = React.useState<string | null>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const pendingFocus = React.useRef<string | null>(null);
  const reorder = useReorder();

  const steps = React.useMemo(() => editorSteps(s.roles.length), [s.roles.length]);
  const step: CvStep = steps[Math.min(at, steps.length - 1)]!;
  const labels = CV_SECTION_LABELS[isCvDocLocale(v.locale) ? v.locale : "en"];
  const input = editorInput(s, v.doc);

  const update = (fn: (x: CvEditorState) => CvEditorState, clear?: string[]) => {
    setDirty(true);
    setFormError(null);
    setS(fn);
    if (clear?.length) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !clear.includes(k))));
  };

  // The unsaved input goes to the list so the browser back button keeps it (APP-530 QA I1).
  const draftKey = dirty ? JSON.stringify(input) : "";
  React.useEffect(() => {
    onDraft(draftKey ? input : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- draftKey covers the input
  }, [draftKey]);

  // After jumping to a step with an error, focus that field once it is on the page.
  React.useEffect(() => {
    const id = pendingFocus.current;
    if (!id) return;
    pendingFocus.current = null;
    focusFirstInvalid(document.getElementById(id));
  }, [at, errors]);

  const msg = (e: CvEditorError | undefined) => (!e ? undefined : e.key === "required" ? t.editor.required : e.key === "duplicate" ? t.editor.duplicate : fill(e.key === "tooLong" ? t.editor.tooLong : t.editor.tooMany, { n: e.n ?? 0 }));
  const err = (id: string) => msg(errors[id]);
  const stepName = (x: CvStep) => (x.kind === "role" ? s.roles[x.i]?.title || fill(w.roleOf, { n: x.i + 1, total: s.roles.length }) : w.steps[x.kind]);
  const sectionName = (k: CvSectionKey) => (k === "summary" ? c.editor.summary : c.sections[k]);

  const close = () => (dirty ? onDiscardRequest(onClose) : onClose());
  const goTo = (i: number) => {
    setAt(i);
    setView("edit");
    requestAnimationFrame(() => bodyRef.current?.scrollTo({ top: 0 }));
  };

  const save = async () => {
    const found = validateCvEditor(s);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      setFormError(t.editor.fix);
      pendingFocus.current = first;
      goTo(stepOfField(first, steps));
      return;
    }
    setSaving(true);
    const r = await onSave(input).catch(() => ({ ok: false as const, error: "network" }));
    setSaving(false);
    if (!r.ok) setFormError(r.error === "invalid" ? t.editor.invalid : r.error in c.errors ? c.errors[r.error as keyof C["errors"]] : c.errors.invalid);
  };

  const addSkill = () => {
    const block = skillBlock(s.skills, newSkill);
    if (block === "empty") return;
    if (block) return setSkillError(msg(block) ?? null);
    update((x) => ({ ...x, skills: [...x.skills, { key: newKey(), text: newSkill.trim() }] }), ["cv-skills"]);
    setNewSkill("");
    setSkillError(null);
  };

  const movedMsg = (to: number, total: number) => fill(t.editor.moved, { n: to + 1, total });
  /** Moves item `i` of a keyed list and keeps focus with it (QA I1). */
  const moveIn = <T extends { key: string },>(list: T[], i: number, dir: MoveDir, listId: string, apply: (next: T[]) => void) => {
    const to = dir === "up" ? i - 1 : i + 1;
    if (to < 0 || to >= list.length) return;
    apply(moveItem(list, i, dir === "up" ? -1 : 1));
    reorder.moved({ listId, id: list[i]!.key, to, total: list.length, dir, message: movedMsg(to, list.length) });
  };
  /** Removes item `i` of a keyed list; focus goes to the next/previous item or `fallback` (QA I2). */
  const removeIn = <T extends { key: string },>(list: T[], i: number, listId: string, apply: (next: T[]) => void, fallback: string) => {
    apply(list.filter((_, j) => j !== i));
    reorder.removed({ listId, ids: list.map((x) => x.key), index: i, fallback: () => document.getElementById(fallback), message: t.editor.removed });
  };
  const role = step.kind === "role" ? s.roles[step.i] : undefined;
  const setRole = (i: number, fn: (r: CvEditorState["roles"][number]) => CvEditorState["roles"][number], clear?: string[]) =>
    update((x) => ({ ...x, roles: x.roles.map((r, j) => (j === i ? fn(r) : r)) }), clear);
  const isLast = at >= steps.length - 1;

  return (
    <Sheet open onOpenChange={(o) => !o && close()}>
      <SheetContent size="wide" onCloseAutoFocus={(e) => e.preventDefault()}>
        <SheetHeader closeLabel={w.close}>
          <SheetTitle>{c.editor.title}</SheetTitle>
          <SheetDescription>
            {fill(w.stepOf, { n: at + 1, total: steps.length })} · {stepName(step)}
          </SheetDescription>
        </SheetHeader>

        <div className="v2-cved-bar">
          <div className="v2-cved-stepsel">
            <Field label={t.editor.step}>
              <Select value={String(at)} onValueChange={(x) => goTo(Number(x))} options={steps.map((x, i) => ({ value: String(i), label: `${i + 1}. ${stepName(x)}` }))} />
            </Field>
          </div>
          <div className="v2-cved-view">
            <Segmented
              ariaLabel={t.editor.view}
              value={view}
              onChange={setView}
              options={[
                { value: "edit", label: w.edit },
                { value: "preview", label: w.preview },
              ]}
            />
          </div>
        </div>
        <div className="v2-cved" data-view={view}>
          <nav className="v2-cved-nav" aria-label={t.editor.steps}>
            <ol className="v2-cved-steps">
              {steps.map((x, i) => (
                <li key={i}>
                  <button type="button" className="v2-cved-step" aria-current={i === at ? "step" : undefined} data-done={i < at ? "" : undefined} onClick={() => goTo(i)}>
                    <span className="v2-cved-num" aria-hidden="true">{i < at ? <Check size={12} /> : i + 1}</span>
                    <span className="v2-cved-step-name">{stepName(x)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <div ref={bodyRef} className="v2-cved-body" tabIndex={0} aria-label={stepName(step)}>
            <h2 className="v2-heading mb-4">{role ? [role.title, role.company].filter(Boolean).join(" · ") : stepName(step)}</h2>

            {step.kind === "intro" && (
              <div className="flex flex-col gap-4">
                <Field id="cv-label" label={c.editor.label} error={err("cv-label")} required>
                  <Input value={s.label} onChange={(e) => update((x) => ({ ...x, label: e.target.value }), ["cv-label"])} />
                </Field>
                <Field id="cv-headline" label={c.editor.headline} hint={`${s.headline.length}/${L.headline}`} error={err("cv-headline")}>
                  <Input value={s.headline} onChange={(e) => update((x) => ({ ...x, headline: e.target.value }), ["cv-headline"])} />
                </Field>
                <Field id="cv-summary" label={c.editor.summary} hint={`${s.summary.length}/${L.summary}`} error={err("cv-summary")}>
                  <Textarea rows={7} value={s.summary} onChange={(e) => update((x) => ({ ...x, summary: e.target.value }), ["cv-summary"])} />
                </Field>
              </div>
            )}

            {step.kind === "role" && role && (
              <div className="flex flex-col gap-4">
                <p className="v2-meta text-v2-fg-2">
                  {[role.start, role.end].filter(Boolean).join(" – ")} · {c.editor.facts}
                </p>
                <div className="flex flex-wrap items-center gap-2" data-reorder="cv-roles">
                  <span className="v2-meta text-v2-fg-2">{w.roleOrder}</span>
                  <span className="contents" data-reorder-item={role.key}>
                    {(["up", "down"] as const).map((dir) => (
                      <Button
                        key={dir}
                        variant="secondary"
                        data-move={dir}
                        aria-label={`${dir === "up" ? w.moveUp : w.moveDown}: ${itemName(role.title)}`}
                        disabled={dir === "up" ? step.i === 0 : step.i === s.roles.length - 1}
                        onClick={() => {
                          const i = step.i;
                          moveIn(s.roles, i, dir, "cv-roles", (roles) => update((x) => ({ ...x, roles })));
                          setAt(at + (dir === "up" ? -1 : 1));
                        }}
                      >
                        {dir === "up" ? <ArrowUp aria-hidden="true" /> : <ArrowDown aria-hidden="true" />} {dir === "up" ? w.moveUp : w.moveDown}
                      </Button>
                    ))}
                  </span>
                </div>
                {role.bullets.length === 0 && <p className="v2-meta text-v2-fg-3">{w.noBullets}</p>}
                <ol className="v2-cved-items" data-reorder={`cv-role-${role.key}`}>
                  {role.bullets.map((b, k) => {
                    const id = `cv-role-${step.i}-b-${k}`;
                    const name = `${fill(c.editor.bullets, { role: role.title })} ${k + 1}`;
                    const short = itemName(b.text) || name;
                    return (
                      <li key={b.key} className="v2-cved-item" data-reorder-item={b.key}>
                        <Field id={id} label={name} hint={`${b.text.length}/${L.bulletLength}`} error={err(id)}>
                          <Textarea rows={2} value={b.text} placeholder={w.bulletPh} onChange={(e) => setRole(step.i, (r) => ({ ...r, bullets: r.bullets.map((x, j) => (j === k ? { ...x, text: e.target.value } : x)) }), [id])} />
                        </Field>
                        <div className="v2-cved-tools">
                          <Button variant="icon" data-move="up" aria-label={`${w.moveUp}: ${short}`} disabled={k === 0} onClick={() => moveIn(role.bullets, k, "up", `cv-role-${role.key}`, (bullets) => setRole(step.i, (r) => ({ ...r, bullets })))}>
                            <ArrowUp aria-hidden="true" />
                          </Button>
                          <Button variant="icon" data-move="down" aria-label={`${w.moveDown}: ${short}`} disabled={k === role.bullets.length - 1} onClick={() => moveIn(role.bullets, k, "down", `cv-role-${role.key}`, (bullets) => setRole(step.i, (r) => ({ ...r, bullets })))}>
                            <ArrowDown aria-hidden="true" />
                          </Button>
                          <Button variant="icon" data-remove="" aria-label={`${w.remove}: ${short}`} onClick={() => removeIn(role.bullets, k, `cv-role-${role.key}`, (bullets) => setRole(step.i, (r) => ({ ...r, bullets }), [`cv-role-${step.i}-bullets`]), "cv-add-bullet")}>
                            <X aria-hidden="true" />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ol>
                {err(`cv-role-${step.i}-bullets`) && <p className="v2-meta text-v2-danger" role="alert">{err(`cv-role-${step.i}-bullets`)}</p>}
                <div>
                  <Button
                    id="cv-add-bullet"
                    variant="secondary"
                    disabledReason={role.bullets.length >= L.bullets ? fill(t.editor.tooMany, { n: L.bullets }) : undefined}
                    onClick={() => setRole(step.i, (r) => ({ ...r, bullets: [...r.bullets, { key: newKey(), text: "" }] }))}
                  >
                    <Plus aria-hidden="true" /> {w.addBullet}
                  </Button>
                </div>
              </div>
            )}

            {step.kind === "facts" && (
              <div className="flex flex-col gap-4">
                <p className="v2-meta text-v2-fg-2">{w.factsNote}</p>
                {(
                  [
                    [c.sections.education, v.doc.education.map((e) => [e.degree, e.institution, e.year].filter(Boolean).join(" · "))],
                    [c.sections.languages, v.doc.languages.map((l) => `${l.language} (${l.level})`)],
                    [c.sections.certifications, v.doc.certifications],
                    [c.sections.links, v.doc.links],
                  ] as const
                ).map(([h, items]) =>
                  items.length ? (
                    <section key={h}>
                      <h3 className="v2-label mb-1">{h}</h3>
                      <ul className="v2-body text-v2-fg-2 list-disc pl-5">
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
              <div className="flex flex-col gap-3">
                <div className="flex items-end gap-2">
                  <Field id="cv-skill-new" label={c.editor.skills} error={skillError ?? err("cv-skills")} className="min-w-0 flex-1">
                    <Input
                      value={newSkill}
                      placeholder={w.skillPh}
                      onChange={(e) => (setNewSkill(e.target.value), setSkillError(null))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSkill();
                        }
                      }}
                    />
                  </Field>
                  <Button variant="secondary" onClick={addSkill} disabled={!newSkill.trim()}>
                    <Plus aria-hidden="true" /> {w.addSkill}
                  </Button>
                </div>
                {s.skills.length > 0 && (
                  <ol className="v2-panel m-0 list-none p-0" data-reorder="cv-skills">
                    {s.skills.map((x, k) => (
                      <li key={x.key} className="v2-cved-row" data-reorder-item={x.key}>
                        <span className="v2-cved-row-n" aria-hidden="true">{k + 1}</span>
                        <span className="v2-cved-row-name">{x.text}</span>
                        {errors[`cv-skill-${k}`] && <span className="v2-meta text-v2-danger">{err(`cv-skill-${k}`)}</span>}
                        <Button variant="icon" data-move="up" aria-label={`${w.moveUp}: ${itemName(x.text)}`} disabled={k === 0} onClick={() => moveIn(s.skills, k, "up", "cv-skills", (skills) => update((y) => ({ ...y, skills })))}>
                          <ArrowUp aria-hidden="true" />
                        </Button>
                        <Button variant="icon" data-move="down" aria-label={`${w.moveDown}: ${itemName(x.text)}`} disabled={k === s.skills.length - 1} onClick={() => moveIn(s.skills, k, "down", "cv-skills", (skills) => update((y) => ({ ...y, skills })))}>
                          <ArrowDown aria-hidden="true" />
                        </Button>
                        <Button variant="icon" data-remove="" aria-label={`${w.remove}: ${itemName(x.text)}`} onClick={() => removeIn(s.skills, k, "cv-skills", (skills) => update((y) => ({ ...y, skills }), ["cv-skills", `cv-skill-${k}`]), "cv-skill-new")}>
                          <X aria-hidden="true" />
                        </Button>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}

            {step.kind === "layout" && (
              <div className="flex flex-col gap-6">
                <section>
                  <h3 className="v2-label">{w.sectionsTitle}</h3>
                  <p className="v2-meta mb-2 text-v2-fg-2">{w.sectionsHint}</p>
                  <ol className="v2-panel m-0 list-none p-0" data-reorder="cv-sections">
                    {s.order.map((k, i) => (
                      <li key={k} className="v2-cved-row" data-reorder-item={k}>
                        <span className="v2-cved-row-n" aria-hidden="true">{i + 1}</span>
                        <span className="v2-cved-row-name">{sectionName(k)}</span>
                        <Button variant="icon" data-move="up" aria-label={`${w.moveUp}: ${sectionName(k)}`} disabled={i === 0} onClick={() => moveIn(s.order.map((key) => ({ key })), i, "up", "cv-sections", (o) => update((x) => ({ ...x, order: o.map((y) => y.key as CvSectionKey) })))}>
                          <ArrowUp aria-hidden="true" />
                        </Button>
                        <Button variant="icon" data-move="down" aria-label={`${w.moveDown}: ${sectionName(k)}`} disabled={i === s.order.length - 1} onClick={() => moveIn(s.order.map((key) => ({ key })), i, "down", "cv-sections", (o) => update((x) => ({ ...x, order: o.map((y) => y.key as CvSectionKey) })))}>
                          <ArrowDown aria-hidden="true" />
                        </Button>
                      </li>
                    ))}
                  </ol>
                </section>
                <Field id="cv-template" label={c.templates.label} hint={`${c.templates.hints[s.template]} ${t.editor.templateHint}`}>
                  <Select
                    value={s.template}
                    onValueChange={(x) => update((y) => ({ ...y, template: x as CvTemplate }))}
                    options={CV_TEMPLATES.map((x) => ({ value: x, label: c.templates.names[x] }))}
                  />
                </Field>
              </div>
            )}

            {step.kind === "review" && <p className="v2-body text-v2-fg-2">{w.reviewBody}</p>}
          </div>

          <aside className="v2-cved-preview" aria-label={w.preview} tabIndex={0}>
            <CvPaper contact={contact} headline={input.doc.headline} blocks={previewBlocks(input.doc, s.order, labels)} template={s.template} />
          </aside>
        </div>

        {reorder.live}
        <SheetFooter className="v2-cved-footer">
          {formError && (
            <p className="v2-meta w-full text-v2-danger" role="alert">
              {formError}
            </p>
          )}
          <Button variant="ghost" className="v2-cved-close" onClick={close}>
            {w.close}
          </Button>
          <div className="v2-cved-footer-end">
            {at > 0 && (
              <Button variant="secondary" onClick={() => goTo(at - 1)}>
                {w.back}
              </Button>
            )}
            {isLast ? (
              <Button variant="primary" loading={saving} onClick={save}>
                {w.save}
              </Button>
            ) : (
              <>
                <Button variant="secondary" loading={saving} onClick={save}>
                  {w.save}
                </Button>
                <Button variant="primary" onClick={() => goTo(at + 1)}>
                  {w.next}
                </Button>
              </>
            )}
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/**
 * The page: same strings and order as the text export and the PDF (previewBlocks), drawn on white paper. CV Studio
 * (2026-12-14) adds the PDF's layouts: a colour band (banner) and a side column (sidebar, split) holding contacts,
 * skills, languages, certificates and links; `accent` overrides the model's colour like the PDF does.
 */
export function CvPaper({
  contact,
  headline,
  blocks,
  template,
  accent,
  contactLabel = "Contact",
}: {
  contact: { name?: string; email?: string; phone?: string; location?: string };
  headline: string;
  blocks: PreviewBlock[];
  template: CvTemplate;
  accent?: string | null;
  contactLabel?: string;
}) {
  const layout = CV_TEMPLATE_META[template]?.layout ?? "single";
  const reach = [contact.email, contact.phone, contact.location].filter(Boolean) as string[];
  const style = accent && isCvAccent(accent) ? ({ "--acc": CV_ACCENTS[accent] } as React.CSSProperties) : undefined;
  const two = layout === "sidebar" || layout === "split";
  const side = (SIDE_SECTIONS as readonly string[]);
  const block = (b: PreviewBlock, inSide = false) => (
    <div key={b.key}>
      <h4 className="v2-cv-h">{b.heading}</h4>
      {b.key === "experience" ? (
        b.roles.map((r, i) => (
          <div key={i} className="v2-cv-role">
            <p className="v2-cv-role-h">
              <span>{[r.title, r.company].filter(Boolean).join(", ")}{r.location ? `, ${r.location}` : ""}</span>
              <span className="v2-cv-role-d">{r.dates}</span>
            </p>
            {r.bullets.length > 0 && (
              <ul>
                {r.bullets.map((x, j) => (
                  <li key={j}>{x}</li>
                ))}
              </ul>
            )}
          </div>
        ))
      ) : b.key === "certifications" ? (
        <ul>
          {b.items.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      ) : "lines" in b ? (
        b.lines.map((x, i) => (
          <p key={i} className={b.key === "links" ? "v2-cv-link" : undefined}>
            {x}
          </p>
        ))
      ) : inSide && (b.key === "skills" || b.key === "languages") ? (
        // Like the PDF: one per line in the side column (a short skills list; languages always).
        b.text.split(", ").length <= 14 || b.key === "languages" ? b.text.split(/, (?![^(]*\))/).map((x, i) => <p key={i}>{x}</p>) : <p>{b.text}</p>
      ) : (
        <p>{b.text}</p>
      )}
    </div>
  );
  const name = contact.name && <p className="v2-cv-name">{contact.name}</p>;
  const head = headline && <p className="v2-cv-head">{headline}</p>;
  return (
    <div className="v2-cv-paper" data-template={template} data-layout={layout} style={style}>
      {two ? (
        <div className="v2-cv-cols">
          <div className="v2-cv-main">
            {name}
            {head}
            {blocks.filter((b) => !side.includes(b.key)).map((b) => block(b))}
          </div>
          <div className="v2-cv-side">
            {reach.length > 0 && (
              <div>
                <h4 className="v2-cv-h">{contactLabel}</h4>
                {reach.map((x) => (
                  <p key={x} className="v2-cv-link">{x}</p>
                ))}
              </div>
            )}
            {blocks.filter((b) => side.includes(b.key)).map((b) => block(b, true))}
          </div>
        </div>
      ) : (
        <>
          {layout === "banner" ? (
            <div className="v2-cv-band">
              {name}
              {reach.length > 0 && <p className="v2-cv-contact">{reach.join("  |  ")}</p>}
              {head}
            </div>
          ) : (
            <>
              {name}
              {reach.length > 0 && <p className="v2-cv-contact">{reach.join("  |  ")}</p>}
              {head}
            </>
          )}
          {blocks.map((b) => block(b))}
        </>
      )}
    </div>
  );
}
