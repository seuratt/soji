import { appDb } from "@/lib/app/db";
import Link from "next/link";
import { Award, GraduationCap, Plus, Ticket, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/admin/page-header";
import { KpiCard } from "@/components/admin/kpi-card";
import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { ResponsiveTable } from "@/components/admin/responsive-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { getAcademySettings } from "@/lib/academy/settings";
import { boughtCourse, hoursAgo, isPast } from "@/lib/academy/access";
import { EXAM } from "@/lib/academy/access";
import { adminCorrectName, adminImportDraftContent, adminRevokeCertificate, adminRevokeSessions, saveAcademySettings } from "../../academy-actions";
import { draftImportStatus } from "@/lib/academy/import-draft";

export const dynamic = "force-dynamic";
const TABS = [["overview", "Overview"], ["content", "Modules"], ["questions", "Questions"], ["learners", "Learners"], ["exams", "Exams"]] as const;
const eur = (c: number) => new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(c / 100);
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "—");

export default async function AdminAcademyPage({ searchParams }: { searchParams: Promise<{ tab?: string; imported?: string }> }) {
  const { tab: tabParam, imported } = await searchParams;
  const tab = TABS.some(([k]) => k === tabParam) ? (tabParam as (typeof TABS)[number][0]) : "overview";
  const settings = await getAcademySettings();
  if (!(await tablesReady())) return <MigrationPending />;

  return (
    <>
      <PageHeader title="Academy" description="SOJI Academy: course, exam, certificates and the free CV review that comes with it." actions={<Button asChild><Link href="/admin/academy/modules/new"><Plus /> New module</Link></Button>} />
      <nav className="mt-4 flex flex-wrap gap-1 border-b" aria-label="Academy sections">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/admin/academy?tab=${k}`} aria-current={k === tab ? "page" : undefined} className={`-mb-px border-b-2 px-3 py-2 text-sm ${k === tab ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{label}</Link>
        ))}
      </nav>
      <div className="mt-6 space-y-6">
        {tab === "overview" && <Overview settings={settings} />}
        {tab === "content" && <Modules imported={!!imported} />}
        {tab === "questions" && <Questions />}
        {tab === "learners" && <Learners />}
        {tab === "exams" && <Exams />}
      </div>
    </>
  );
}

/** False when the Academy tables are missing (the migration has not run on this database yet). Any other error is rethrown. */
async function tablesReady() {
  try {
    await appDb().academyLearner.count({ take: 1 } as never);
    return true;
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P2021" || code === "P2022") return false;
    throw e;
  }
}

function MigrationPending() {
  return (
    <>
      <PageHeader title="Academy" description="SOJI Academy: course, exam, certificates and the free CV review that comes with it." />
      <SectionCard title="Database migration pending" description="The Academy tables do not exist on this database yet, so this page cannot load.">
        <p className="text-sm">Run the migration once, then reload this page. It is safe to run more than once.</p>
        <pre className="mt-3 overflow-x-auto rounded-md bg-muted p-3 text-xs">curl -H &quot;x-cron-secret: $CRON_SECRET&quot; https://hiring.sojistudio.com/api/cron/migrate</pre>
      </SectionCard>
    </>
  );
}

async function Overview({ settings }: { settings: Awaited<ReturnType<typeof getAcademySettings>> }) {
  const [learners, paid, certs, vouchers, attempts, passed] = await Promise.all([
    appDb().academyLearner.count({ where: { deletedAt: null } }),
    appDb().academyLearner.findMany({ where: { paidAt: { not: null }, refundedAt: null }, select: { amountCents: true } }),
    appDb().academyCertificate.count({ where: { revokedAt: null } }),
    prisma.cvVoucher.findMany({ select: { usedAt: true, revokedAt: true, expiresAt: true } }),
    appDb().academyAttempt.count({ where: { submittedAt: { not: null } } }),
    appDb().academyAttempt.count({ where: { passed: true } }),
  ]);
  const revenue = paid.reduce((s, p) => s + (p.amountCents ?? 0), 0);
  const used = vouchers.filter((v) => v.usedAt).length;
  const open = vouchers.filter((v) => !v.usedAt && !v.revokedAt && !isPast(v.expiresAt)).length;
  const until = settings.launchUntil ? settings.launchUntil.toISOString().slice(0, 16) : "";
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Accounts" icon={<Users />} value={learners} footer="Free and paid" />
        <KpiCard label="Real sales" icon={<GraduationCap />} value={paid.length} footer={`${eur(revenue)} paid through Stripe. Vouchers are not counted as sales.`} info="Only learners who paid through Stripe and were not refunded. A CV review paid with a course voucher has an amount of 0 and is never counted as revenue." />
        <KpiCard label="Certificates" icon={<Award />} value={certs} footer={`${passed} passes in ${attempts} exam attempts`} />
        <KpiCard label="CV review vouchers" icon={<Ticket />} value={`${used}/${vouchers.length}`} footer={`${used} used · ${open} still open. Each used voucher costs a CV review.`} info="Watch the cost: each voucher of level 2 uses the Market Match analysis. If the cost per request is above about 3 EUR, set the voucher level to 1." />
      </div>
      <SectionCard title="Settings" description="The Academy is off until you switch it on. Nothing is shown to visitors while it is off; a signed-in admin always sees it.">
        <form action={saveAcademySettings} className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center gap-2"><Switch id="enabled" name="enabled" defaultChecked={settings.enabled} /><Label htmlFor="enabled">Open to the public</Label></div>
          <div className="flex items-center gap-2"><Switch id="legal" name="legal" defaultChecked={settings.legalApproved} /><Label htmlFor="legal">Privacy, terms and refund texts approved</Label></div>
          <div className="space-y-1"><Label htmlFor="price">Normal price (cents)</Label><Input id="price" name="price" type="number" min={100} defaultValue={settings.priceCents} /></div>
          <div className="space-y-1"><Label htmlFor="launchPrice">Launch price (cents)</Label><Input id="launchPrice" name="launchPrice" type="number" min={100} defaultValue={settings.launchPriceCents} /></div>
          <div className="space-y-1 sm:col-span-2"><Label htmlFor="launchUntil">Launch price ends (real date: the price must go up then)</Label><Input id="launchUntil" name="launchUntil" type="datetime-local" defaultValue={until} /><p className="text-xs text-muted-foreground">Leave empty for no launch price. The crossed-out price only shows while this date is in the future.</p></div>
          <div className="space-y-1"><Label htmlFor="voucherLevel">CV review voucher level</Label>
            <select id="voucherLevel" name="voucherLevel" defaultValue={String(settings.voucherLevel)} className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"><option value="2">2: CV Rebuild + Market Match</option><option value="1">1: CV Rebuild</option></select></div>
          <div className="sm:col-span-2"><Button type="submit">Save settings</Button></div>
        </form>
      </SectionCard>
      <p className="text-xs text-muted-foreground">Exam: {EXAM.questions} questions, {EXAM.minutes} min, {EXAM.passPercent}% to pass, {EXAM.maxAttempts} attempts. Changing these needs a code change.</p>
    </>
  );
}

async function Modules({ imported }: { imported: boolean }) {
  const importStatus = await draftImportStatus(prisma);
  const canImport = importStatus.missing > 0 || importStatus.examPending;
  const mods = await appDb().academyModule.findMany({ orderBy: { order: "asc" }, include: { translations: { where: { locale: "en" } }, steps: { include: { translations: { select: { locale: true } } } }, _count: { select: { questions: true } } } });
  return (
    <>
      {imported && <p role="status" className="rounded-md bg-emerald-500/10 p-3 text-sm">Draft content imported. Everything is unpublished: read each module and question, fix what is wrong, then publish.</p>}
      {canImport && (
        <SectionCard title="Draft course" description={`The first draft of the course is ready to import: ${importStatus.missing} of ${importStatus.total} modules not imported yet, and ${importStatus.questions} questions in total (EN, PT, ES). Everything arrives unpublished. A person must read and approve each module before publishing; none of it has been reviewed.`}>
          <form action={adminImportDraftContent}><Button type="submit">Import draft content</Button></form>
        </SectionCard>
      )}
    <ResponsiveTable
      data={mods}
      rowKey={(m) => m.id}
      empty="No modules yet. Create the first one."
      columns={[
        { key: "title", header: "Module", primary: true, cell: (m) => <Link className="font-medium underline-offset-2 hover:underline" href={`/admin/academy/modules/${m.id}`}>{m.order}. {m.translations[0]?.title ?? m.slug}</Link> },
        { key: "access", header: "Access", cell: (m) => <StatusPill tone={m.free ? "info" : "neutral"}>{m.free ? "Free" : "Paid"}</StatusPill> },
        { key: "state", header: "Status", cell: (m) => <StatusPill tone={m.published ? "success" : "warning"}>{m.published ? "Published" : "Draft"}</StatusPill> },
        { key: "langs", header: "Languages", cell: (m) => { const l = new Set(m.steps.flatMap((s) => s.translations.map((t) => t.locale))); return ["en", "pt", "es"].map((x) => (l.has(x) ? x.toUpperCase() : "·")).join(" "); } },
        { key: "q", header: "Quiz questions", cell: (m) => m._count.questions },
        { key: "min", header: "Minutes", cell: (m) => m.minutes },
      ]}
    />
    </>
  );
}

async function Questions() {
  const qs = await appDb().academyQuestion.findMany({ orderBy: { id: "asc" }, include: { module: { select: { order: true, slug: true } }, translations: { select: { locale: true, prompt: true } } } });
  const exam = qs.filter((q) => q.published && q.inExam).length;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{exam} published questions in the exam bank (the exam draws {EXAM.questions}; it needs at least 10 to open, and 3 to 5 times {EXAM.questions} to be fair on a retry).</p>
        <Button asChild size="sm"><Link href="/admin/academy/questions/new"><Plus /> New question</Link></Button>
      </div>
      <ResponsiveTable
        data={qs}
        rowKey={(q) => q.id}
        empty="No questions yet."
        columns={[
          { key: "p", header: "Question", primary: true, cell: (q) => <Link className="underline-offset-2 hover:underline" href={`/admin/academy/questions/${q.id}`}>{(q.translations.find((t) => t.locale === "en") ?? q.translations[0])?.prompt.slice(0, 90) ?? q.id}</Link> },
          { key: "m", header: "Module", cell: (q) => (q.module ? `${q.module.order}. ${q.module.slug}` : "Exam only") },
          { key: "t", header: "Type", cell: (q) => q.type },
          { key: "l", header: "Languages", cell: (q) => ["en", "pt", "es"].map((x) => (q.translations.some((t) => t.locale === x) ? x.toUpperCase() : "·")).join(" ") },
          { key: "s", header: "Status", cell: (q) => <StatusPill tone={q.published ? "success" : "warning"}>{q.published ? "Published" : "Draft"}</StatusPill> },
        ]}
      />
    </>
  );
}

async function Learners() {
  const since = hoursAgo(48);
  const learners = await appDb().academyLearner.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { _count: { select: { stepProgress: true, attempts: true } }, certificates: { where: { revokedAt: null }, select: { code: true } }, sessions: { where: { revokedAt: null, createdAt: { gte: since } }, select: { country: true } } },
  });
  return (
    <ResponsiveTable
      data={learners}
      rowKey={(l) => l.id}
      empty="No learners yet."
      columns={[
        { key: "n", header: "Learner", primary: true, cell: (l) => (<div><p className="font-medium">{l.deletedAt ? "(deleted)" : l.name}</p><p className="text-xs text-muted-foreground">{l.deletedAt ? "" : l.email}</p></div>) },
        { key: "st", header: "Status", cell: (l) => (<div className="flex flex-wrap gap-1">{l.deletedAt ? <StatusPill>Deleted</StatusPill> : null}{boughtCourse(l) ? <StatusPill tone="success">Paid</StatusPill> : l.refundedAt ? <StatusPill tone="danger">Refunded</StatusPill> : <StatusPill>Free</StatusPill>}{l.emailVerifiedAt ? null : <StatusPill tone="warning">E-mail not confirmed</StatusPill>}</div>) },
        { key: "p", header: "Steps · attempts", cell: (l) => `${l._count.stepProgress} · ${l._count.attempts}` },
        { key: "c", header: "Certificate", cell: (l) => l.certificates[0]?.code ?? "—" },
        { key: "s", header: "Sharing check (48 h)", cell: (l) => { const countries = new Set(l.sessions.map((s) => s.country).filter(Boolean)); const flag = countries.size >= 3 || l.sessions.length > 6; return flag ? <StatusPill tone="danger">{countries.size} countries · {l.sessions.length} sessions</StatusPill> : <span className="text-muted-foreground">{l.sessions.length} sessions</span>; } },
        { key: "d", header: "Joined", cell: (l) => day(l.createdAt) },
      ]}
      actions={(l) => l.deletedAt ? null : (
        <div className="flex flex-col gap-2">
          <form action={adminRevokeSessions}><input type="hidden" name="learnerId" value={l.id} /><Button type="submit" size="sm" variant="outline">Sign out everywhere</Button></form>
          {l.certificates[0] && (<>
            <form action={adminRevokeCertificate}><input type="hidden" name="learnerId" value={l.id} /><Button type="submit" size="sm" variant="outline">Revoke certificate</Button></form>
            <form action={adminCorrectName} className="flex w-56 flex-col gap-2"><input type="hidden" name="learnerId" value={l.id} /><Input name="name" defaultValue={l.name} className="h-8 w-full" aria-label="Corrected name" /><Button type="submit" size="sm" variant="outline" title="Revokes the current certificate and issues a new one with the corrected name">Correct name</Button></form>
          </>)}
        </div>
      )}
    />
  );
}

async function Exams() {
  const attempts = await appDb().academyAttempt.findMany({ where: { submittedAt: { not: null } }, orderBy: { submittedAt: "desc" }, take: 100, include: { learner: { select: { name: true, email: true, deletedAt: true } } } });
  return (
    <ResponsiveTable
      data={attempts}
      rowKey={(a) => a.id}
      empty="No exam attempts yet."
      columns={[
        { key: "n", header: "Learner", primary: true, cell: (a) => (a.learner.deletedAt ? "(deleted)" : a.learner.name) },
        { key: "s", header: "Score", cell: (a) => `${a.score ?? "—"}%` },
        { key: "r", header: "Result", cell: (a) => <StatusPill tone={a.passed ? "success" : "warning"}>{a.passed ? "Passed" : "Not passed"}</StatusPill> },
        { key: "t", header: "Time used", cell: (a) => (a.submittedAt ? `${Math.max(1, Math.round((a.submittedAt.getTime() - a.startedAt.getTime()) / 60000))} min` : "—") },
        { key: "d", header: "Date", cell: (a) => day(a.submittedAt) },
      ]}
    />
  );
}
