import { appDb, usingAppPostgres } from "@/lib/app/db";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { PageHeader } from "@/components/admin/page-header";
import { KpiCard } from "@/components/admin/kpi-card";
import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { ResponsiveTable } from "@/components/admin/responsive-table";
import { Button } from "@/components/ui/button";
import { deliveryMonday } from "@/lib/app/weekly/core";
import { REPORTS_TO_HIDE } from "@/lib/app/weekly/verify";
import { clearJobReports, weeklyAction } from "../../../app-actions";

export const dynamic = "force-dynamic";
const TONE = { QUEUED: "neutral", CLAIMED: "info", READY: "info", DELIVERED: "success", FAILED: "danger", SKIPPED: "neutral" } as const;

/** Weekly Market Match queue for the owner (APP-210): this week's counts, every row with its error, reported jobs. */
export default async function AdminWeeklyPage() {
  await requireAppAdmin("pilot:admin");
  const canWrite = !usingAppPostgres();
  const weekOf = new Date(`${deliveryMonday(new Date())}T00:00:00Z`);
  const [rows, byStatus, reports] = await Promise.all([
    appDb().weeklyMatch.findMany({ where: { weekOf: { gte: new Date(weekOf.getTime() - 14 * 86_400_000) } }, orderBy: [{ weekOf: "desc" }, { status: "asc" }], take: 200 }),
    appDb().weeklyMatch.groupBy({ by: ["status"], where: { weekOf }, _count: true }),
    appDb().jobReport.groupBy({ by: ["jobRef"], _count: true, orderBy: { _count: { jobRef: "desc" } }, take: 30 }),
  ]);
  const emails = new Map((await appDb().academyLearner.findMany({ where: { id: { in: rows.map((r) => r.accountId) } }, select: { id: true, email: true } })).map((a) => [a.id, a.email]));
  const count = (s: string) => byStatus.find((b) => b.status === s)?._count ?? 0;
  const op = (id: string, value: string, label: string) => (
    <form action={weeklyAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={value} />
      <Button type="submit" size="sm" variant="outline">
        {label}
      </Button>
    </form>
  );
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Weekly Market Match" description={`Queue for Monday ${weekOf.toISOString().slice(0, 10)} (Lisbon). Runner contract: soji-app/AGENT_CONTRACT.md.`} />
      <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {(["QUEUED", "CLAIMED", "READY", "DELIVERED", "FAILED", "SKIPPED"] as const).map((s) => (
          <KpiCard key={s} label={s} value={count(s)} />
        ))}
      </div>
      <SectionCard title="Rows (last 3 weeks)">
        <ResponsiveTable
          data={rows}
          rowKey={(r) => r.id}
          columns={[
            { key: "who", header: "Account", primary: true, cell: (r) => <span className="break-all">{emails.get(r.accountId) ?? r.accountId}</span> },
            { key: "week", header: "Week", cell: (r) => r.weekOf.toISOString().slice(0, 10) },
            { key: "st", header: "Status", cell: (r) => <StatusPill tone={TONE[r.status as keyof typeof TONE] ?? "neutral"}>{r.status}{r.priority ? " · trial" : ""}</StatusPill> },
            { key: "att", header: "Attempts", cell: (r) => r.attempts },
            { key: "err", header: "Error", cell: (r) => <span className="text-xs text-muted-foreground">{r.error ?? "—"}</span> },
          ]}
          actions={canWrite ? (r) => (
            <div className="flex gap-1.5">
              {(r.status === "FAILED" || r.status === "SKIPPED" || r.status === "CLAIMED") && op(r.id, "requeue", "Requeue")}
              {r.status === "READY" && op(r.id, "deliver", "Deliver now")}
              {(r.status === "QUEUED" || r.status === "FAILED") && op(r.id, "skip", "Skip")}
            </div>
          ) : undefined}
          empty="Nothing queued yet."
        />
      </SectionCard>
      <SectionCard title="Reported jobs" description={`${REPORTS_TO_HIDE}+ different people → hidden from weekly matches until cleared here.`}>
        <ResponsiveTable
          data={reports}
          rowKey={(r) => r.jobRef}
          columns={[
            { key: "ref", header: "Job", primary: true, cell: (r) => <a className="underline" href={`/jobs/${r.jobRef}`} target="_blank" rel="noreferrer">{r.jobRef}</a> },
            { key: "n", header: "Reports", cell: (r) => <StatusPill tone={r._count >= REPORTS_TO_HIDE ? "danger" : "warning"}>{r._count}</StatusPill> },
          ]}
          actions={canWrite ? (r) => (
            <form action={clearJobReports}>
              <input type="hidden" name="ref" value={r.jobRef} />
              <Button type="submit" size="sm" variant="outline">
                Clear (job is fine)
              </Button>
            </form>
          ) : undefined}
          empty="No reports."
        />
      </SectionCard>
    </div>
  );
}
