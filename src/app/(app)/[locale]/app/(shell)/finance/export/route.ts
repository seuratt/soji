import { appDb } from "@/lib/app/db";
import { requireApp } from "@/lib/app/gate";
import { currentAccess } from "@/lib/app/entitlements-server";
import { toCsv } from "@/lib/app/csv";
import { open } from "@/lib/app/secret-box";
import { matchesType, parseMovementType, periodRange } from "@/lib/app/money-movements";

export const dynamic = "force-dynamic";

/**
 * Finance records as CSV (APP-223). Read-only accounts can export too (their data). Notes exported decrypted.
 * APP-527 QA M5: `?p=YYYY-MM|YYYY` limits to that period and `?t=paid|pending|expense` to that type (Movimentos › "Exportar
 * este período"); without them, everything (v1 and "Exportar tudo").
 */
export async function GET(req: Request) {
  await requireApp();
  const { account, ent } = await currentAccess();
  if (!account) return new Response(null, { status: 401 });
  if (!ent.can("finance", "view")) return new Response(null, { status: 403 });
  const q = new URL(req.url).searchParams;
  const p = q.get("p") ?? "";
  const period = /^\d{4}-(0[1-9]|1[0-2])$/.test(p) ? ({ kind: "month", value: p } as const) : /^\d{4}$/.test(p) ? ({ kind: "year", value: p } as const) : null;
  const type = parseMovementType(q.get("t"));
  const range = period ? periodRange(period) : null;
  const all = await appDb().finEntry.findMany({ where: { accountId: account.id, ...(range ? { date: { gte: range.from, lt: range.to } } : {}) }, orderBy: { date: "asc" } });
  const rows = all.filter((r) => matchesType({ kind: r.kind === "EXPENSE" ? "EXPENSE" : "INCOME", status: r.status === "PENDING" ? "PENDING" : "PAID" }, type));
  const csv = toCsv(
    ["date", "kind", "status", "platform", "project", "category", "amount", "currency", "fx_rate", "amount_base", "base_currency", "hours", "note"],
    rows.map((r) => [
      r.date.toISOString().slice(0, 10),
      r.kind,
      r.status,
      r.platform ?? "",
      r.project ?? "",
      r.category ?? "",
      (r.amountCents / 100).toFixed(2),
      r.currency,
      r.fxRate?.toString() ?? "",
      r.amountBaseCents == null ? "" : (r.amountBaseCents / 100).toFixed(2),
      r.baseCurrency,
      r.hours?.toString() ?? "",
      open(r.noteEnc) ?? "",
    ]),
  );
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="soji-finance-${period ? period.value : new Date().toISOString().slice(0, 10)}${type !== "all" ? `-${type}` : ""}.csv"`, "cache-control": "no-store" } });
}
