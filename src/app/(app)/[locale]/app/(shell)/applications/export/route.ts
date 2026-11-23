import { appDb } from "@/lib/app/db";
import { requireApp } from "@/lib/app/gate";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale } from "@/lib/app/copy";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { isStatus } from "@/lib/app/applications";
import { toCsv } from "@/lib/app/csv";

export const dynamic = "force-dynamic";

/** CSV export of the applications (APP-075). Allowed whenever the person may view them, read-only included (D7: data stays theirs). */
export async function GET(_req: Request, { params }: { params: Promise<{ locale: string }> }) {
  await requireApp();
  const l = appLocale((await params).locale);
  const c = APPLICATIONS_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return new Response(null, { status: 401 });
  if (!ent.can("applications", "view")) return new Response(null, { status: 403 });

  const rows = await appDb().proApplication.findMany({ where: { accountId: account.id }, orderBy: { lastChangeAt: "desc" } });
  const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
  const csv = toCsv(
    [c.table.job, c.form.company, c.form.url, c.table.status, c.table.applied, c.table.updated, c.sheet.event, c.sheet.notes],
    rows.map((r) => [r.title, r.company ?? "", r.externalUrl ?? (r.jobSlug ? `https://hiring.sojistudio.com/jobs/${r.jobSlug}` : ""), isStatus(r.status) ? c.status[r.status] : r.status, day(r.appliedAt), day(r.lastChangeAt), r.eventAt ? r.eventAt.toISOString() : "", r.notes ?? ""]),
  );
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="soji-applications-${new Date().toISOString().slice(0, 10)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
