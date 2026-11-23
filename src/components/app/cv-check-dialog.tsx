"use client";

import { useState, useTransition } from "react";
import { FileUp, ListChecks, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { FileDrop } from "./file-drop";
import { GoalRing } from "./goal-ring";
import { Pill } from "./states";
import { runCvCheck } from "@/app/actions/app-cv-check";
import { analyzeVersion } from "@/app/actions/app-cv";
import { callUpload, fileTooLarge } from "@/lib/app/upload-guard";
import type { CV_COPY } from "@/lib/app/copy-cv";

type C = (typeof CV_COPY)["en"];
type Result = { score: number | null; insufficient?: boolean; categories: { key: string; score: number; max: number }[]; findings: { id: string; severity: string; title: string; why: string; fix: string }[] };

/**
 * "Check a CV" on the CVs page (spec 2026-11-12 §2): upload a file (same engine and monthly rule as the CV check) or pick one
 * of the person's versions (never uses the monthly checks). The result stays in the modal.
 */
export function CvCheckDialog({ c, versions, onClose }: { c: C; versions: { id: string; label: string }[]; onClose: () => void }) {
  const [tab, setTab] = useState<"version" | "upload">(versions.length ? "version" : "upload");
  const [versionId, setVersionId] = useState(versions[0]?.id ?? "");
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const k = c.check;

  const run = (fd?: FormData) =>
    start(async () => {
      setErr(null);
      setRes(null);
      if (tab === "version") {
        const r = await analyzeVersion(versionId);
        if (r.ok) setRes(r);
        else setErr(k.errors[r.error]);
        return;
      }
      if (!fd) return;
      if (fileTooLarge(fd)) return setErr(k.errors.file_too_large);
      const r = await callUpload(() => runCvCheck(fd));
      if (r.ok) setRes(r);
      else setErr(k.errors[r.error as keyof typeof k.errors] ?? k.errors.file_unreadable);
    });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{k.title}</DialogTitle>
          <DialogDescription>{k.fileCounts}</DialogDescription>
        </DialogHeader>
        <div className="inline-flex gap-0.5 justify-self-start rounded-lg bg-muted p-[3px]" role="tablist">
          {(["version", "upload"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              disabled={t === "version" && !versions.length}
              onClick={() => {
                setTab(t);
                setRes(null);
                setErr(null);
              }}
              className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-sm text-muted-foreground disabled:opacity-50", tab === t && "bg-card text-foreground shadow-xs")}
            >
              {t === "version" ? <ListChecks className="size-4" /> : <FileUp className="size-4" />}
              {t === "version" ? k.version : k.upload}
            </button>
          ))}
        </div>

        {tab === "version" ? (
          <div className="grid gap-2">
            <Label htmlFor="ck-version">{k.pick}</Label>
            <div className="flex gap-2">
              <select id="ck-version" value={versionId} onChange={(e) => setVersionId(e.target.value)} className="h-10 min-w-0 flex-1 rounded-md border bg-card px-2 text-sm">
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
              <Button className="bg-brand-button text-white hover:bg-brand-button/90" disabled={pending || !versionId} onClick={() => run()}>
                {pending ? k.running : k.run}
              </Button>
            </div>
          </div>
        ) : (
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              run(new FormData(e.currentTarget));
            }}
          >
            <FileDrop label={k.upload} hint={k.uploadHint} required />
            <Button type="submit" className="justify-self-start bg-brand-button text-white hover:bg-brand-button/90" disabled={pending}>
              {pending ? k.running : k.run}
            </Button>
          </form>
        )}

        <div aria-live="polite" aria-busy={pending}>
          {pending && <Loader2 className="size-5 animate-spin text-muted-foreground motion-reduce:animate-none" aria-hidden />}
          {err && <p className="text-sm text-destructive">{err}</p>}
          {res && <CheckResultView res={res} c={c} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CheckResultView({ res, c }: { res: Result; c: C }) {
  return (
    <div className="flex flex-col gap-4 border-t pt-4">
      {res.insufficient && <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">{c.score.thin}</p>}
      <div className="flex items-center gap-4">
        {res.score !== null ? (
          <GoalRing percent={res.score} size={64} suffix="" label={`${c.score.label}: ${res.score}`} />
        ) : (
          <span className="grid size-16 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground" aria-label={c.score.none}>
            —
          </span>
        )}
        <ul className="grid flex-1 grid-cols-2 gap-x-4 gap-y-1 text-xs">
          {res.categories.map((x) => (
            <li key={x.key} className="flex justify-between gap-2">
              <span className="text-muted-foreground">{c.score.categories[x.key as keyof C["score"]["categories"]] ?? x.key}</span>
              <span className="tabular-nums">
                {x.score}/{x.max}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <section>
        <h3 className="mb-2 text-sm font-semibold">{c.score.improve}</h3>
        {res.findings.length === 0 ? (
          <p className="text-sm text-muted-foreground">{c.score.empty}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {res.findings.map((f) => (
              <li key={f.id} className="rounded-lg border p-3">
                <p className="flex items-center gap-2 text-sm font-medium">
                  <Pill tone={f.severity === "critical" ? "danger" : f.severity === "warning" ? "warning" : "info"}>{f.severity === "critical" ? "!" : f.severity === "warning" ? "•" : "i"}</Pill>
                  {f.title}
                </p>
                {f.why && <p className="mt-1 text-xs text-muted-foreground">{f.why}</p>}
                {f.fix && <p className="mt-1 text-xs">{f.fix}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
