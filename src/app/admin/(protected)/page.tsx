import { KpiCard } from "@/components/admin/kpi-card";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  FileText,
  Inbox,
  Mail,
  Minus,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  fetchClarityMetrics,
  metricRow,
  num,
  toDimensionRows,
  findMetric,
} from "@/lib/clarity";
import { PageHeader } from "@/components/admin/page-header";
import {
  DashboardAreaChart,
  DashboardPlatformChart,
  DashboardRangeToggle,
  DashboardSparkline,
  DashboardStatusChart,
  DashboardTopJobs,
  type DayPoint,
} from "@/components/admin/dashboard-charts";
import { QuickActions } from "@/components/admin/quick-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

const DAY = 24 * 60 * 60 * 1000;

function dayKey(d: Date) {
  return d.toISOString().slice(0, 10);
}

function buildSeries(dates: Date[], days: number, now: Date): DayPoint[] {
  const counts = new Map<string, number>();
  for (const d of dates) counts.set(dayKey(d), (counts.get(dayKey(d)) ?? 0) + 1);
  const fmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(now.getTime() - (days - 1 - i) * DAY);
    const key = dayKey(d);
    return { date: key, label: fmt.format(d), count: counts.get(key) ?? 0 };
  });
}

function timeAgo(date: Date, now: Date) {
  const mins = Math.max(1, Math.round((now.getTime() - date.getTime()) / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function platformOf(url: string | undefined) {
  let host = "";
  try {
    host = new URL(url ?? "").hostname.toLowerCase();
  } catch {}
  if (host === "mercor.com" || host.endsWith(".mercor.com")) return "Mercor";
  if (host === "micro1.ai" || host.endsWith(".micro1.ai")) return "Micro1";
  return "Other";
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const { range: rangeParam } = await searchParams;
  const range = [7, 30, 90].includes(Number(rangeParam)) ? Number(rangeParam) : 30;

  const now = new Date();
  const periodStart = new Date(now.getTime() - range * DAY);
  const prevStart = new Date(now.getTime() - 2 * range * DAY);
  const soon = new Date(now.getTime() + 14 * DAY);

  const [
    applications,
    newTotal,
    activeJobs,
    publishedArticles,
    subscribers,
    newestNew,
    expiringJobs,
    drafts,
    clarity,
    clarityBySource,
  ] = await Promise.all([
    prisma.jobApplication.findMany({
      where: { createdAt: { gte: prevStart } },
      select: {
        jobId: true,
        status: true,
        createdAt: true,
        job: { select: { referralUrl: true } },
      },
    }),
    prisma.jobApplication.count({ where: { status: "NEW" } }),
    prisma.job.count({
      where: { active: true, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
    }),
    prisma.article.count({ where: { published: true } }),
    prisma.newsletterSubscriber.findMany({
      where: { createdAt: { gte: prevStart } },
      select: { createdAt: true },
    }),
    prisma.jobApplication.findMany({
      where: { status: "NEW" },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        createdAt: true,
        job: {
          select: { company: true, translations: { where: { locale: "en" }, select: { title: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.job.findMany({
      where: { active: true, expiresAt: { not: null, lte: soon } },
      select: {
        id: true,
        company: true,
        expiresAt: true,
        translations: { where: { locale: "en" }, select: { title: true } },
      },
      orderBy: { expiresAt: "asc" },
      take: 5,
    }),
    prisma.article.findMany({
      where: { published: false },
      select: { id: true, translations: { where: { locale: "en" }, select: { title: true } } },
      orderBy: { updatedAt: "desc" },
      take: 5,
    }),
    fetchClarityMetrics(3).catch(() => null),
    fetchClarityMetrics(3, ["Source"]).catch(() => null),
  ]);

  const current = applications.filter((a) => a.createdAt >= periodStart);
  const previous = applications.filter((a) => a.createdAt < periodStart);
  const subsCurrent = subscribers.filter((s) => s.createdAt >= periodStart);
  const subsPrev = subscribers.length - subsCurrent.length;

  const appSeries = buildSeries(current.map((a) => a.createdAt), range, now);
  const subSeries = buildSeries(subsCurrent.map((s) => s.createdAt), range, now);

  const statusCounts = { NEW: 0, REVIEWED: 0, CONTACTED: 0, REJECTED: 0, HIRED: 0 };
  const platformCounts = new Map<string, number>([
    ["Mercor", 0],
    ["Micro1", 0],
    ["Other", 0],
  ]);
  const perJob = new Map<string, number>();
  for (const a of current) {
    statusCounts[a.status]++;
    const p = platformOf(a.job.referralUrl);
    platformCounts.set(p, (platformCounts.get(p) ?? 0) + 1);
    perJob.set(a.jobId, (perJob.get(a.jobId) ?? 0) + 1);
  }

  const topIds = [...perJob.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const topJobsData = topIds.length
    ? await prisma.job.findMany({
        where: { id: { in: topIds.map(([id]) => id) } },
        select: {
          id: true,
          company: true,
          translations: { where: { locale: "en" }, select: { title: true } },
        },
      })
    : [];
  const topJobs = topIds.map(([id, count]) => {
    const j = topJobsData.find((x) => x.id === id);
    return { id, count, company: j?.company ?? "", title: j?.translations[0]?.title ?? "Untitled job" };
  });

  const traffic = metricRow(clarity, "Traffic");
  const visitors = num(traffic.distinctUserCount);
  const sessions = num(traffic.totalSessionCount);
  const sources = toDimensionRows(findMetric(clarityBySource, "Traffic")?.information ?? []).slice(0, 4);
  const hasClarity = clarity !== null && (visitors > 0 || sessions > 0);

  const expiringCount = expiringJobs.length;
  const nothingToDo = newestNew.length === 0 && expiringCount === 0 && drafts.length === 0;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Applications, jobs and content at a glance."
        actions={<DashboardRangeToggle value={range} />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi
          label="Applications"
          value={current.length}
          icon={Inbox}
          current={current.length}
          previous={previous.length}
          range={range}
          spark={<DashboardSparkline data={appSeries} label="Applications" />}
        />
        <Kpi
          label="To review"
          value={newTotal}
          icon={Users}
          hint="Applications with status New"
        />
        <Kpi label="Active jobs" value={activeJobs} icon={Briefcase} hint="Live and not expired" />
        <Kpi label="Published articles" value={publishedArticles} icon={FileText} hint="Visible on the blog" />
        <Kpi
          label="New subscribers"
          value={subsCurrent.length}
          icon={Mail}
          current={subsCurrent.length}
          previous={subsPrev}
          range={range}
          spark={<DashboardSparkline data={subSeries} color="var(--chart-2)" label="Subscribers" />}
        />
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader>
            <CardTitle>Applications over time</CardTitle>
            <CardDescription>Daily applications, last {range} days.</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <DashboardAreaChart data={appSeries} />
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Needs attention
              {!nothingToDo && (
                <Badge variant="secondary" className="tabular-nums">
                  {newestNew.length + expiringCount + drafts.length}
                </Badge>
              )}
            </CardTitle>
            <CardDescription>Things waiting on you.</CardDescription>
          </CardHeader>
          <CardContent className="flex min-w-0 flex-col gap-4">
            {nothingToDo ? (
              <div className="flex flex-col items-center gap-2 rounded-md border border-dashed py-10 text-center text-sm text-muted-foreground">
                <CheckCircle2 className="size-5" />
                All caught up
              </div>
            ) : (
              <>
                <AttentionSection title="New applications" href="/admin/applications" empty="No applications to review.">
                  {newestNew.map((a) => (
                    <AttentionRow
                      key={a.id}
                      href="/admin/applications"
                      title={`${a.firstName} ${a.lastName}`}
                      sub={`${a.job.translations[0]?.title ?? "Job"} · ${a.job.company}`}
                      meta={timeAgo(a.createdAt, now)}
                    />
                  ))}
                </AttentionSection>
                <Separator />
                <AttentionSection title="Jobs expiring soon" href="/admin/jobs" empty="No jobs expiring in 14 days.">
                  {expiringJobs.map((j) => {
                    const expired = j.expiresAt! <= now;
                    return (
                      <AttentionRow
                        key={j.id}
                        href={`/admin/jobs/${j.id}/edit`}
                        title={j.translations[0]?.title ?? "Untitled job"}
                        sub={j.company}
                        meta={expired ? "Expired" : `in ${Math.max(1, Math.ceil((j.expiresAt!.getTime() - now.getTime()) / DAY))}d`}
                        destructive={expired}
                      />
                    );
                  })}
                </AttentionSection>
                <Separator />
                <AttentionSection title="Draft articles" href="/admin/blog" empty="No drafts.">
                  {drafts.map((a) => (
                    <AttentionRow
                      key={a.id}
                      href={`/admin/blog/${a.id}/edit`}
                      title={a.translations[0]?.title ?? "Untitled"}
                      meta="Draft"
                    />
                  ))}
                </AttentionSection>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid min-w-0 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>By status</CardTitle>
            <CardDescription>Pipeline for the last {range} days.</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <DashboardStatusChart counts={statusCounts} />
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>By platform</CardTitle>
            <CardDescription>Where applicants are sent.</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <DashboardPlatformChart
              data={[...platformCounts.entries()].map(([name, count]) => ({ name, count }))}
            />
          </CardContent>
        </Card>
        <Card className="min-w-0 md:col-span-2 lg:col-span-1">
          <CardHeader>
            <CardTitle>Top jobs</CardTitle>
            <CardDescription>Most applications, last {range} days.</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            {topJobs.length === 0 ? (
              <p className="rounded-md border border-dashed py-10 text-center text-sm text-muted-foreground">
                No applications in this period.
              </p>
            ) : (
              <DashboardTopJobs rows={topJobs} />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <QuickActions
            drafts={drafts.map((a) => ({ id: a.id, title: a.translations[0]?.title ?? "Untitled" }))}
          />
        </div>
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Site traffic</CardTitle>
            <CardDescription>Last 3 days, from Clarity.</CardDescription>
            <CardAction>
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/analytics">View analytics</Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="min-w-0">
            {hasClarity ? (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Visitors</p>
                    <p className="text-2xl font-semibold tabular-nums">{visitors.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Sessions</p>
                    <p className="text-2xl font-semibold tabular-nums">{sessions.toLocaleString()}</p>
                  </div>
                </div>
                {sources.length > 0 && (
                  <ul className="divide-y text-sm">
                    {sources.map((s) => (
                      <li key={s.label} className="flex items-center justify-between gap-3 py-1.5">
                        <span className="min-w-0 truncate">{s.label}</span>
                        <span className="tabular-nums text-muted-foreground">{s.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground">
                <p>Connect Clarity to see visitors and top sources here.</p>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/admin/analytics">Connect Clarity</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function Kpi({
  label,
  value,
  icon: Icon,
  current,
  previous,
  range,
  spark,
  hint,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  current?: number;
  previous?: number;
  range?: number;
  spark?: React.ReactNode;
  hint?: string;
}) {
  let delta: React.ReactNode = null;
  if (current !== undefined && previous !== undefined) {
    const pct = previous === 0 ? (current === 0 ? 0 : 100) : Math.round(((current - previous) / previous) * 100);
    const Arrow = pct > 0 ? ArrowUpRight : pct < 0 ? ArrowDownRight : Minus;
    delta = (
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        <Arrow className="size-3.5" />
        <span className="tabular-nums">
          {pct > 0 ? "+" : ""}
          {pct}%
        </span>
        vs previous {range}d
      </span>
    );
  }
  return (
    <KpiCard
      className="min-w-0"
      label={label}
      value={value.toLocaleString()}
      icon={<Icon className="size-4" />}
      footer={
        <div className="flex flex-col gap-2">
          {spark}
          {delta ?? <span>{hint}</span>}
        </div>
      }
    />
  );
}

function AttentionSection({
  title,
  href,
  empty,
  children,
}: {
  title: string;
  href: string;
  empty: string;
  children: React.ReactNode[];
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">{title}</p>
        <Link href={href} className="text-xs text-muted-foreground hover:underline">
          View all
        </Link>
      </div>
      {children.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-1">{children}</ul>
      )}
    </div>
  );
}

function AttentionRow({
  href,
  title,
  sub,
  meta,
  destructive,
}: {
  href: string;
  title: string;
  sub?: string;
  meta: string;
  destructive?: boolean;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 -mx-2 text-sm hover:bg-muted"
      >
        <span className="min-w-0">
          <span className="block truncate font-medium">{title}</span>
          {sub && <span className="block truncate text-xs text-muted-foreground">{sub}</span>}
        </span>
        <Badge variant={destructive ? "destructive" : "outline"} className="shrink-0">
          {meta}
        </Badge>
      </Link>
    </li>
  );
}
