import { accountYear } from "@/lib/app/periods";
import { requireApp } from "@/lib/app/gate";
import { currentAccess } from "@/lib/app/entitlements-server";
import { toCsv } from "@/lib/app/csv";
import { loadAnnualReport } from "@/lib/app/annual-report";

export const dynamic = "force-dynamic";

/** Annual report as CSV (spec 2026-11-18 §5): one row per month and one per platform, in the finance currency. */
export async function GET(req: Request) {
  await requireApp();
  const { account, ent } = await currentAccess();
  if (!account) return new Response(null, { status: 401 });
  if (!ent.can("finance", "view")) return new Response(null, { status: 403 });
  const y = Number(new URL(req.url).searchParams.get("y"));
  const year = Number.isInteger(y) && y >= 2020 && y <= 2100 ? y : accountYear(account.timezone);
  const r = await loadAnnualReport(account, year);
  const money = (c: number) => (c / 100).toFixed(2);
  const rows: string[][] = [
    ...r.months.map((m) => ["month", m.month, "", money(m.paidCents), money(m.expensesCents), "", r.base]),
    ...r.platforms.map((p) => ["platform", "", p.platform, money(p.paidCents), "", (p.minutes / 60).toFixed(2), r.base]),
    ["total", String(year), "", money(r.paidCents), money(r.expensesCents), (r.minutes / 60).toFixed(2), r.base],
  ];
  const csv = toCsv(["row", "month", "platform", "income", "expenses", "hours", "currency"], rows);
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="soji-annual-report-${year}.csv"`, "cache-control": "no-store" } });
}
