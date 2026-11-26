import { appDb, usingAppPostgres } from "@/lib/app/db";
import { founderRestoreReasons } from "@/lib/admin/app-audit";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { Hourglass, MailWarning, UserCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { KpiCard } from "@/components/admin/kpi-card";
import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { ResponsiveTable } from "@/components/admin/responsive-table";
import { REMOVED_PREFIX, seatsGiven } from "@/lib/pro/waitlist";
import { openWave, PRO_WAVES } from "@/lib/pro/waves";
import { bfBonusMonth, shownGiven } from "@/lib/pro/black-friday";
import { restoreFounderSeat } from "@/app/admin/app-actions";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 16).replace("T", " ") : "—");

/** SOJI Pro founder list (spec ESPECIFICACAO_SOJI_PRO_PROMO_2026-11-12 §3): seats per group, unconfirmed sign-ups, e-mails that failed. */
const restoreMessages = {
  restored: "Founder seat restored. Any new deadline starts when the next notice is accepted.",
  reason_required: "Enter a reason to restore this seat.",
  not_released: "This founder seat is no longer marked as released.",
  no_account: "There is no active account attached to this seat.",
  processing: "A payment or a notice is being processed. Try again once it has settled.",
} as const;

export default async function AdminProListPage({ searchParams }: { searchParams: Promise<{ restore?: string }> }) {
  const { actor } = await requireAppAdmin("accounts:manage");
  const canExport = actor.capabilities.has("pilot:admin");
  const canWrite = !usingAppPostgres();
  const result = (await searchParams).restore;
  const feedback = result && Object.hasOwn(restoreMessages, result) ? restoreMessages[result as keyof typeof restoreMessages] : null;
  const [rows, given, bySource, notices] = await Promise.all([
    appDb().proWaitlist.findMany({ orderBy: [{ confirmedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }], take: 300 }),
    seatsGiven(),
    appDb().proWaitlist.groupBy({ by: ["source"], where: { confirmedAt: { not: null } }, _count: true }),
    appDb().trialNotice.findMany({ where: { sentAt: { not: null } }, select: { accountId: true, kind: true }, take: 5000 }),
  ]);
  // Free-week / window e-mails sent, per account; list rows are matched to accounts by link or by e-mail.
  const accounts = await appDb().academyLearner.findMany({ where: { email: { in: rows.map((r) => r.email) } }, select: { id: true, email: true } });
  const accByEmail = new Map(accounts.map((a) => [a.email.toLowerCase(), a.id]));
  const sentBy = new Map<string, string[]>();
  for (const n of notices) sentBy.set(n.accountId, [...(sentBy.get(n.accountId) ?? []), n.kind.replace("window_", "").replace("trial_", "")]);
  const accountOf = (r: (typeof rows)[number]) => r.accountId ?? accByEmail.get(r.email.toLowerCase()) ?? null;
  const open = openWave(shownGiven(given));
  const confirmed = rows.filter((r) => r.confirmedAt);
  const failed = rows.filter((r) => r.mailError && !r.confirmedAt);
  // Released seats still count: the number is never handed out again (DEC-10).
  const inWave = (w: number) => confirmed.filter((r) => r.wave === w).length;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="SOJI Pro · founder list"
        description="Double opt-in list from /pro. A seat is given when the person confirms from the e-mail. Removed people keep their seat number (never reused)."
        actions={canExport ? (
          // A file download from an API route, not a page: a plain link on purpose.
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a href="/api/admin/pro-waitlist" className="text-sm underline">
            Export CSV
          </a>
        ) : undefined}
      />
      {feedback && <p role="status" className="text-sm">{feedback}</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {PRO_WAVES.map((w, i) => (
          <KpiCard key={i} label={`Group ${i + 1} · €${w.month / 100}/month`} value={`${inWave(i + 1)} / ${w.size}`} icon={<UserCheck />} progress={(inWave(i + 1) / w.size) * 100} />
        ))}
        <KpiCard label="Waiting for confirmation" value={rows.length - confirmed.length} icon={<Hourglass />} footer="Links expire after 72 h" />
        <KpiCard label="E-mail failed (unconfirmed)" value={failed.length} icon={<MailWarning />} footer="They can sign up again to get a new link" />
        <KpiCard label="Launch list (normal price)" value={confirmed.filter((r) => !r.wave).length} icon={<Users />} />
        <KpiCard label="Open now" value={open.wave ? `Group ${open.wave} · ${open.left} left` : "Founder groups full"} icon={<Users />} />
      </div>
      <SectionCard title="Confirmed by source" description="Which CTA brought each confirmed sign-up.">
        <p className="text-sm">{bySource.length ? bySource.map((b) => `${b.source ?? "unknown"}: ${b._count}`).join(" · ") : "None yet."}</p>
      </SectionCard>
      <SectionCard title="Sign-ups" description="Newest confirmations first, then unconfirmed.">
        <ResponsiveTable
          data={rows}
          rowKey={(r) => r.id}
          columns={[
            { key: "email", header: "E-mail", primary: true, cell: (r) => <span className="break-all">{r.email.startsWith(REMOVED_PREFIX) ? "(removed by the person)" : r.email}</span> },
            { key: "seat", header: "Seat", cell: (r) => (r.confirmedAt ? (r.wave ? `G${r.wave} · ${r.seat}` : "Launch list") : "—") },
            { key: "st", header: "Status", cell: (r) => <StatusPill tone={r.forfeitedAt ? "danger" : r.confirmedAt ? "success" : r.mailError ? "danger" : "neutral"}>{r.forfeitedAt ? "Released" : r.confirmedAt ? "Confirmed" : r.mailError ? "Mail failed" : "Unconfirmed"}</StatusPill> },
            { key: "bf", header: "Black Friday +1 month", cell: (r) => (r.confirmedAt && bfBonusMonth(r) ? "Yes" : "—") },
            { key: "src", header: "Source", cell: (r) => r.source ?? "—" },
            { key: "loc", header: "Lang", cell: (r) => r.locale },
            { key: "at", header: "Signed up / confirmed", cell: (r) => <span className="text-xs">{day(r.createdAt)} / {day(r.confirmedAt)}</span> },
            { key: "acc", header: "Account", cell: (r) => <span className="text-xs">{r.accountId ? "linked (other e-mail)" : accountOf(r) ? "same e-mail" : "—"}</span> },
            { key: "mails", header: "Window e-mails", cell: (r) => <span className="text-xs">{(sentBy.get(accountOf(r) ?? "") ?? []).join(", ") || "—"}</span> },
            {
              key: "lost",
              header: "Seat released",
              cell: (r) =>
                r.forfeitedAt && canWrite ? (
                  <form action={restoreFounderSeat} className="flex flex-wrap items-center gap-2">
                    <span className="text-xs">{day(r.forfeitedAt)}</span>
                    <input type="hidden" name="id" value={r.id} />
                    <select aria-label="Reason for restoring the seat" name="reason" required defaultValue="" className="min-w-0 max-w-full rounded border bg-background px-2 py-1 text-sm">
                      <option value="" disabled>Reason</option>
                      {Object.entries(founderRestoreReasons).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    <Button type="submit" size="sm" variant="outline">Restore</Button>
                  </form>
                ) : (
                  "—"
                ),
            },
            { key: "err", header: "Mail error", cell: (r) => <span className="text-xs text-muted-foreground">{r.mailError ?? "—"}</span> },
          ]}
        />
      </SectionCard>
    </div>
  );
}
