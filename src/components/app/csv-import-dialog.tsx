"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { parseCsv } from "@/lib/app/csv-parse";
import type { PlatformsCopy } from "@/lib/app/copy-platforms";
import type { PlatResult } from "@/app/actions/app-platforms";

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/**
 * CSV import (spec PRO v2 §7): the file is read in the browser, the person sees what will come in, then the rows go to the server
 * action, which checks them again. Nothing is written before "Import".
 */
export function CsvImportDialog<T>({
  open,
  onClose,
  title,
  intro,
  c,
  parse,
  line,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  intro: string;
  c: PlatformsCopy["csv"];
  parse: (text: string) => { rows: T[]; skipped: number; columns?: Record<string, number> };
  line: (row: T) => string;
  onImport: (rows: T[]) => Promise<PlatResult>;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [file, setFile] = useState<string | null>(null);
  const [parsed, setParsed] = useState<{ rows: T[]; skipped: number; cols: string[] } | null>(null);
  const [over, setOver] = useState(false);
  const reset = () => {
    setFile(null);
    setParsed(null);
  };
  const read = async (f: File | undefined) => {
    if (!f) return;
    setFile(f.name);
    const text = await f.slice(0, 2_000_000).text();
    const r = parse(text);
    // Show the file's own header names that were recognised (not internal keys).
    const header = r.columns ? (parseCsv(text.slice(0, 5000))[0] ?? []) : [];
    const cols = Object.values(r.columns ?? {}).filter((i) => i >= 0).sort((a, b) => a - b).map((i) => header[i]?.trim()).filter((x): x is string => !!x);
    setParsed({ rows: r.rows, skipped: r.skipped, cols });
  };
  const submit = () =>
    parsed &&
    start(async () => {
      const r = await onImport(parsed.rows);
      if (r.ok) {
        toast.success(fill(c.done, { n: r.added ?? 0, skipped: (r.skipped ?? 0) + parsed.skipped }));
        reset();
        onClose();
        router.refresh();
      } else toast.error(c.error);
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          reset();
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{intro}</DialogDescription>
        </DialogHeader>
        <div
          className={cn(
            "relative grid min-h-[120px] place-items-center rounded-xl border border-dashed bg-card px-4 py-6 text-center transition-colors focus-within:ring-2 focus-within:ring-ring/50",
            over && "border-brand bg-brand-soft/40",
          )}
        >
          <input
            type="file"
            accept=".csv,text/csv,text/plain"
            aria-label={c.file}
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(e) => read(e.currentTarget.files?.[0])}
            onDragEnter={() => setOver(true)}
            onDragLeave={() => setOver(false)}
            onDrop={() => setOver(false)}
          />
          <div className="pointer-events-none flex flex-col items-center gap-1.5">
            <FileUp className="size-6 text-muted-foreground" aria-hidden />
            <p className="text-sm font-medium">{file ?? c.file}</p>
            <p className="text-xs text-muted-foreground">.csv</p>
          </div>
        </div>
        {parsed &&
          (parsed.rows.length === 0 ? (
            <p className="text-sm text-destructive" role="alert">
              {c.none}
            </p>
          ) : (
            <div className="flex flex-col gap-2" aria-live="polite">
              <p className="text-sm font-medium">{fill(c.preview, { n: parsed.rows.length, skipped: parsed.skipped })}</p>
              {parsed.cols.length > 0 && <p className="text-xs text-muted-foreground">{fill(c.columns, { cols: parsed.cols.join(", ") })}</p>}
              <ul className="divide-y rounded-lg border text-sm">
                {parsed.rows.slice(0, 5).map((r, i) => (
                  <li key={i} className="truncate px-3 py-2">
                    {line(r)}
                  </li>
                ))}
                {parsed.rows.length > 5 && <li className="px-3 py-2 text-muted-foreground">+{parsed.rows.length - 5}</li>}
              </ul>
            </div>
          ))}
        <DialogFooter>
          <Button
            className="bg-brand-button text-white hover:bg-brand-button/90"
            disabled={pending || !parsed || parsed.rows.length === 0}
            onClick={submit}
          >
            {fill(c.import, { n: parsed?.rows.length ?? 0 })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
