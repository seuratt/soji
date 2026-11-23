import { appDb } from "@/lib/app/db";
import { requireApp } from "@/lib/app/gate";
import { currentAccess } from "@/lib/app/entitlements-server";
import { toCsv } from "@/lib/app/csv";
import { open } from "@/lib/app/secret-box";

export const dynamic = "force-dynamic";

/** All finance records as CSV (APP-223). Read-only accounts can export too (their data). Notes exported decrypted. */
export async function GET() {
  await requireApp();
  const { account, ent } = await currentAccess();
  if (!account) return new Response(null, { status: 401 });
  if (!ent.can("finance", "view")) return new Response(null, { status: 403 });
  const rows = await appDb().finEntry.findMany({ where: { accountId: account.id }, orderBy: { date: "asc" } });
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
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="soji-finance-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
}
