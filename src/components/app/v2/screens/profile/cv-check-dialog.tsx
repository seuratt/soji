"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { Chip } from "@/components/app/v2/ui/chip";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { FileDrop } from "@/components/app/v2/ui/file-drop";
import { ProgressRing } from "@/components/app/v2/ui/progress-ring";
import { useUpgrade } from "@/components/app/v2/trial/trial-dialog";
import { runCvCheck, type CheckResult } from "@/app/actions/app-cv-check";
import { callUpload, MAX_UPLOAD_BYTES } from "@/lib/app/upload-guard";
import type { CVCHECK_COPY } from "@/lib/app/copy-cvcheck";
import type { ProfileV2Copy } from "@/lib/app/copy-profile-v2";

type K = (typeof CVCHECK_COPY)["en"];
type Ok = Extract<CheckResult, { ok: true }>;
const TONE = { critical: "no", warning: "warn", info: "neutral" } as const;
export const CV_EXTENSIONS = [".pdf", ".docx"];
const ACCEPT = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/**
 * CV check in Perfil v2 (APP-529): the same rule engine, monthly limit and server action as v1 (`runCvCheck`), in a
 * library Dialog. Upload a file (FileDrop) or use the CV kept in the profile; the result (score, categories, what to
 * fix first) stays in the dialog. With no checks left (free plan), the dialog explains it and offers Pro through
 * `useUpgrade()` (never a grey button). `onLeft` reports the new count so the page meta follows.
 */
export function CvCheckDialog({
  open,
  onOpenChange,
  c,
  k,
  left,
  hasProfileCv,
  onLeft,
  returnFocus,
  cut = null,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  c: ProfileV2Copy;
  k: K;
  left: number | "unlimited";
  hasProfileCv: boolean;
  onLeft: (left: number | "unlimited") => void;
  /** Where focus goes on close when the dialog was opened by `?check=1` (no opener on the page): the CV check row. */
  returnFocus?: () => HTMLElement | null;
  /** Onda B "cvcheck" moment (free plan): the first `n` problems, then "N more problems · Fix them all with Pro". */
  cut?: CheckCut | null;
}) {
  const opener = React.useRef<HTMLElement | null>(null);
  const router = useRouter();
  const upgrade = useUpgrade();
  const [file, setFile] = React.useState<File | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [useProfile, setUseProfile] = React.useState(hasProfileCv);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [res, setRes] = React.useState<Ok | null>(null);
  const blocked = left === 0 && !res;

  const reset = () => {
    setFile(null);
    setFileError(null);
    setUseProfile(hasProfileCv);
    setError(null);
    setRes(null);
  };
  const change = (o: boolean) => {
    if (!o) reset();
    onOpenChange(o);
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    if (!file && !useProfile) return setError(c.cvCheck.noFile);
    const fd = new FormData();
    if (file) fd.set("file", file);
    else fd.set("useProfile", "1");
    setPending(true);
    const r = await callUpload(() => runCvCheck(fd));
    setPending(false);
    if (!r.ok) return setError(k.errors[r.error] ?? k.errors.file_unreadable);
    setRes(r);
    onLeft(r.left);
    router.refresh();
  }

  const leftText = left === "unlimited" ? k.unlimited : k.left.replace("{n}", String(left));

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent
        wide={!!res}
        onOpenAutoFocus={() => {
          opener.current = document.activeElement as HTMLElement | null;
        }}
        onCloseAutoFocus={(ev) => {
          const o = opener.current;
          if (o && o.isConnected && o !== document.body && !o.matches("main, #app-main")) return;
          const f = returnFocus?.();
          if (!f) return;
          ev.preventDefault();
          f.focus({ preventScroll: true });
        }}
      >
        {/* Always mounted, so the result is read when it arrives (QA M3). */}
        <p className="sr-only" aria-live="polite">
          {pending ? k.running : res ? c.cvCheck.announce.replace("{n}", String(res.score)) : ""}
        </p>
        <DialogHeader>
          <DialogTitle>{k.title}</DialogTitle>
          <DialogDescription>{res ? k.intro : `${k.intro} ${leftText}.`}</DialogDescription>
        </DialogHeader>

        {blocked ? (
          <div className="grid gap-2">
            <p className="v2-label">{k.limitTitle}</p>
            <p className="v2-meta">{k.limitBody}</p>
            <div>
              <Button
                variant="link"
                onClick={() => {
                  change(false);
                  upgrade.gate();
                }}
              >
                {upgrade.trialAvailable ? c.cvCheck.trial : c.cvCheck.plan}
              </Button>
            </div>
          </div>
        ) : res ? (
          <CheckResultView res={res} k={k} cut={cut} />
        ) : (
          <form id="pf-cvcheck" onSubmit={submit} className="grid gap-4" noValidate>
            <FileDrop
              label={c.cvCheck.fileLabel}
              hint={c.cvCheck.fileHint}
              accept={ACCEPT}
              extensions={CV_EXTENSIONS}
              maxBytes={MAX_UPLOAD_BYTES}
              fileName={file?.name}
              error={fileError}
              onFile={(f) => {
                setFile(f);
                setFileError(null);
                setError(null);
                setUseProfile(false);
              }}
              onError={(why) => {
                setFile(null);
                setFileError(why === "size" ? c.cvCheck.fileSize : c.cvCheck.fileType);
              }}
            />
            {hasProfileCv && (
              <Checkbox
                label={k.useProfile}
                checked={useProfile}
                onCheckedChange={(v) => {
                  setUseProfile(v === true);
                  if (v === true) setFile(null);
                }}
              />
            )}
            <p className="v2-caption flex items-start gap-1.5">
              <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
              {k.privacy}
            </p>
            <p role="alert" className="v2-meta text-v2-danger empty:hidden">
              {error}
            </p>
          </form>
        )}

        {!blocked && (
          <DialogFooter>
            {res ? (
              <Button variant="secondary" block onClick={reset}>
                {c.cvCheck.again}
              </Button>
            ) : (
              <Button type="submit" form="pf-cvcheck" size="lg" block loading={pending} loadingLabel={k.running}>
                {k.run}
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Score, categories and what to fix first. No frames inside the dialog: one list separated by hairlines. */
export type CheckCut = { n: number; text: string; cta: string; href: string };

export function CheckResultView({ res, k, cut = null }: { res: Ok; k: K; cut?: CheckCut | null }) {
  const shown = cut && res.findings.length > cut.n ? res.findings.slice(0, cut.n) : res.findings;
  const more = res.findings.length - shown.length;
  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-4">
        <ProgressRing value={res.score} size="lg" />
        <div className="min-w-0">
          <p className="v2-heading">
            {k.score}: <span className="num">{res.score}</span>
            <span className="v2-meta">{k.outOf}</span>
          </p>
          <dl className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5">
            {res.categories.map((x) => (
              <React.Fragment key={x.key}>
                <dt className="v2-meta">{k.categories[x.key] ?? x.key}</dt>
                <dd className="v2-meta num text-v2-fg-2">
                  {x.score}/{x.max}
                </dd>
              </React.Fragment>
            ))}
          </dl>
        </div>
      </div>
      <section aria-label={k.issues}>
        <h3 className="v2-heading mb-2">{k.issues}</h3>
        {res.findings.length === 0 ? (
          <p className="v2-meta">{k.none}</p>
        ) : (
          <ol className="grid">
            {shown.map((f, i) => (
              <li key={f.id} className={i ? "grid gap-1 border-t border-[var(--v2-border)] py-3" : "grid gap-1 pb-3"}>
                <p className="v2-label flex items-start gap-2">
                  <Chip tone={TONE[f.severity]} size="sm">
                    {k.severity[f.severity]}
                  </Chip>
                  <span>{f.title}</span>
                </p>
                {f.why && (
                  <p className="v2-meta">
                    <b className="font-[550] text-v2-fg-2">{k.why}:</b> {f.why}
                  </p>
                )}
                {f.fix && (
                  <p className="v2-meta">
                    <b className="font-[550] text-v2-fg-2">{k.fix}:</b> {f.fix}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
        {cut && more > 0 && (
          <p className="v2-meta mt-1" data-onda-b-moment="cvcheck">
            {cut.text.replace("{n}", String(more))}{" "}
            <Button variant="link" size="sm" asChild>
              <a href={cut.href}>{cut.cta}</a>
            </Button>
          </p>
        )}
      </section>
    </div>
  );
}
