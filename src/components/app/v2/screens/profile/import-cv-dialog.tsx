"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";
import { Button } from "@/components/app/v2/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { FileDrop } from "@/components/app/v2/ui/file-drop";
import { toast } from "@/components/app/v2/ui/toast";
import { applyProfileDraft, readCvForProfile } from "@/app/actions/app-profile";
import { callUpload, MAX_UPLOAD_BYTES } from "@/lib/app/upload-guard";
import type { ProfileDraft } from "@/lib/app/profile";
import type { PROFILE_COPY } from "@/lib/app/copy-profile";
import type { ProfileV2Copy } from "@/lib/app/copy-profile-v2";
import { CV_EXTENSIONS } from "./cv-check-dialog";

type P = (typeof PROFILE_COPY)["en"];
const ACCEPT = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/**
 * "Importar do CV" (APP-529, kept from the v1 Perfil): upload → read → show what was found → save. Same actions as v1
 * (`readCvForProfile`, `applyProfileDraft`); nothing is saved until the person confirms.
 */
export function ImportCvDialog({ open, onOpenChange, c, pc }: { open: boolean; onOpenChange: (o: boolean) => void; c: ProfileV2Copy; pc: P; paid: boolean }) {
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
  const k = pc.importCv;

  const change = (o: boolean) => {
    if (!o) {
      setFile(null);
      setFileError(null);
      setDraft(null);
      setError(null);
    }
    onOpenChange(o);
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
    change(false);
    if (fromJob && pathname) nav.push(`${pathname.replace(/\/profile\/?$/, "/jobs")}?job=${encodeURIComponent(fromJob)}&apply=1`);
    else router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{draft ? k.review : k.title}</DialogTitle>
          <DialogDescription>{draft ? k.replaces : k.intro}</DialogDescription>
        </DialogHeader>
        {!draft ? (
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
            {draft.confidence === "low" && <p className="v2-meta text-v2-warn">{k.lowConfidence}</p>}
          </div>
        )}
        <p role="alert" className="v2-meta text-v2-danger empty:hidden">
          {error}
        </p>
        <DialogFooter>
          {!draft ? (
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
