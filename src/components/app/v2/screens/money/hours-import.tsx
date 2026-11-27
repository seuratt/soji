"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { FileDrop } from "@/components/app/v2/ui/file-drop";
import { Button } from "@/components/app/v2/ui/button";
import { toast } from "@/components/app/v2/ui/toast";
import { importSessions } from "@/app/actions/app-platforms";
import { readSessionsCsv, type ImportedSession } from "@/lib/app/csv-import";
import { loggedDateOk } from "@/lib/app/date-guards";
import { fmtDate, fmtHours } from "@/lib/app/format";
import type { MoneyPlatformsCopy } from "@/lib/app/copy-money-platforms";

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
const MAX_BYTES = 2 * 1024 * 1024;

/** Rows the server will accept: readable, and dated today or earlier (at most 10 years back; same rule as importSessions). */
export function importableSessions(rows: ImportedSession[], today: string): { ok: ImportedSession[]; out: number } {
  const ok = rows.filter((r) => loggedDateOk(r.date, today));
  return { ok, out: rows.length - ok.length };
}

/**
 * Plataformas › Importar horas (APP-528): FileDrop (library) → preview of the first rows as they will be saved and how many
 * are left out → "Importar N". The server checks every row again (importSessions applies the same date rule).
 */
export function HoursImport({ c, locale, today, onClose, onDone }: { c: MoneyPlatformsCopy; locale: string; today: string; onClose: () => void; onDone: () => void }) {
  const t = c.csv;
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [rows, setRows] = React.useState<ImportedSession[] | null>(null);
  const [skipped, setSkipped] = React.useState(0);
  const [pending, setPending] = React.useState(false);

  const onFile = async (file: File) => {
    setFileName(file.name);
    setError(null);
    try {
      const read = readSessionsCsv(await file.text());
      const { ok, out } = importableSessions(read.rows, today);
      setRows(ok);
      setSkipped(read.skipped + out);
    } catch {
      setRows(null);
      setError(t.fileError);
    }
  };

  const run = async () => {
    if (!rows?.length) return;
    setPending(true);
    try {
      const r = await importSessions(rows);
      if (!r.ok) {
        setError(t.error);
        return;
      }
      const added = r.added ?? rows.length;
      const left = (r.skipped ?? 0) + skipped;
      toast.success(left > 0 ? fill(t.doneSkipped, { n: added, s: left }) : fill(t.done, { n: added }));
      onDone();
      onClose();
    } catch {
      setError(t.error);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader closeLabel={c.panel.close}>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.intro}</DialogDescription>
        </DialogHeader>
        <div className="v2-entry-form">
          <FileDrop
            label={t.file}
            hint={t.fileHint}
            accept=".csv,text/csv"
            extensions={[".csv"]}
            maxBytes={MAX_BYTES}
            fileName={fileName}
            error={error}
            onFile={onFile}
            onError={() => setError(t.fileError)}
          />
          {rows && (
            <div className="v2-csv-preview" aria-live="polite">
              <p className="v2-label">{rows.length ? fill(t.ready, { n: rows.length }) : t.readyNone}</p>
              {rows.length > 0 && (
                <>
                  <p className="v2-caption">{t.sample}</p>
                  <ul className="v2-csv-sample">
                    {rows.slice(0, 5).map((r, i) => (
                      <li key={i} className="v2-meta">
                        <span>{fmtDate(r.date, "list", locale, { timeZone: "UTC" })}</span>
                        <span>{r.platform}</span>
                        <span className="v2-csv-amt">{fmtHours(r.minutes, locale)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {skipped > 0 && <p className="v2-meta text-v2-warn">{fill(t.skipped, { n: skipped })}</p>}
              <p className="v2-caption">{t.rule}</p>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button size="lg" block loading={pending} disabledReason={!rows?.length ? (rows ? t.readyNone : undefined) : undefined} disabled={!rows?.length} onClick={run}>
            {fill(t.import, { n: rows?.length ?? 0 })}
          </Button>
          <Button variant="ghost" block disabled={pending} onClick={onClose}>
            {c.details.cancel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
