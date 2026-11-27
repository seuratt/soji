"use client";

import * as React from "react";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { Chip } from "@/components/app/v2/ui/chip";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input, Textarea } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { parseCsv } from "@/lib/app/csv-parse";
import { pasteRow, pasteRowDateError, sheetDate, sheetMovementColumns } from "@/lib/app/statement";
import { confirmPaste } from "@/app/actions/app-statements";
import type { STATEMENT_COPY } from "@/lib/app/copy-statement";
import { fillCopy, type ToolsV2Copy } from "@/lib/app/copy-tools-v2";

type C = (typeof STATEMENT_COPY)["en"];
const FIELDS = ["date", "platform", "currency", "kind", "value"] as const;
const HEADERS = [/^(date|data|fecha)$/i, /^(platform|plataforma)$/i, /^(currency|moeda|moneda)$/i, /^(type|tipo|kind)$/i, /^(value|valor|amount|importe)$/i];
const KINDS: Record<string, string> = {
  pagamento: "payment",
  pago: "payment",
  payment: "payment",
  horas: "execution",
  execução: "execution",
  ejecución: "execution",
  execution: "execution",
  qualificação: "qualification",
  qualification: "qualification",
  cualificación: "qualification",
};
const ORDER_NONE = "none";

/**
 * "Colar folha de horas e pagamentos" v2 (APP-532 part B): the same parser, column guessing, preview and server action
 * (`confirmPaste`) as v1 `StatementPaste`, with library controls (Textarea, Select per column, Checkbox per row).
 * Signed-in only (the public preview keeps the v1 component).
 */
export function StatementPasteV2({ c, v, write, today }: { c: C; v: ToolsV2Copy; write: boolean; today: string }) {
  const p = c.paste;
  const [text, setText] = React.useState("");
  const [rows, setRows] = React.useState<string[][]>([]);
  const [map, setMap] = React.useState<number[]>([]);
  const [omitted, setOmitted] = React.useState<number[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [dateOrder, setDateOrder] = React.useState<"" | "mdy" | "dmy">("");
  const labels = [p.date, c.platform, c.currency, p.type, p.value];
  const preview = rows.slice(1).map((row) => {
    const data = Object.fromEntries(FIELDS.map((f, i) => [f, row[map[i]!] ?? ""]));
    data.date = sheetDate(data.date!, dateOrder);
    data.currency = data.currency!.toUpperCase();
    data.kind = KINDS[data.kind!.toLowerCase()] ?? data.kind!;
    const parsed = pasteRow.safeParse(data);
    // APP-532 B QA I3: the same date rules as the server (account day), so a row the server would skip is flagged here.
    const dateError = parsed.success ? pasteRowDateError(parsed.data, today) : null;
    return { data, parsed, dateError, ok: parsed.success && !dateError };
  });
  const selected = preview.filter((_, i) => !omitted.includes(i));
  const hours = selected.reduce((n, r) => n + (r.ok && r.parsed.success && r.parsed.data.kind !== "payment" ? r.parsed.data.value / 100 : 0), 0);
  const months = Array.from(new Set(selected.filter((r) => r.parsed.success && r.data.kind !== "payment").map((r) => r.data.date!.slice(0, 7))));
  const columns = (rows[0] ?? []).map((h, n) => ({ value: String(n), label: h || String(n + 1) }));

  const clear = () => {
    setDateOrder("");
    setRows([]);
    setText("");
    setMap([]);
    setOmitted([]);
  };
  const readSheet = () => {
    const r = sheetMovementColumns(parseCsv(text, "\t"));
    if (r.length < 2 || r.length > 501) {
      setNotice({ ok: false, text: p.limits });
      return;
    }
    setMap(
      HEADERS.map((h, i) => {
        const hit = r[0]!.findIndex((x) => h.test(x));
        return hit < 0 ? i : hit;
      }),
    );
    setRows(r);
    setNotice(null);
  };
  const confirm = async () => {
    setBusy(true);
    try {
      const r = await confirmPaste(selected.map((x) => x.data));
      clear();
      setNotice({ ok: true, text: `${p.added} · ${r.inserted}${r.skipped ? ` · ${p.skipped.replace("{n}", String(r.skipped))}` : ""}` });
    } catch {
      setNotice({ ok: false, text: p.failed });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title={p.title} meta={p.subtitle}>
      <Panel>
        <div className="v2-form-stack">
          {!rows.length ? (
            <>
              <Field label={p.sheet} id="statement-sheet" hint={p.subtitle}>
                <Textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} className="v2-stmt-sheet" placeholder={labels.join("\t") + "\n2026-11-01\tOutlier\tEUR\texecution\t2"} />
              </Field>
              <div>
                <Button variant="secondary" disabledReason={!text.trim() ? v.statement.pasteFirst : undefined} onClick={readSheet}>
                  {p.preview}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="v2-meta">{p.monthHint}</p>
              {rows.slice(1).some((row) => row[map[0]!]?.includes("/")) && (
                <Field label={p.order} id="statement-order" hint={p.twoDigit} className="v2-stmt-order">
                  <Select
                    options={[
                      { value: ORDER_NONE, label: p.choose },
                      { value: "mdy", label: p.mdy },
                      { value: "dmy", label: p.dmy },
                    ]}
                    value={dateOrder || ORDER_NONE}
                    onValueChange={(x) => setDateOrder(x === ORDER_NONE ? "" : (x as "mdy" | "dmy"))}
                  />
                </Field>
              )}
              {write && <p className="v2-meta">{p.merge}</p>}
              <fieldset className="v2-stmt-map">
                <legend className="v2-label">{v.statement.pasteMap}</legend>
                <div className="v2-stmt-map-grid">
                  {FIELDS.map((f, i) => (
                    <Field key={f} label={labels[i]} id={`st-map-${f}`}>
                      <Select options={columns} value={String(map[i] ?? i)} onValueChange={(x) => setMap(map.map((m, n) => (n === i ? Number(x) : m)))} />
                    </Field>
                  ))}
                </div>
              </fieldset>
              <div className="v2-stmt-table-wrap" role="region" aria-label={v.statement.pasteRows} tabIndex={0}>
                <table className="v2-stmt-table">
                  <thead>
                    <tr>
                      <th scope="col">
                        <span className="sr-only">{p.include}</span>
                      </th>
                      {labels.map((label) => (
                        <th key={label} scope="col" className="v2-caption">
                          {label}
                        </th>
                      ))}
                      <th scope="col">
                        <span className="sr-only">{p.fix}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((r, i) => (
                      <tr key={i}>
                        <td>
                          <Checkbox aria-label={`${p.include} ${fillCopy(v.statement.pasteRow, { n: i + 1 })}`} checked={!omitted.includes(i)} onCheckedChange={() => setOmitted(omitted.includes(i) ? omitted.filter((n) => n !== i) : [...omitted, i])} />
                        </td>
                        {map.map((col, n) => (
                          <td key={n}>
                            <Input
                              aria-label={`${labels[n]} · ${fillCopy(v.statement.pasteRow, { n: i + 1 })}`}
                              className="v2-stmt-cell num"
                              value={rows[i + 1]?.[col] ?? ""}
                              onChange={(e) =>
                                setRows(
                                  rows.map((line, j) => {
                                    if (j !== i + 1) return line;
                                    const next = [...line];
                                    next[col] = e.target.value;
                                    return next;
                                  }),
                                )
                              }
                            />
                            {n === 0 && r.data.date !== rows[i + 1]?.[col] && <span className="v2-caption num v2-stmt-conv">{r.data.date}</span>}
                          </td>
                        ))}
                        <td>
                          {!r.parsed.success && <Chip tone="warn" size="sm">{p.fix}</Chip>}
                          {r.dateError && <Chip tone="warn" size="sm">{v.statement.reasons[r.dateError]}</Chip>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="v2-body num">
                <b>{fillCopy(v.statement.hours, { h: hours })}</b>
                {months.length > 0 && <span className="v2-tools-muted"> · {months.join(", ")}</span>}
              </p>
              <div className="v2-form-actions v2-form-actions--start">
                {write ? (
                  <Button
                    variant="secondary"
                    loading={busy}
                    disabledReason={!selected.length ? v.statement.noneSelected : selected.some((r) => !r.ok) ? v.statement.fixRows : undefined}
                    onClick={confirm}
                  >
                    {p.confirm}
                  </Button>
                ) : (
                  <p className="v2-meta">{p.readOnly}</p>
                )}
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    clear();
                    setNotice(null);
                  }}
                >
                  {p.cancel}
                </Button>
              </div>
            </>
          )}
          <p role="status" className={notice ? (notice.ok ? "v2-stmt-ok" : "v2-stmt-err") : "v2-stmt-status-empty"}>
            {notice?.text}
          </p>
        </div>
      </Panel>
    </Section>
  );
}
