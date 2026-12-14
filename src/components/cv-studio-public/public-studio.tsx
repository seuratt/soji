"use client";

import * as React from "react";
import { Check, FileText } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { FileDrop } from "@/components/app/v2/ui/file-drop";
import { Field, Textarea } from "@/components/app/v2/ui/field";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { BrandMark } from "@/components/app/v2/ui/brand-mark";
import { CvStudio } from "@/components/app/v2/screens/profile/cv-editor/cv-studio";
import { CV_COPY } from "@/lib/app/copy-cv";
import { studioCopy } from "@/lib/app/copy-cv-studio";
import type { PublicStudioCopy } from "@/lib/app/copy-cv-studio-public";
import { appPath } from "@/lib/app/copy";
import { clearPublicDraft, isEmptyDraft, readPublicDraft, writePublicDraft } from "@/lib/cv/public-draft";
import { MAX_RESUME_BYTES } from "@/lib/cv/constants";
import type { StudioInput } from "@/lib/app/cv-studio";
import type { Contact, CvDoc } from "@/lib/cv/render";
import { checkPublicCvDraft, publicCvFromUpload } from "@/app/actions/cv-studio-public";

type Start = { doc: CvDoc; contact: Contact; template?: string; sectionOrder?: string[]; accent?: string | null; label?: string };
const EMPTY: CvDoc = { headline: "", summary: "", experience: [], education: [], skills: [], languages: [], certifications: [], links: [] };

/**
 * Public CV Studio (Pedro 2026-12-14): upload / paste / blank → the App's CV Studio in public mode. The draft stays in
 * localStorage (public-draft.ts); saving, the PDF and the full check open a dialog that sends the person to sign up,
 * and the App imports the draft after that (cv-draft-import.tsx).
 */
export function PublicCvStudio({ locale, copy }: { locale: "en" | "pt" | "es"; copy: PublicStudioCopy }) {
  const [start, setStart] = React.useState<Start | null>(null);
  const [saved, setSaved] = React.useState<StudioInput | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [text, setText] = React.useState("");
  const [gate, setGate] = React.useState<null | "save" | "pdf" | "check">(null);
  const [round, setRound] = React.useState(0);

  React.useEffect(() => {
    const d = readPublicDraft();
    // Reading localStorage needs the browser, so it happens after the first paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of browser storage on mount
    if (d && !isEmptyDraft(d.input)) setSaved(d.input);
  }, []);

  const open = (s: Start) => {
    setStart(s);
    setRound((n) => n + 1);
    setError(null);
    window.scrollTo({ top: 0 });
  };

  const read = async (fd: FormData) => {
    setBusy(true);
    setError(null);
    const r = await publicCvFromUpload(fd).catch(() => ({ ok: false as const, error: "failed" as const }));
    setBusy(false);
    if (r.ok) open({ doc: r.doc, contact: r.contact, label: r.contact.name ? `CV ${r.contact.name}`.slice(0, 80) : undefined });
    else setError(copy.errors[r.error]);
  };

  const onFile = (f: File) => {
    setFileName(f.name);
    const fd = new FormData();
    fd.set("file", f);
    void read(fd);
  };

  const next = appPath(locale, "/profile#cvs");
  const registerHref = `${appPath(locale, "/register")}?src=cv-studio`;
  const loginHref = `${appPath(locale, "/login")}?next=${encodeURIComponent(next)}`;

  if (start) {
    const s = studioCopy(locale);
    return (
      <>
        <CvStudio
          key={round}
          v={{ label: start.label ?? "CV", doc: start.doc, template: start.template ?? "classic", sectionOrder: start.sectionOrder ?? [], contact: start.contact, accent: start.accent ?? null, locale: "en" }}
          c={CV_COPY[locale]}
          s={s}
          locale={locale}
          initial={null}
          onDraft={() => {}}
          onClose={() => {}}
          onDiscardRequest={(discard) => discard()}
          onSave={async () => ({ ok: false, error: "network" })}
          onCheck={(d) => checkPublicCvDraft(d, locale)}
          fallbackContact={start.contact}
          pdfHref=""
          gate={{
            title: copy.title,
            sub: copy.editorSub,
            saveLabel: copy.saveLabel,
            footNote: copy.footNote,
            lockedTitle: copy.lockedTitle,
            lockedCta: copy.lockedCta,
            onChange: (input) => writePublicDraft(input, locale),
            headEnd: (
              <Button
                variant="ghost"
                onClick={() => {
                  clearPublicDraft();
                  setSaved(null);
                  setStart(null);
                }}
              >
                {copy.startOver}
              </Button>
            ),
            onNeedAccount: (why, input) => {
              writePublicDraft(input, locale);
              setGate(why);
            },
          }}
        />
        <Dialog open={gate !== null} onOpenChange={(o) => !o && setGate(null)}>
          <DialogContent>
            <DialogHeader closeLabel={copy.gateCancel}>
              <DialogTitle>{gate ? copy.gateTitle[gate] : ""}</DialogTitle>
              <DialogDescription>{copy.gateBody}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" asChild>
                <a href={loginHref}>{copy.gateLogin}</a>
              </Button>
              <Button variant="primary" asChild>
                <a href={registerHref}>{copy.gateRegister}</a>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <div className="v2-studio-start">
      <div className="v2-studio-start-head">
        <a href={locale === "en" ? "/" : `/${locale}`} className="v2-studio-start-logo" aria-label="SOJI">
          <span className="v2-logo">
            <BrandMark />
          </span>
          <span>SOJI</span>
        </a>
        <h1 className="v2-studio-start-title">{copy.h1}</h1>
        <p className="v2-studio-start-sub">{copy.sub}</p>
        <ul className="v2-studio-start-points">
          {copy.points.map((p) => (
            <li key={p}>
              <Check aria-hidden="true" /> {p}
            </li>
          ))}
        </ul>
      </div>

      {saved && (
        <div className="v2-studio-resume" role="status">
          <FileText aria-hidden="true" />
          <p className="v2-label m-0 flex-1">{copy.resume}</p>
          <Button
            variant="ghost"
            onClick={() => {
              clearPublicDraft();
              setSaved(null);
            }}
          >
            {copy.resumeDrop}
          </Button>
          <Button variant="primary" onClick={() => open({ doc: saved.doc, contact: saved.contact, template: saved.template, sectionOrder: saved.sectionOrder, accent: saved.accent, label: saved.label })}>
            {copy.resumeGo}
          </Button>
        </div>
      )}

      <div className="v2-studio-start-card">
        <FileDrop
          label={busy ? copy.reading : copy.upload}
          hint={copy.uploadHint}
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          extensions={[".pdf", ".docx"]}
          maxBytes={MAX_RESUME_BYTES}
          fileName={busy ? null : fileName}
          disabled={busy}
          error={error}
          onFile={onFile}
          onError={(why) => setError(copy.errors[why === "size" ? "size" : "type"])}
        />
        <Field label={copy.paste}>
          <Textarea rows={5} value={text} placeholder={copy.pastePlaceholder} onChange={(e) => setText(e.target.value)} disabled={busy} />
        </Field>
        <div className="v2-studio-start-actions">
          <Button variant="ghost" disabled={busy} onClick={() => open({ doc: EMPTY, contact: { name: "" } })}>
            {copy.blank}
          </Button>
          <Button
            variant="primary"
            disabled={busy || text.trim().length < 50}
            loading={busy && !fileName}
            onClick={() => {
              setFileName(null);
              const fd = new FormData();
              fd.set("text", text);
              void read(fd);
            }}
          >
            {copy.pasteGo}
          </Button>
        </div>
      </div>
    </div>
  );
}
