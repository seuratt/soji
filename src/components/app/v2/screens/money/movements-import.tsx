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
import { fmtDate, fmtMoney } from "@/lib/app/format";
import { FIN_CSV_COLUMNS, finCsvRows, guessDecimal, guessFinColumns, type CsvDecimal, type FinCsvColumn, type FinCsvMap } from "@/lib/app/finance-csv";
import type { MoneyMovementsCopy } from "@/lib/app/copy-money-v2";

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
const MAX_BYTES = 2 * 1024 * 1024;
const SHOW_REJECTED = 5;

/**
 * Movimentos › Importar CSV (APP-527): FileDrop (library), "these rows are" income or expenses, default currency, the file's
 * decimal separator (guessed, changeable: QA I1), the column map (guessed from the header, editable), the first rows as they
 * will be saved, the rows left out with line and reason (QA I2/I3), and "Importar N" (valid rows only; `importEntries`
 * checks again and skips repeated rows).
 */
export function MovementsImport({
  c,
  locale,
  today,
  currencies,
  base,
  onClose,
  onDone,
}: {
  c: MoneyMovementsCopy;
  locale: string;
  today: string;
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
  const [decimal, setDecimal] = React.useState<CsvDecimal>(locale === "en" ? "." : ",");
  const [map, setMap] = React.useState<FinCsvMap | null>(null);
  const [pending, setPending] = React.useState(false);

  const onFile = async (file: File) => {
    setFileError(null);
    try {
      const text = await file.text();
      const parsed = parseCsv(text);
      if (parsed.length < 2) throw new Error("empty");
      const m = guessFinColumns(parsed[0] ?? []);
      setTable(parsed);
      setMap(m);
      setDecimal(m.amount >= 0 ? guessDecimal(parsed.slice(1).map((r) => r[m.amount] ?? ""), locale) : locale === "en" ? "." : ",");
      setFileName(file.name);
    } catch {
      setTable(null);
      setMap(null);
      setFileName(null);
      setFileError(t.fileError);
    }
  };

  const header = table?.[0] ?? [];
  const result = React.useMemo(() => (table && map ? finCsvRows(table, map, kind, cur, currencies, { decimal, today }) : { rows: [], rejected: [] }), [table, map, kind, cur, currencies, decimal, today]);
  const rows = result.rows;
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
      const msg = r.count ? fill(t.done, { n: r.count }) : t.doneNone;
      toast.success(r.skipped ? `${msg} · ${fill(t.skipped, { n: r.skipped })}` : msg);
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
              <div className="v2-entry-grid">
                <Field label={t.currency}>
                  <Select value={cur} onValueChange={setCur} options={currencies.map((x) => ({ value: x, label: x }))} />
                </Field>
                <Field label={t.decimal}>
                  <Select<CsvDecimal>
                    value={decimal}
                    onValueChange={setDecimal}
                    options={[
                      { value: ",", label: t.decimalComma },
                      { value: ".", label: t.decimalDot },
                    ]}
                  />
                </Field>
              </div>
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
              {rows.length > 0 && (
                <div className="v2-csv-preview">
                  <p className="v2-label">{t.sample}</p>
                  <ul className="v2-csv-sample">
                    {rows.slice(0, 3).map((r, i) => (
                      <li key={i} className="v2-meta">
                        <span>{fmtDate(r.date, "list", locale, { timeZone: "UTC" })}</span>
                        <span>{r.platform ?? "—"}</span>
                        <span className="v2-csv-amt">{fmtMoney(Math.round(r.amount * 100) * (kind === "EXPENSE" ? -1 : 1), r.currency, locale, { sign: true })}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {result.rejected.length > 0 && (
                <div className="v2-csv-preview">
                  <p className="v2-label">{t.rejectedTitle}</p>
                  <ul className="v2-csv-sample">
                    {result.rejected.slice(0, SHOW_REJECTED).map((x) => (
                      <li key={x.line} className="v2-meta text-v2-warn">
                        {fill(t.reasons[x.reason], { l: x.line })}
                      </li>
                    ))}
                    {result.rejected.length > SHOW_REJECTED && <li className="v2-meta">{fill(t.rejectedMore, { n: result.rejected.length - SHOW_REJECTED })}</li>}
                  </ul>
                </div>
              )}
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
