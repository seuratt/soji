"use client";

import * as React from "react";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";
import { Button } from "@/components/app/v2/ui/button";
import { ChoiceList } from "@/components/app/v2/ui/choice-list";
import { Chip } from "@/components/app/v2/ui/chip";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { FileDrop } from "@/components/app/v2/ui/file-drop";
import { toast } from "@/components/app/v2/ui/toast";
import { applyProfileDraft, readCvForProfile } from "@/app/actions/app-profile";
import { saveWizardAnswers } from "@/app/actions/app-onboarding";
import { appLocale } from "@/lib/app/copy";
import { WIZARD_V2_COPY } from "@/lib/app/copy-wizard-v2";
import { SENIORITY, START_WHEN, WORK_TYPES, type Seniority, type StartWhen, type WorkType } from "@/lib/app/profile-wizard";
import { WORKPLACES, type WorkplaceKind } from "@/lib/jobs/workplaces";
import { callUpload, MAX_UPLOAD_BYTES } from "@/lib/app/upload-guard";
import type { ProfileDraft } from "@/lib/app/profile";
import type { PROFILE_COPY } from "@/lib/app/copy-profile";
import type { ProfileV2Copy } from "@/lib/app/copy-profile-v2";
import { CV_EXTENSIONS } from "./cv-check-dialog";

type P = (typeof PROFILE_COPY)["en"];
const ACCEPT = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** The answers the quick questions after an import ask about (Pedro 16/12): only the empty ones are asked. */
export type ImportAnswers = { workTypes: WorkType[]; workplaces: WorkplaceKind[]; startWhen: StartWhen | null; seniority: Seniority | null };

/**
 * "Importar do CV" (APP-529, kept from the v1 Perfil): upload → read → show what was found → save. Same actions as v1
 * (`readCvForProfile`, `applyProfileDraft`); nothing is saved until the person confirms.
 * Pedro 16/12: the review also shows what the CV says about profession, level, years and schooling ("Lido do CV", saved
 * only where the profile has no answer); after saving, up to 3 quick questions the CV cannot answer (kinds of work,
 * workplace, when to start), the level prefilled from the CV. "Agora não" closes without asking again.
 */
export function ImportCvDialog({ open, onOpenChange, c, pc, answers }: { open: boolean; onOpenChange: (o: boolean) => void; c: ProfileV2Copy; pc: P; paid: boolean; answers?: ImportAnswers }) {
  const { locale } = useParams<{ locale: string }>();
  const w = WIZARD_V2_COPY[appLocale(locale)];
  const router = useRouter();
  const nav = useNavigate();
  const pathname = usePathname();
  const q = useSearchParams();
  // Came from a job (the Candidatar dialog's links carry ?job=): after saving, straight back to that job, never a dead end.
  const fromJob = q?.get("job")?.match(/^[a-z0-9][a-z0-9-]{0,160}$/i)?.[0] ?? null;
  const [file, setFile] = React.useState<File | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<ProfileDraft | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [asking, setAsking] = React.useState(false);
  const [types, setTypes] = React.useState<string[]>([]);
  const [places, setPlaces] = React.useState<string[]>([]);
  const [start, setStart] = React.useState("");
  const [level, setLevel] = React.useState("");
  const k = pc.importCv;
  const d = draft?.deduced;
  // Only what is still empty is asked; the level only when the CV gave none and the profile has none.
  const ask = {
    types: !answers?.workTypes.length,
    places: !answers?.workplaces.length,
    start: !answers?.startWhen,
    level: !answers?.seniority && !d?.seniority,
  };
  const askCount = [ask.types, ask.places, ask.start, ask.level].filter(Boolean).length;
  const askAny = askCount > 0;

  const change = (o: boolean) => {
    if (!o) {
      setFile(null);
      setFileError(null);
      setDraft(null);
      setError(null);
      setAsking(false);
      setTypes([]);
      setPlaces([]);
      setStart("");
      setLevel("");
    }
    onOpenChange(o);
  };

  const finish = () => {
    change(false);
    if (fromJob && pathname) nav.push(`${pathname.replace(/\/profile\/?$/, "/jobs")}?job=${encodeURIComponent(fromJob)}&apply=1`);
    else router.refresh();
  };

  async function read(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    if (!file) return setFileError(c.importDialog.noFile);
    const fd = new FormData();
    fd.set("file", file);
    setPending(true);
    setError(null);
    const r = await callUpload(() => readCvForProfile(fd));
    setPending(false);
    if (r.ok) setDraft(r.draft);
    else setError(pc.errors[r.error]);
  }

  async function apply() {
    if (!draft || pending) return;
    setPending(true);
    const r = await applyProfileDraft(draft);
    setPending(false);
    if (!r.ok) return setError(pc.errors[r.error]);
    toast.success(pc.saved);
    // Coming from a job the person wants to apply: no detour through questions.
    if (askAny && !fromJob) setAsking(true);
    else finish();
  }

  async function saveAnswers() {
    if (pending) return;
    const payload: Record<string, unknown> = {};
    if (ask.types && types.length) payload.workTypes = types;
    if (ask.places && places.length) payload.workplaces = places;
    if (ask.start && start) payload.startWhen = start;
    if (ask.level && level) payload.seniority = level;
    if (Object.keys(payload).length) {
      setPending(true);
      const r = await saveWizardAnswers(payload).catch(() => null);
      setPending(false);
      if (!r?.ok) return setError(pc.errors.invalid);
      toast.success(pc.saved);
    }
    finish();
  }

  const deducedRows = d
    ? ([
        [k.profession, d.profession],
        [k.level, d.seniority ? w.seniority.options[d.seniority] : null],
        [k.years, d.months !== null && d.months >= 12 ? k.yearsValue.replace("{n}", String(Math.round(d.months / 12))) : d.experience ? w.exp.options[d.experience] : null],
        [k.education, d.educationLevel ? w.education.options[d.educationLevel] : null],
      ].filter((r): r is [string, string] => !!r[1]))
    : [];

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{asking ? k.askTitle : draft ? k.review : k.title}</DialogTitle>
          <DialogDescription>{asking ? k.askBody : draft ? k.replaces : k.intro}</DialogDescription>
        </DialogHeader>
        {asking ? (
          <div className="grid max-h-[60vh] gap-5 overflow-y-auto">
            {ask.types && (
              <div className="grid gap-2">
                <p id="pf-ask-types" className="v2-label">{w.workTypes.title}</p>
                <ChoiceList type="multi" labelledBy="pf-ask-types" label={w.workTypes.title} options={WORK_TYPES.map((v) => ({ value: v, label: w.workTypes.options[v] }))} value={types} onChange={setTypes} density="compact" />
              </div>
            )}
            {ask.places && (
              <div className="grid gap-2">
                <p id="pf-ask-places" className="v2-label">{w.where.workplace.title}</p>
                <ChoiceList type="multi" labelledBy="pf-ask-places" label={w.where.workplace.title} options={WORKPLACES.map((v) => ({ value: v, label: w.where.workplace.options[v] }))} value={places} onChange={setPlaces} density="compact" />
              </div>
            )}
            {ask.start && (
              <div className="grid gap-2">
                <p id="pf-ask-start" className="v2-label">{w.avail.startLabel}</p>
                <ChoiceList type="single" labelledBy="pf-ask-start" label={w.avail.startLabel} options={START_WHEN.map((v) => ({ value: v, label: w.avail.start[v] }))} value={start} onChange={setStart} density="compact" />
              </div>
            )}
            {ask.level && (
              <div className="grid gap-2">
                <p id="pf-ask-level" className="v2-label">{w.seniority.title}</p>
                <ChoiceList type="single" labelledBy="pf-ask-level" label={w.seniority.title} options={SENIORITY.map((v) => ({ value: v, label: w.seniority.options[v] }))} value={level} onChange={setLevel} density="compact" />
              </div>
            )}
          </div>
        ) : !draft ? (
          <form id="pf-import" onSubmit={read} className="grid gap-3" noValidate>
            <FileDrop
              label={c.importDialog.fileLabel}
              hint={c.importDialog.fileHint}
              accept={ACCEPT}
              extensions={CV_EXTENSIONS}
              maxBytes={MAX_UPLOAD_BYTES}
              fileName={file?.name}
              error={fileError}
              onFile={(f) => {
                setFile(f);
                setFileError(null);
              }}
              onError={(why) => {
                setFile(null);
                setFileError(why === "size" ? c.cvCheck.fileSize : c.cvCheck.fileType);
              }}
            />
          </form>
        ) : (
          <div className="grid gap-2">
            <p className="v2-label">
              {k.found
                .replace("{exp}", String(draft.experiences.length))
                .replace("{edu}", String(draft.education.length))
                .replace("{skills}", String(draft.skills.length))
                .replace("{langs}", String(draft.languages.length))}
            </p>
            {draft.headline && <p className="v2-meta">{draft.headline}</p>}
            {draft.experiences.length > 0 && (
              <ul className="v2-meta grid max-h-48 list-disc gap-0.5 overflow-y-auto pl-5">
                {draft.experiences.map((x, i) => (
                  <li key={i}>
                    {x.title}
                    {x.company ? ` · ${x.company}` : ""}
                  </li>
                ))}
              </ul>
            )}
            {deducedRows.length > 0 && (
              <div className="mt-2 grid gap-1.5">
                <p className="v2-label flex items-center gap-2">
                  {k.alsoRead} <Chip tone="brand" size="sm">{k.fromCv}</Chip>
                </p>
                <dl className="v2-meta grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                  {deducedRows.map(([label, value]) => (
                    <React.Fragment key={label}>
                      <dt className="text-v2-fg-2">{label}</dt>
                      <dd>{value}</dd>
                    </React.Fragment>
                  ))}
                </dl>
                <p className="v2-meta text-v2-fg-2">{k.alsoNote}</p>
              </div>
            )}
            {draft.confidence === "low" && <p className="v2-meta text-v2-warn">{k.lowConfidence}</p>}
          </div>
        )}
        <p role="alert" className="v2-meta text-v2-danger empty:hidden">
          {error}
        </p>
        <DialogFooter>
          {asking ? (
            <>
              <Button variant="ghost" size="lg" onClick={finish} disabled={pending}>
                {k.askSkip}
              </Button>
              <Button size="lg" loading={pending} onClick={saveAnswers}>
                {k.askSave}
              </Button>
            </>
          ) : !draft ? (
            <Button type="submit" form="pf-import" size="lg" block loading={pending} loadingLabel={k.reading}>
              {k.read}
            </Button>
          ) : (
            <Button size="lg" block loading={pending} onClick={apply}>
              {k.apply}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
