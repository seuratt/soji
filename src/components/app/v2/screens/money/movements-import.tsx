"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Field } from "@/components/app/v2/ui/field";
import { FileDrop } from "@/components/app/v2/ui/file-drop";
import { Select } from "@/components/app/v2/ui/select";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { Button } from "@/components/app/v2/ui/button";
import { toast } from "@/components/app/v2/ui/toast";
import { importEntries } from "@/app/actions/app-finance";
import { parseCsv } from "@/lib/app/csv-parse";
import { FIN_CSV_COLUMNS, finCsvRows, guessFinColumns, type FinCsvColumn, type FinCsvMap } from "@/lib/app/finance-csv";
import type { MoneyMovementsCopy } from "@/lib/app/copy-money-v2";

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
const MAX_BYTES = 2 * 1024 * 1024;

/**
 * Movimentos › Importar CSV (APP-527): FileDrop (library), "these rows are" income or expenses, default currency, the column
 * map (guessed from the header, editable), "N linhas prontas" and "Importar N" (`importEntries`, which skips repeated rows).
 */
export function MovementsImport({
  c,
  currencies,
  base,
  onClose,
  onDone,
}: {
  c: MoneyMovementsCopy;
  currencies: string[];
  base: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = c.csv;
  const [table, setTable] = React.useState<string[][] | null>(null);
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [kind, setKind] = React.useState<"INCOME" | "EXPENSE">("INCOME");
  const [cur, setCur] = React.useState(base);
  const [map, setMap] = React.useState<FinCsvMap | null>(null);
  const [pending, setPending] = React.useState(false);

  const onFile = async (file: File) => {
    setFileError(null);
    try {
      const text = await file.text();
      const parsed = parseCsv(text);
      if (parsed.length < 2) throw new Error("empty");
      setTable(parsed);
      setMap(guessFinColumns(parsed[0] ?? []));
      setFileName(file.name);
    } catch {
      setTable(null);
      setMap(null);
      setFileName(null);
      setFileError(t.fileError);
    }
  };

  const header = table?.[0] ?? [];
  const rows = React.useMemo(() => (table && map ? finCsvRows(table, map, kind, cur, currencies) : []), [table, map, kind, cur, currencies]);
  const columnOptions = [{ value: "-1", label: t.none }, ...header.map((h, i) => ({ value: String(i), label: h || `#${i + 1}` }))];

  const submit = async () => {
    if (!rows.length) return;
    setPending(true);
    try {
      const r = await importEntries(rows);
      if (!r.ok) {
        toast.error((c.errors as Record<string, string>)[r.error] ?? c.errors.generic);
        return;
      }
      toast.success(r.count ? fill(t.done, { n: r.count }) : t.doneNone);
      onDone();
      onClose();
    } catch {
      toast.error(c.undoNetwork);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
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
            error={fileError}
            onFile={(f) => void onFile(f)}
            onError={() => setFileError(t.fileError)}
          />
          {table && map && (
            <>
              <Field label={t.kind}>
                <Segmented<"INCOME" | "EXPENSE">
                  ariaLabel={t.kind}
                  block
                  value={kind}
                  onChange={setKind}
                  options={[
                    { value: "INCOME", label: c.income },
                    { value: "EXPENSE", label: c.expense },
                  ]}
                />
              </Field>
              <Field label={t.currency}>
                <Select value={cur} onValueChange={setCur} options={currencies.map((x) => ({ value: x, label: x }))} />
              </Field>
              <fieldset className="v2-csv-map">
                <legend className="v2-label">{t.map}</legend>
                <div className="v2-entry-grid">
                  {FIN_CSV_COLUMNS.filter((k) => kind === "INCOME" || k !== "hours").map((k: FinCsvColumn) => (
                    <Field key={k} label={t.columns[k]}>
                      <Select value={String(map[k])} onValueChange={(v) => setMap((m) => (m ? { ...m, [k]: Number(v) } : m))} options={columnOptions} />
                    </Field>
                  ))}
                </div>
              </fieldset>
              <p className="v2-meta text-v2-fg-2" role="status">
                {rows.length ? fill(t.ready, { n: rows.length }) : t.readyNone}
              </p>
            </>
          )}
          <DialogFooter>
            <Button type="button" size="lg" block loading={pending} disabled={!rows.length} disabledReason={!rows.length && table ? t.readyNone : undefined} onClick={() => void submit()}>
              {fill(t.import, { n: rows.length || "" }).trim()}
            </Button>
            <Button type="button" variant="ghost" block disabled={pending} onClick={onClose}>
              {c.form.cancel}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
