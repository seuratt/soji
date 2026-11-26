"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/app/v2/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { FileDrop } from "@/components/app/v2/ui/file-drop";
import { List } from "@/components/app/v2/ui/list";
import { toast } from "@/components/app/v2/ui/toast";
import { importApplications } from "@/app/actions/app-platforms";
import { readApplicationsCsv, type ImportedApplication } from "@/lib/app/csv-import";
import { parseCsv } from "@/lib/app/csv-parse";
import type { ApplicationStatus } from "@/lib/app/profile-schema";
import type { APPLICATIONS_COPY } from "@/lib/app/copy-applications";

type C = (typeof APPLICATIONS_COPY)["en"];

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
export const IMPORT_MAX_BYTES = 2_000_000;
const PREVIEW_ROWS = 5;

type Parsed = { rows: ImportedApplication[]; skipped: number; cols: string[] };

/**
 * "Importar candidaturas" (APP-520, carried over from APP-519): FileDrop (library) → the file is read in the browser
 * with `readApplicationsCsv` → preview of the first rows and the columns found → "Importar N" calls `importApplications`,
 * which checks every row again and keeps the free plan at 15 active (`limited`). Nothing is written before "Importar".
 */
export function ImportDialog({ open, onOpenChange, c }: { open: boolean; onOpenChange: (o: boolean) => void; c: C }) {
  const t = c.v2.importDialog;
  const router = useRouter();
  const [file, setFile] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [parsed, setParsed] = React.useState<Parsed | null>(null);
  const [pending, setPending] = React.useState(false);

  const reset = () => {
    setFile(null);
    setError(null);
    setParsed(null);
  };

  const read = async (f: File) => {
    setError(null);
    setFile(f.name);
    const text = await f.slice(0, IMPORT_MAX_BYTES).text();
    const r = readApplicationsCsv(text);
    const header = parseCsv(text.slice(0, 5000))[0] ?? [];
    const cols = Object.values(r.columns ?? {})
      .filter((i) => i >= 0)
      .sort((a, b) => a - b)
      .map((i) => header[i]?.trim())
      .filter((x): x is string => !!x);
    setParsed({ rows: r.rows, skipped: r.skipped, cols });
    if (!r.rows.length) setError(t.none);
  };

  const submit = async () => {
    if (!parsed?.rows.length || pending) return;
    setPending(true);
    const r = await importApplications(parsed.rows).catch(() => null);
    setPending(false);
    if (!r?.ok) {
      toast.error(t.error);
      return;
    }
    toast.success(fill(t.done, { n: r.added ?? 0, skipped: (r.skipped ?? 0) + parsed.skipped }));
    if (r.limited) toast(fill(t.limited, { n: r.limited }));
    reset();
    onOpenChange(false);
    router.refresh();
  };

  const status = (s: string) => c.status[s as ApplicationStatus] ?? s;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.intro}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <FileDrop
            label={t.file}
            hint={t.fileHint}
            accept=".csv,text/csv"
            extensions={[".csv", ".txt"]}
            maxBytes={IMPORT_MAX_BYTES}
            fileName={file}
            error={error}
            disabled={pending}
            onFile={(f) => void read(f)}
            onError={(why) => {
              setParsed(null);
              setFile(null);
              setError(why === "size" ? t.tooBig : t.wrongType);
            }}
          />
          {parsed && parsed.rows.length > 0 && (
            <div className="flex flex-col gap-2" aria-live="polite">
              <p className="v2-label num">{fill(t.preview, { n: parsed.rows.length, skipped: parsed.skipped })}</p>
              {parsed.cols.length > 0 && <p className="v2-caption">{fill(t.columns, { cols: parsed.cols.join(", ") })}</p>}
              <List>
                <ul className="m-0 list-none divide-y divide-v2-border p-0">
                  {parsed.rows.slice(0, PREVIEW_ROWS).map((r, i) => (
                    <li key={i} className="v2-meta truncate px-4 py-2.5">
                      {[r.title, r.company, status(r.status), r.appliedAt].filter(Boolean).join(" · ")}
                    </li>
                  ))}
                  {parsed.rows.length > PREVIEW_ROWS && <li className="v2-caption num px-4 py-2.5">+{parsed.rows.length - PREVIEW_ROWS}</li>}
                </ul>
              </List>
            </div>
          )}
        </div>
        {/* The button appears once there is something to import (no greyed-out button before a file is chosen). */}
        {parsed && parsed.rows.length > 0 && (
          <DialogFooter>
            <Button size="lg" block loading={pending} onClick={() => void submit()}>
              {fill(t.import, { n: parsed.rows.length })}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
