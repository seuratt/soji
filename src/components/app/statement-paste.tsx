"use client";
import { useState } from "react";
import Link from "next/link";
import { ClipboardPaste } from "lucide-react";
import { parseCsv } from "@/lib/app/csv-parse";
import { pasteRow, sheetDate, sheetMovementColumns } from "@/lib/app/statement";
import { confirmPaste } from "@/app/actions/app-statements";
import { appLocale, appPath, type AppLocale } from "@/lib/app/copy";
import { STATEMENT_COPY } from "@/lib/app/copy-statement";
import { CardShell } from "@/components/app/card-shell";
import { Pill } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const BRAND = "bg-brand-button text-white hover:bg-brand-button/90";
const fields = ["date", "platform", "currency", "kind", "value"] as const;
const headers = [
  /^(date|data|fecha)$/i,
  /^(platform|plataforma)$/i,
  /^(currency|moeda|moneda)$/i,
  /^(type|tipo|kind)$/i,
  /^(value|valor|amount|importe)$/i,
];
const kinds: Record<string, string> = {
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

export function StatementPaste({ locale, write, signedIn = false }: { locale: string; write: boolean; signedIn?: boolean }) {
  const l: AppLocale = appLocale(locale);
  const c = STATEMENT_COPY[l],
    p = c.paste;
  const [text, setText] = useState(""),
    [rows, setRows] = useState<string[][]>([]),
    [map, setMap] = useState<number[]>([]),
    [omitted, setOmitted] = useState<number[]>([]),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [dateOrder, setDateOrder] = useState<"" | "mdy" | "dmy">("");
  const labels = [p.date, c.platform, c.currency, p.type, p.value];
  const preview = rows.slice(1).map((row) => {
    const data = Object.fromEntries(fields.map((f, i) => [f, row[map[i]!] ?? ""]));
    data.date = sheetDate(data.date!, dateOrder);
    data.currency = data.currency!.toUpperCase();
    data.kind = kinds[data.kind!.toLowerCase()] ?? data.kind!;
    return { data, parsed: pasteRow.safeParse(data) };
  });
  const selected = preview.filter((_, i) => !omitted.includes(i));
  const hours = selected.reduce((n, r) => n + (r.parsed.success && r.parsed.data.kind !== "payment" ? r.parsed.data.value / 100 : 0), 0);
  const months = Array.from(new Set(selected.filter((r) => r.parsed.success && r.data.kind !== "payment").map((r) => r.data.date!.slice(0, 7))));
  function clear() {
    setDateOrder("");
    setRows([]);
    setText("");
    setMap([]);
    setOmitted([]);
  }
  return (
    <CardShell title={p.title} subtitle={p.subtitle} icon={<ClipboardPaste />}>
      <div className="grid gap-3">
        {!rows.length ? (
          <>
            <div className="grid gap-1.5">
              <Label htmlFor="statement-sheet">{p.sheet}</Label>
              <Textarea
                id="statement-sheet"
                rows={5}
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="bg-card font-mono text-xs md:text-xs"
                placeholder={labels.join("\t") + "\n2026-11-01\tOutlier\tEUR\texecution\t2"}
              />
            </div>
            <Button
              variant="outline"
              className="justify-self-start"
              disabled={!text.trim()}
              onClick={() => {
                const r = sheetMovementColumns(parseCsv(text, "\t"));
                if (r.length < 2 || r.length > 501) {
                  setNotice({ ok: false, text: p.limits });
                  return;
                }
                setMap(
                  headers.map((h, i) => {
                    const hit = r[0]!.findIndex((v) => h.test(v));
                    return hit < 0 ? i : hit;
                  }),
                );
                setRows(r);
                setNotice(null);
              }}
            >
              {p.preview}
            </Button>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">{p.monthHint}</p>
            {rows.slice(1).some((row) => row[map[0]!]?.includes("/")) && (
              <div className="grid gap-1.5">
                <Label htmlFor="statement-order">{p.order}</Label>
                <select
                  id="statement-order"
                  className="h-10 w-full max-w-xs rounded-lg border bg-card px-3 text-base md:text-sm"
                  value={dateOrder}
                  onChange={(e) => setDateOrder(e.target.value as typeof dateOrder)}
                >
                  <option value="">{p.choose}</option>
                  <option value="mdy">{p.mdy}</option>
                  <option value="dmy">{p.dmy}</option>
                </select>
                <p className="text-xs text-muted-foreground">{p.twoDigit}</p>
              </div>
            )}
            {write && <p className="text-sm text-muted-foreground">{p.merge}</p>}
            <div className="-mx-5 overflow-x-auto border-y">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">
                      <span className="sr-only">{p.include}</span>
                    </th>
                    {fields.map((f, i) => (
                      <th key={f} className="px-2 py-2 font-medium">
                        <span className="block">{labels[i]}</span>
                        <select
                          aria-label={labels[i]}
                          value={map[i]}
                          className="mt-1 h-8 w-full min-w-24 rounded-md border bg-card px-1.5 text-xs font-normal text-foreground"
                          onChange={(e) => setMap(map.map((m, n) => (n === i ? Number(e.target.value) : m)))}
                        >
                          {rows[0]?.map((h, n) => (
                            <option key={n} value={n}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </th>
                    ))}
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {preview.map((r, i) => (
                    <tr key={i} className="border-t align-top">
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          className="mt-2 size-4 accent-brand"
                          aria-label={`${p.include} ${i + 1}`}
                          checked={!omitted.includes(i)}
                          onChange={() => setOmitted(omitted.includes(i) ? omitted.filter((n) => n !== i) : [...omitted, i])}
                        />
                      </td>
                      {map.map((col, n) => (
                        <td key={n} className="px-2 py-1.5">
                          <input
                            className="h-8 w-28 rounded-md border bg-card px-2 text-sm tabular-nums"
                            aria-label={labels[n]}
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
                          {n === 0 && r.data.date !== rows[i + 1]?.[col] && <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">{r.data.date}</span>}
                        </td>
                      ))}
                      <td className="px-3 py-2">{!r.parsed.success && <Pill tone="warning">{p.fix}</Pill>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm tabular-nums">
              <span className="font-medium">{hours} h</span>
              {months.length > 0 && <span className="text-muted-foreground"> · {months.join(", ")}</span>}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {write ? (
                <Button
                  className={BRAND}
                  disabled={busy || !selected.length || selected.some((r) => !r.parsed.success)}
                  onClick={async () => {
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
                  }}
                >
                  {p.confirm}
                </Button>
              ) : signedIn ? (
                <p className="text-sm text-muted-foreground">{p.readOnly}</p>
              ) : (
                <Button asChild className={BRAND}>
                  <Link href={appPath(l, "/register")}>{p.register}</Link>
                </Button>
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
        {notice && (
          <p
            role="status"
            className={
              notice.ok
                ? "rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-sm text-success"
                : "rounded-lg border border-destructive/30 bg-destructive-soft px-3 py-2 text-sm text-destructive"
            }
          >
            {notice.text}
          </p>
        )}
      </div>
    </CardShell>
  );
}
