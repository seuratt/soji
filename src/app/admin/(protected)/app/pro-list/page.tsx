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
import { bfBonusMonth, group1Closed, shownGiven } from "@/lib/pro/black-friday";
import { applyFounderMerge, previewFounderMerge, restoreFounderSeat, sendFounderLaunchAll, sendFounderLaunchBatch } from "@/app/admin/app-actions";
import { launchDrainOn, launchMailProgress } from "@/lib/pro/launch-mail";
import { ADMIN_BF, readPreview, type MergeFlag, type MxState } from "@/lib/pro/merge-pending";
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

const flagLabel: Record<MergeFlag, string> = {
  link_valid: "E-mail link still valid (link ainda válido)",
  format: "Invalid format",
  typo: "Domain looks mistyped",
  duplicate: "Likely duplicate",
  no_mx: "Domain without MX",
  mx_unknown: "MX did not answer",
};
const mxLabel: Record<MxState, string> = { ok: "MX ok", none: "No MX", unknown: "No answer", skipped: "Not checked" };

const mergeMessages: Record<string, string> = {
  stale: "That preview expired or was replaced. Run the preview again before confirming.",
  confirm_required: "Tick the confirmation box to apply the preview.",
};

export default async function AdminProListPage({ searchParams }: { searchParams: Promise<{ restore?: string; merge?: string; g1?: string; g2?: string; list?: string; skip?: string; launch?: string; ls?: string; lf?: string }> }) {
  const { actor } = await requireAppAdmin("accounts:manage");
  const canExport = actor.capabilities.has("pilot:admin");
  const canMerge = actor.capabilities.has("pilot:admin");
  const canWrite = !usingAppPostgres();
  const sp = await searchParams;
  const result = sp.restore;
  const mergeFeedback = sp.merge === "applied"
    ? `Merged: ${Number(sp.g1) || 0} into group 1, ${Number(sp.g2) || 0} into group 2, ${Number(sp.list) || 0} on the launch list; ${Number(sp.skip) || 0} left out. Nothing was e-mailed.`
    : sp.merge ? (mergeMessages[sp.merge] ?? null) : null;
  const launchFeedback = sp.launch === "all" ? `Started: ${Number(sp.ls) || 0} sent now, ${Number(sp.lf) || 0} failed. The rest go out every 5 minutes (40 per run); refresh to follow.` : sp.launch === "sent" ? `Batch done: ${Number(sp.ls) || 0} sent, ${Number(sp.lf) || 0} failed.` : sp.launch === "confirm_required" ? "Tick the box to send." : null;
  const [launch, draining] = await Promise.all([launchMailProgress(), launchDrainOn()]);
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
  // APP-555 "Juntar pendentes": the dry run, with the e-mails read here (the stored preview keeps only ids and flags).
  const preview = await readPreview();
  const previewEmails = preview?.rows.length
    ? new Map((await appDb().proWaitlist.findMany({ where: { id: { in: preview.rows.map((r) => r.id) } }, select: { id: true, email: true, consentAt: true, confirmedAt: true } })).map((r) => [r.id, r]))
    : new Map<string, { id: string; email: string; consentAt: Date; confirmedAt: Date | null }>();
  const previewClean = preview?.rows.filter((r) => r.flags.length === 0) ?? [];
  const g1Closed = group1Closed();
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
        {PRO_WAVES.map((w, i) =>
          i === 0 && g1Closed ? (
            // D1: group 1 is closed and may hold more than 50 (every seat saved until 30/11 is honoured).
            <KpiCard key={i} label={`Group 1 · €${w.month / 100}/month`} value={`${inWave(1)} · closed`} icon={<UserCheck />} footer="Seats saved until 30/11 honoured (may pass 50)" />
          ) : (
            <KpiCard key={i} label={`Group ${i + 1} · €${w.month / 100}/month`} value={`${inWave(i + 1)} / ${w.size}`} icon={<UserCheck />} progress={Math.min(100, (inWave(i + 1) / w.size) * 100)} />
          ),
        )}
        <KpiCard label="Waiting for confirmation" value={rows.length - confirmed.length} icon={<Hourglass />} footer="Links expire after 72 h" />
        <KpiCard label="E-mail failed (unconfirmed)" value={failed.length} icon={<MailWarning />} footer="They can sign up again to get a new link" />
        <KpiCard label="Launch list (normal price)" value={confirmed.filter((r) => !r.wave).length} icon={<Users />} />
        <KpiCard label="Open now" value={open.wave ? `Group ${open.wave} · ${open.left} left` : "Founder groups full"} icon={<Users />} />
      </div>
      <SectionCard
        title="Launch e-mail (email de abertura)"
        description="Owner 08/12: everyone on the list with a seat gets the launch e-mail, 20 per press. A row is never e-mailed twice; failed rows are listed and not retried."
      >
        <div id="launch" className="flex flex-col gap-3 scroll-mt-24">
          {launchFeedback && <p role="status" className="text-sm">{launchFeedback}</p>}
          <p className="text-sm">{launch.total} with a seat · {launch.sent} sent · {launch.failed} failed · {launch.left} left{draining && launch.left > 0 ? " · sending to everyone left (every 5 min)" : ""}</p>
          {canMerge && launch.left > 0 && !draining && (
            <form action={sendFounderLaunchAll} className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="confirm" required /> Pedro said yes to sending to everyone (09/12)
              </label>
              <Button type="submit" size="sm">Send to everyone left ({launch.left})</Button>
            </form>
          )}
          {canMerge && launch.left > 0 && (
            <form action={sendFounderLaunchBatch} className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="confirm" required /> Pedro said yes to sending (08/12)
              </label>
              <Button type="submit" size="sm">Send next {Math.min(20, launch.left)}</Button>
            </form>
          )}
        </div>
      </SectionCard>
      <SectionCard
        title="Merge pending sign-ups (Juntar pendentes)"
        description="Owner decisions D1–D3 (01/12): unconfirmed sign-ups get a seat without the e-mail link. Saved until 30/11 → group 1 (may pass 50); later → group 2 (may pass 50, owner 08/12). Run the preview first; only clean rows are confirmed, marked admin-bf. Nothing is e-mailed."
      >
        <div id="merge" className="flex flex-col gap-4 scroll-mt-24">
          {mergeFeedback && <p role="status" className="text-sm">{mergeFeedback}</p>}
          <form action={previewFounderMerge}>
            <Button type="submit" size="sm" variant="outline">{preview ? "Run the preview again" : "Preview (dry run)"}</Button>
          </form>
          {preview && (
            <>
              <p className="text-sm">
                Preview of {preview.at.slice(0, 16).replace("T", " ")} UTC by {preview.by}: {preview.rows.length} pending · {preview.rows.filter((r) => r.group === 1 && !r.flags.length).length} to group 1 ·{" "}
                {preview.rows.filter((r) => r.group === 2 && !r.flags.length).length} to group 2 · {preview.rows.length - previewClean.length} left out.{" "}
                {preview.mxChecked ? "MX checked now." : "MX not checked (only a server with FOUNDER_MX_CHECK=1 looks domains up)."} Valid for 30 minutes.
              </p>
              {canMerge ? (
                <form action={applyFounderMerge} className="flex flex-wrap items-center gap-3">
                  <input type="hidden" name="previewAt" value={preview.at} />
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="confirm" required /> Pedro said yes to D2 (add without the e-mail confirmation)
                  </label>
                  <Button type="submit" size="sm" disabled={!previewClean.length}>Confirm {previewClean.length} clean rows</Button>
                </form>
              ) : (
                <p className="text-sm text-muted-foreground">Confirming needs the pilot:admin capability.</p>
              )}
              <ResponsiveTable
                // Rows with a problem first, so they are seen before confirming.
                data={[...preview.rows].sort((a, b) => b.flags.length - a.flags.length)}
                rowKey={(r) => r.id}
                columns={[
                  { key: "email", header: "E-mail", primary: true, cell: (r) => <span className="break-all">{previewEmails.get(r.id)?.email ?? "(gone)"}</span> },
                  { key: "at", header: "Signed up", cell: (r) => <span className="text-xs">{day(previewEmails.get(r.id)?.consentAt ?? null)}</span> },
                  { key: "group", header: "Goes to", cell: (r) => `Group ${r.group}` },
                  { key: "mx", header: "MX", cell: (r) => <span className="text-xs">{mxLabel[r.mx]}</span> },
                  {
                    key: "flags",
                    header: "Check",
                    cell: (r) =>
                      r.flags.length ? (
                        <span className="flex flex-wrap gap-1">{r.flags.map((f) => <StatusPill key={f} tone={f === "link_valid" ? "neutral" : "danger"}>{flagLabel[f]}</StatusPill>)}</span>
                      ) : (
                        <StatusPill tone="success">Clean</StatusPill>
                      ),
                  },
                ]}
              />
            </>
          )}
        </div>
      </SectionCard>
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
            { key: "bf", header: "Black Friday +1 month", cell: (r) => (r.confirmedAt && bfBonusMonth(r) ? (r.bonusAppliedAt ? `Applied ${day(r.bonusAppliedAt)}` : "Yes") : "—") },
            { key: "by", header: "Confirmed by", cell: (r) => <span className="text-xs">{r.confirmedAt ? (r.confirmedBy === ADMIN_BF ? "Admin (D2)" : r.confirmedBy ?? "E-mail link") : "—"}</span> },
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
