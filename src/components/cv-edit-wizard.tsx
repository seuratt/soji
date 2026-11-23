"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, X } from "lucide-react";
import { saveCvEdits, type EditInput } from "@/app/actions/cv-rebuild";
import { track } from "@/lib/track";

const FIELD = "mt-1 w-full rounded-xl border border-surface-border bg-paper px-3 py-2.5 text-sm text-text focus-visible:outline-2 focus-visible:outline-accent";
const PRIMARY = "inline-flex min-h-11 items-center justify-center rounded-full bg-accent-button px-6 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60";
const GHOST = "inline-flex min-h-11 items-center px-3 text-sm font-medium text-text-muted underline hover:text-text";

export type EditLabels = {
  open: string;
  title: string;
  intro: string;
  steps: [string, string, string, string];
  stepOf: string;
  name: string;
  email: string;
  phone: string;
  phoneHint: string;
  location: string;
  links: string;
  linksHint: string;
  headline: string;
  summary: string;
  skillsHint: string;
  skillAdd: string;
  skillAddBtn: string;
  removeSkill: string;
  removeBullet: string;
  addBullet: string;
  honesty: string;
  back: string;
  next: string;
  save: string;
  saving: string;
  close: string;
  reset: string;
  resetConfirm: string;
  saved: string;
  errors: { limit: string; window: string; generic: string };
};

export type EditInitial = {
  contact: { name?: string; email?: string; phone?: string; location?: string };
  headline: string;
  summary: string;
  skills: string[];
  experience: { company: string; title: string; start: string; end: string; bullets: string[] }[];
  links: string[];
};

/**
 * "Adjust my CV": the same dialog pattern as the first wizard, focused on what the person may want to change
 * (name and contact, headline and summary, skills, the bullets of each role). Saving rebuilds the PDF at once.
 */
export function CvEditWizard({ token, labels, initial, disabled }: { token: string; labels: EditLabels; initial: EditInitial; disabled: boolean }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [contact, setContact] = useState(initial.contact);
  const [headline, setHeadline] = useState(initial.headline);
  const [summary, setSummary] = useState(initial.summary);
  const [skills, setSkills] = useState(initial.skills);
  const [newSkill, setNewSkill] = useState("");
  const [links, setLinks] = useState(initial.links.join("\n"));
  const [exp, setExp] = useState(initial.experience.map((e) => e.bullets));
  const total = labels.steps.length;

  // The page re-renders after a save and this component starts over, so the "saved" note travels through sessionStorage.
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem("cv-edit-saved") === token) {
        window.sessionStorage.removeItem("cv-edit-saved");
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setDone(true);
      }
    } catch {
      /* storage unavailable: the preview still shows the change */
    }
  }, [token]);

  const open = () => {
    setStep(0);
    setError(null);
    setDone(false);
    dialog.current?.showModal();
    track("cv_edit_open");
  };
  const close = () => dialog.current?.close();
  const addSkill = () => {
    const v = newSkill.trim().slice(0, 60);
    if (v && skills.length < 30 && !skills.some((s) => s.toLowerCase() === v.toLowerCase())) setSkills([...skills, v]);
    setNewSkill("");
  };
  const submit = (reset = false) => {
    setError(null);
    const input: EditInput = {
      contact,
      headline,
      summary,
      skills,
      experience: exp.map((bullets) => ({ bullets })),
      links: links.split(/\r?\n/),
      reset,
    };
    start(async () => {
      const r = await saveCvEdits(token, input);
      if (!r.ok) {
        setError(labels.errors[r.code ?? "generic"]);
        return;
      }
      track("cv_edit_save", { reset });
      try {
        window.sessionStorage.setItem("cv-edit-saved", token);
      } catch {
        /* ignore */
      }
      setDone(true);
      close();
      router.refresh();
    });
  };

  return (
    <>
      <button type="button" onClick={open} disabled={disabled} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-text hover:bg-white/[0.04] disabled:opacity-60">
        <Pencil className="size-4" aria-hidden />
        {labels.open}
      </button>
      {done && <p role="status" className="self-center text-sm text-accent-strong">{labels.saved}</p>}
      <dialog ref={dialog} aria-labelledby="edit-title" className="cv-dialog cv-dialog-fixed overflow-hidden rounded-none border border-surface-border bg-paper p-0 text-text sm:rounded-3xl">
        <div className="flex h-full max-h-[100dvh] flex-col">
          <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div>
              <p className="text-xs font-medium text-text-muted">{labels.stepOf.replace("{n}", String(step + 1)).replace("{total}", String(total))}</p>
              <h2 id="edit-title" className="font-display text-xl font-semibold">{labels.steps[step]}</h2>
            </div>
            <button type="button" onClick={close} aria-label={labels.close} className="inline-flex size-11 items-center justify-center rounded-full text-text-muted hover:bg-white/[0.06] hover:text-text">
              <X className="size-5" aria-hidden />
            </button>
          </header>
          <div className="h-1 bg-white/[0.06]" aria-hidden>
            <div className="h-full bg-accent-button transition-[width]" style={{ width: `${((step + 1) / total) * 100}%` }} />
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
            {step === 0 && (
              <div className="space-y-4">
                <p className="text-sm text-text-muted">{labels.intro}</p>
                {(
                  [
                    ["name", labels.name, "name", "text"],
                    ["email", labels.email, "email", "email"],
                    ["phone", labels.phone, "tel", "tel"],
                    ["location", labels.location, "address-level2", "text"],
                  ] as const
                ).map(([k, label, ac, type]) => (
                  <label key={k} className="block text-sm font-medium text-text">
                    {label}
                    <input type={type} autoComplete={ac} maxLength={120} value={contact[k] ?? ""} onChange={(e) => setContact({ ...contact, [k]: e.target.value })} className={FIELD} />
                    {k === "phone" && <span className="mt-1 block text-xs font-normal text-text-muted">{labels.phoneHint}</span>}
                  </label>
                ))}
                <label className="block text-sm font-medium text-text">
                  {labels.links}
                  <textarea rows={3} value={links} onChange={(e) => setLinks(e.target.value)} className={FIELD} />
                  <span className="mt-1 block text-xs font-normal text-text-muted">{labels.linksHint}</span>
                </label>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <label className="block text-sm font-medium text-text">
                  {labels.headline}
                  <input lang="en" maxLength={120} value={headline} onChange={(e) => setHeadline(e.target.value)} className={FIELD} />
                </label>
                <label className="block text-sm font-medium text-text">
                  {labels.summary}
                  <textarea lang="en" rows={8} maxLength={600} value={summary} onChange={(e) => setSummary(e.target.value)} className={FIELD} />
                  <span className="mt-1 block text-right text-xs font-normal text-text-muted">{summary.length}/600</span>
                </label>
                <p className="text-xs text-text-muted">{labels.honesty}</p>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <p className="text-sm text-text-muted">{labels.skillsHint}</p>
                <ul lang="en" className="flex flex-wrap gap-2">
                  {skills.map((s) => (
                    <li key={s} className="inline-flex items-center gap-1 rounded-full border border-line bg-white/[0.04] py-1 pl-3 pr-1 text-sm">
                      {s}
                      <button type="button" aria-label={labels.removeSkill.replace("{skill}", s)} onClick={() => setSkills(skills.filter((x) => x !== s))} className="inline-flex size-7 items-center justify-center rounded-full text-text-muted hover:bg-white/[0.08] hover:text-text">
                        <X className="size-3.5" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2">
                  <input
                    lang="en"
                    maxLength={60}
                    aria-label={labels.skillAdd}
                    placeholder={labels.skillAdd}
                    value={newSkill}
                    onChange={(e) => setNewSkill(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addSkill();
                      }
                    }}
                    className={`${FIELD} mt-0`}
                  />
                  <button type="button" onClick={addSkill} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-line px-4 text-sm font-semibold hover:bg-white/[0.04]">
                    {labels.skillAddBtn}
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-6">
                <p className="text-xs text-text-muted">{labels.honesty}</p>
                {initial.experience.map((e, i) => (
                  <fieldset key={`${e.company}-${i}`} className="space-y-2">
                    <legend className="text-sm font-semibold text-text">
                      <span lang="en">{e.title}, {e.company}</span> <span className="font-normal text-text-muted">({e.start} - {e.end})</span>
                    </legend>
                    {exp[i].map((b, j) => (
                      <div key={j} className="flex items-start gap-2">
                        <textarea
                          lang="en"
                          rows={3}
                          maxLength={300}
                          aria-label={`${e.company} ${j + 1}`}
                          value={b}
                          onChange={(ev) => setExp(exp.map((list, k) => (k === i ? list.map((x, m) => (m === j ? ev.target.value : x)) : list)))}
                          className={`${FIELD} mt-0`}
                        />
                        <button type="button" aria-label={labels.removeBullet} onClick={() => setExp(exp.map((list, k) => (k === i ? list.filter((_, m) => m !== j) : list)))} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted hover:bg-white/[0.06] hover:text-text">
                          <X className="size-4" aria-hidden />
                        </button>
                      </div>
                    ))}
                    {exp[i].length < 8 && (
                      <button type="button" onClick={() => setExp(exp.map((list, k) => (k === i ? [...list, ""] : list)))} className={GHOST}>
                        + {labels.addBullet}
                      </button>
                    )}
                  </fieldset>
                ))}
              </div>
            )}
          </div>

          <footer className="border-t border-line px-5 py-4 sm:px-6">
            {error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
            <div className="flex flex-wrap items-center gap-3">
              {step > 0 ? (
                <button type="button" onClick={() => setStep(step - 1)} className={GHOST}>{labels.back}</button>
              ) : (
                <button type="button" onClick={() => { if (window.confirm(labels.resetConfirm)) submit(true); }} disabled={pending} className={GHOST}>{labels.reset}</button>
              )}
              {step < total - 1 ? (
                <button type="button" onClick={() => setStep(step + 1)} className={`${PRIMARY} ml-auto`}>{labels.next}</button>
              ) : (
                <button type="button" onClick={() => submit(false)} disabled={pending} className={`${PRIMARY} ml-auto`}>{pending ? labels.saving : labels.save}</button>
              )}
            </div>
          </footer>
        </div>
      </dialog>
    </>
  );
}
