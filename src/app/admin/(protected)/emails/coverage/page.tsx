import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const dynamic = "force-dynamic";

const TZ = "Europe/Lisbon";
const fmt = (d: Date | null) =>
  d ? d.toLocaleString("en-GB", { timeZone: TZ, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

type Reason = "pending" | "duplicate" | "job_unavailable" | "manual" | "invalid_address" | "legacy" | "other";

function reasonOf(a: { autoEmail: boolean; emailSentAt: Date | null; emailSkipReason: string | null }): Reason | "sent" {
  if (a.emailSentAt) return "sent";
  if (!a.autoEmail) return "legacy";
  if (!a.emailSkipReason) return "pending";
  if (a.emailSkipReason === "duplicate" || a.emailSkipReason === "job_unavailable" || a.emailSkipReason === "manual" || a.emailSkipReason === "invalid_address") return a.emailSkipReason;
  return "other";
}

const REASON_LABEL: Record<Reason, string> = {
  pending: "Waiting to be sent",
  duplicate: "Skipped: already emailed for this job",
  job_unavailable: "Skipped: job was closed when the email was due",
  manual: "Skipped by hand",
  invalid_address: "Failed for good: the mail server refuses this address",
  legacy: "Before the automation (never emailed automatically)",
  other: "Skipped (other)",
};

export default async function EmailCoveragePage() {
  const now = new Date();
  const since = new Date(now.getTime() - 14 * 86_400_000);
  const [apps, logs] = await Promise.all([
    prisma.jobApplication.findMany({
      select: {
        id: true, firstName: true, lastName: true, email: true, createdAt: true, locale: true, autoEmail: true,
        emailSentAt: true, emailSkipReason: true, reminderCount: true, clickedAt: true,
        job: { select: { slug: true, active: true, expiresAt: true, company: true, translations: { where: { locale: "en" }, select: { title: true } } } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.emailLog.findMany({
      where: { createdAt: { gte: since }, kind: { notIn: ["newsletter", "NEWSLETTER"] } },
      select: { createdAt: true, status: true, kind: true, error: true },
    }),
  ]);

  // per person: did they ever get an email from us?
  const byPerson = new Map<string, typeof apps>();
  for (const a of apps) {
    const k = a.email.trim().toLowerCase();
    (byPerson.get(k) ?? byPerson.set(k, []).get(k)!).push(a);
  }
  const counts: Record<string, number> = {};
  for (const a of apps) counts[reasonOf(a)] = (counts[reasonOf(a)] ?? 0) + 1;

  const neverEmailed = [...byPerson.entries()]
    .filter(([, list]) => list.every((a) => !a.emailSentAt))
    .map(([email, list]) => ({ email, list }))
    .sort((x, y) => x.list[0].createdAt.getTime() - y.list[0].createdAt.getTime());
  const neverAuto = neverEmailed.filter((p) => p.list.some((a) => a.autoEmail));
  const neverLegacy = neverEmailed.filter((p) => p.list.every((a) => !a.autoEmail));

  // applications that were skipped because the job closed, even if the person got another email
  const skippedClosed = apps.filter((a) => a.emailSkipReason === "job_unavailable");

  // sends per day (14 days)
  const days = new Map<string, { sent: number; failed: number; rate: number; conf: number; rem: number }>();
  for (const l of logs) {
    const d = l.createdAt.toISOString().slice(0, 10);
    const r = days.get(d) ?? { sent: 0, failed: 0, rate: 0, conf: 0, rem: 0 };
    const st = l.status.toUpperCase();
    if (st === "SENT") { r.sent++; if (l.kind.toUpperCase() === "REMINDER") r.rem++; else r.conf++; }
    else if (st === "FAILED") { r.failed++; if ((l.error ?? "").includes("ratelimit")) r.rate++; }
    days.set(d, r);
  }
  const dayRows = [...days.entries()].sort((a, b) => b[0].localeCompare(a[0]));

  const titleOf = (a: (typeof apps)[number]) => a.job.translations[0]?.title ?? a.job.slug;
  const jobState = (a: (typeof apps)[number]) => (a.job.active && (!a.job.expiresAt || a.job.expiresAt > now) ? "open" : "closed");

  return (
    <>
      <PageHeader
        title="Email coverage"
        description="Who applied, who got an email from us, and who did not. Read-only."
        actions={<Button asChild variant="outline"><Link href="/admin/emails">Back to Emails</Link></Button>}
      />
      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {[
          ["Applications", apps.length],
          ["Confirmation sent", counts.sent ?? 0],
          ["Waiting to be sent", counts.pending ?? 0],
          ["Skipped: job closed", counts.job_unavailable ?? 0],
          ["Skipped: duplicate", counts.duplicate ?? 0],
          ["Address refused", counts.invalid_address ?? 0],
          ["Before automation", counts.legacy ?? 0],
        ].map(([label, n]) => (
          <div key={String(label)} className="rounded-lg border p-3">
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="mt-1 text-xl font-semibold">{n}</div>
          </div>
        ))}
      </section>
      <p className="mt-3 text-sm text-muted-foreground">
        {byPerson.size} different people · {neverEmailed.length} never got any email from us ({neverAuto.length} with automation on, {neverLegacy.length} from before it).
        {(counts.manual ?? 0) + (counts.other ?? 0) > 0 && ` ${(counts.manual ?? 0) + (counts.other ?? 0)} skipped by hand or other reasons.`}
      </p>

      <section className="mt-8">
        <h2 className="text-base font-semibold">Sends per day (last 14 days, application emails only)</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Hostinger limits outgoing mail. &ldquo;Rate-limited&rdquo; counts attempts the server refused with the rate-limit error; those people are retried every 30 minutes.
        </p>
        <Table className="mt-3">
          <TableHeader><TableRow><TableHead>Day (UTC)</TableHead><TableHead>Sent</TableHead><TableHead>Confirmations</TableHead><TableHead>Reminders</TableHead><TableHead>Failed</TableHead><TableHead>Rate-limited</TableHead></TableRow></TableHeader>
          <TableBody>
            {dayRows.map(([d, r]) => (
              <TableRow key={d}><TableCell>{d}</TableCell><TableCell>{r.sent}</TableCell><TableCell>{r.conf}</TableCell><TableCell>{r.rem}</TableCell><TableCell>{r.failed}</TableCell><TableCell>{r.rate}</TableCell></TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <section className="mt-8">
        <h2 className="text-base font-semibold">People who never got an email from us ({neverEmailed.length})</h2>
        <Table className="mt-3">
          <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Applied</TableHead><TableHead>Job(s)</TableHead><TableHead>Why no email</TableHead><TableHead>Job now</TableHead></TableRow></TableHeader>
          <TableBody>
            {neverEmailed.map(({ email, list }) => (
              <TableRow key={email}>
                <TableCell className="font-medium">{email}<div className="text-xs text-muted-foreground">{list[0].firstName} {list[0].lastName} · {list[0].locale.toUpperCase()}</div></TableCell>
                <TableCell>{fmt(list[0].createdAt)}</TableCell>
                <TableCell className="whitespace-normal">{list.map((a) => <div key={a.id} className="text-xs">{titleOf(a)} <span className="text-muted-foreground">({a.job.company})</span></div>)}</TableCell>
                <TableCell className="whitespace-normal">{[...new Set(list.map((a) => { const r = reasonOf(a); return r === "sent" ? "sent" : REASON_LABEL[r]; }))].join("; ")}</TableCell>
                <TableCell>{list.map((a) => <Badge key={a.id} variant={jobState(a) === "open" ? "secondary" : "outline"} className="mr-1">{jobState(a)}</Badge>)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <section className="mt-8">
        <h2 className="text-base font-semibold">Applications skipped because the job closed first ({skippedClosed.length})</h2>
        <p className="mt-1 text-sm text-muted-foreground">These people applied while the job was open but the email was due after it closed, so none was sent for that application.</p>
        <Table className="mt-3">
          <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Applied</TableHead><TableHead>Job</TableHead><TableHead>Got another email?</TableHead></TableRow></TableHeader>
          <TableBody>
            {skippedClosed.map((a) => {
              const others = byPerson.get(a.email.trim().toLowerCase())!.some((x) => x.emailSentAt);
              return (
                <TableRow key={a.id}><TableCell className="font-medium">{a.email}</TableCell><TableCell>{fmt(a.createdAt)}</TableCell><TableCell className="whitespace-normal text-xs">{titleOf(a)} ({a.job.company})</TableCell><TableCell>{others ? "yes (another application)" : "no"}</TableCell></TableRow>
              );
            })}
          </TableBody>
        </Table>
      </section>
    </>
  );
}
