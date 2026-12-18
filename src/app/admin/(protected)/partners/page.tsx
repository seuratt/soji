import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { KpiCard } from "@/components/admin/kpi-card";
import { StatusPill, type Tone } from "@/components/admin/status-pill";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { LEAD_STATUSES, MAX_FOLLOW_UPS, QUALIFIED_STATUSES, REFERRAL_LINK, REFERRAL_REWARDS, RETENTION_MONTHS, STOP_TEST_DAYS, cleanRef, isLeadStatus, type LeadStatus } from "@/lib/data-partners/programs";
import { purgeStaleLeads, stopTest } from "@/lib/data-partners/store";
import { deletePartnerLead, markFollowUpDone, updatePartnerLead } from "@/app/admin/partners-actions";
import { cn } from "@/lib/utils";

/**
 * /admin/partners: companies that asked about the AI training-data programs from /data-partners (brief micro1-empresas §12).
 * Funnel new → eligible / not eligible → link sent → registered → contract → data approved → paid / lost; notes; next
 * follow-up (at most 2); the 60-day stop test. B2B only: never joined with subscribers or App accounts.
 */
export const dynamic = "force-dynamic";

const LABEL: Record<LeadStatus, string> = {
  new: "New",
  eligible: "Eligible",
  not_eligible: "Not eligible",
  link_sent: "Link sent",
  registered: "Registered",
  contract: "Contract",
  data_approved: "Data approved",
  paid: "Paid",
  lost: "Lost",
};
const TONE: Record<LeadStatus, Tone> = {
  new: "warning",
  eligible: "info",
  not_eligible: "neutral",
  link_sent: "info",
  registered: "info",
  contract: "info",
  data_approved: "success",
  paid: "success",
  lost: "danger",
};
const ELIG: Record<string, [string, Tone]> = {
  eligible: ["Country listed", "success"],
  later: ["Country later (US first)", "info"],
  not_yet: ["Country not listed", "warning"],
  unknown: ["No country", "neutral"],
};
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" }).format(d);

export default async function AdminPartnersPage({ searchParams }: { searchParams: Promise<{ status?: string; lead?: string; ref?: string }> }) {
  const sp = await searchParams;
  const purged = await purgeStaleLeads().catch(() => 0);
  const filter = isLeadStatus(sp.status) ? sp.status : null;
  const refFilter = cleanRef(sp.ref);
  const [leads, counts, test, refs] = await Promise.all([
    prisma.dataPartnerLead.findMany({
      where: { ...(filter ? { status: filter } : {}), ...(refFilter ? { ref: refFilter } : {}) },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.dataPartnerLead.groupBy({ by: ["status"], _count: { _all: true } }),
    stopTest(),
    prisma.dataPartnerLead.groupBy({ by: ["ref"], where: { ref: { not: null } }, _count: { _all: true }, orderBy: { _count: { ref: "desc" } }, take: 30 }),
  ]);
  const n = (s: LeadStatus) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const total = counts.reduce((a, c) => a + c._count._all, 0);
  const qualified = QUALIFIED_STATUSES.reduce((a, s) => a + n(s), 0);
  const today = new Date();
  const dueFollowUps = leads.filter((l) => l.followUpAt && l.followUpAt <= today).length;

  return (
    <>
      <PageHeader
        title="Data partners"
        description={`Companies from /data-partners. Reply within 24 hours (promised on the page); send the referral link by hand only to those who want to go ahead. At most ${MAX_FOLLOW_UPS} follow-ups. Leads with no deal in progress are deleted ${RETENTION_MONTHS} months after their last change.`}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Leads" value={total} footer={purged ? `${purged} deleted now by the ${RETENTION_MONTHS}-month rule` : "Database"} />
        <KpiCard label="Awaiting reply" value={n("new")} footer={dueFollowUps ? `${dueFollowUps} follow-up(s) due` : "Status New"} />
        <KpiCard label="Qualified" value={qualified} info="Eligible or further along (link sent, registered, contract, data approved, paid)." footer={`${n("paid")} paid · ${n("lost")} lost`} />
        <KpiCard
          label={`Stop test (${STOP_TEST_DAYS} days)`}
          info="Marketing council: 0 qualified leads in the first 60 days → take the page down. The clock starts at the first lead, or at DATA_PARTNERS_LIVE_SINCE once the page is public."
          value={!test.started ? "—" : test.verdict === "keep" ? "Keep" : test.verdict === "take_down" ? "Take down" : `${test.daysLeft} d left`}
          progress={test.started ? (test.days / STOP_TEST_DAYS) * 100 : 0}
          footer={!test.started ? "Starts with the first lead" : `Day ${Math.min(test.days, STOP_TEST_DAYS)} of ${STOP_TEST_DAYS} · ${test.qualified} qualified of ${test.total}`}
        />
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link href="/admin/partners" className={cn("rounded-full border px-3 py-1", !filter && "bg-primary text-primary-foreground")}>
          All ({total})
        </Link>
        {LEAD_STATUSES.map((s) => (
          <Link key={s} href={`/admin/partners?status=${s}`} className={cn("rounded-full border px-3 py-1", filter === s && "bg-primary text-primary-foreground")}>
            {LABEL[s]} ({n(s)})
          </Link>
        ))}
      </div>

      {refs.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">From outreach links (?src=):</span>
          {refFilter && (
            <Link href="/admin/partners" className="rounded-full border px-3 py-1">
              All sources
            </Link>
          )}
          {refs.map((r) => (
            <Link
              key={r.ref}
              href={`/admin/partners?ref=${encodeURIComponent(r.ref ?? "")}`}
              className={cn("rounded-full border px-3 py-1", refFilter === r.ref && "bg-primary text-primary-foreground")}
            >
              {r.ref} ({r._count._all})
            </Link>
          ))}
        </div>
      )}

      <Card className="gap-1 p-4 text-sm">
        <span className="text-muted-foreground">Referral link (paste by hand in the reply; never change its UTMs)</span>
        <code className="break-all text-xs">{REFERRAL_LINK}</code>
        <span className="mt-2 text-muted-foreground">SOJI&apos;s referral reward per program (partner&apos;s cards, 18 Dec 2026)</span>
        <ul className="text-xs">
          {Object.entries(REFERRAL_REWARDS).map(([p, r]) => (
            <li key={p}>
              <b>{p}</b>: {r}
            </li>
          ))}
        </ul>
      </Card>

      {leads.length === 0 ? (
        <p className="text-sm text-muted-foreground">{filter ? "No leads with this status." : "No leads yet."}</p>
      ) : (
        <div className="grid gap-4">
          {leads.map((l) => {
            const st = (isLeadStatus(l.status) ? l.status : "new") as LeadStatus;
            const [el, elTone] = ELIG[l.eligibility] ?? ELIG.unknown!;
            const due = l.followUpAt && l.followUpAt <= today;
            return (
              <Card key={l.id} id={`lead-${l.id}`} className={cn("gap-3 p-4", sp.lead === l.id && "ring-2 ring-primary")}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{l.company}</span>
                      <StatusPill tone={TONE[st]}>{LABEL[st]}</StatusPill>
                      <StatusPill>{l.program}</StatusPill>
                      <StatusPill tone={elTone}>{el}</StatusPill>
                      {l.ref && <StatusPill tone="info">src: {l.ref}</StatusPill>}
                      {due && <StatusPill tone="warning">Follow-up due</StatusPill>}
                    </div>
                    <p className="mt-1 text-sm">
                      {l.name} · {l.role} ·{" "}
                      <a className="underline" href={`mailto:${l.email}`}>
                        {l.email}
                      </a>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {[l.country, l.companyStatus, l.peakHeadcount && `peak ${l.peakHeadcount}`, l.tools, `page ${l.locale}`, l.updatesOptInAt && "updates opt-in", l.src && l.src]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    <div>Received {when(l.createdAt)}</div>
                    <div>Status since {when(l.statusChangedAt)}</div>
                    {l.linkSentAt && <div>Link sent {when(l.linkSentAt)}</div>}
                  </div>
                </div>
                <form action={updatePartnerLead} className="grid gap-3 md:grid-cols-[180px_160px_minmax(0,1fr)_auto] md:items-end">
                  <input type="hidden" name="id" value={l.id} />
                  <label className="text-sm">
                    <span className="block text-xs text-muted-foreground">Status</span>
                    <select name="status" defaultValue={st} className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm">
                      {LEAD_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm">
                    <span className="block text-xs text-muted-foreground">
                      Next follow-up ({l.followUpsDone}/{MAX_FOLLOW_UPS} done)
                    </span>
                    <input
                      type="date"
                      name="followUpAt"
                      defaultValue={day(l.followUpAt)}
                      disabled={l.followUpsDone >= MAX_FOLLOW_UPS}
                      className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm disabled:opacity-50"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="block text-xs text-muted-foreground">Notes</span>
                    <textarea name="notes" defaultValue={l.notes ?? ""} rows={2} className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm" />
                  </label>
                  <Button type="submit" size="sm">
                    Save
                  </Button>
                </form>
                <div className="flex flex-wrap gap-2">
                  <form action={markFollowUpDone}>
                    <input type="hidden" name="id" value={l.id} />
                    <Button type="submit" size="sm" variant="outline" disabled={l.followUpsDone >= MAX_FOLLOW_UPS}>
                      {l.followUpsDone >= MAX_FOLLOW_UPS ? "No more follow-ups (2 of 2)" : `Mark follow-up ${l.followUpsDone + 1} done`}
                    </Button>
                  </form>
                  <form action={deletePartnerLead}>
                    <input type="hidden" name="id" value={l.id} />
                    <ConfirmSubmit message={`Delete ${l.company} (${l.email}) for good? This cannot be undone.`} variant="destructive">
                      Delete
                    </ConfirmSubmit>
                  </form>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
