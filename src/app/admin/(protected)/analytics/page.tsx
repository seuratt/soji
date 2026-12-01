import { KpiCard } from "@/components/admin/kpi-card";
import {
  fetchClarityMetrics,
  findMetric,
  formatDuration,
  formatPercent,
  metricRow,
  num,
  toDimensionRows,
  topDimensionLabel,
  sessionsWithMetric,
  type ClarityMetric,
  type DimensionRow,
} from "@/lib/clarity";
import { summarizeHits, type HitSummary } from "@/lib/page-hit";
import { summarizeFeedHits, type FeedSummary } from "@/lib/feed-hit";
import { ratePer100, summarizeLandingConversions, type LandingRow } from "@/lib/landing-conversion";
import { LANDING_EVENTS } from "@/lib/landing";
import { summarizeSources } from "@/lib/newsletter-stats";
import { prisma } from "@/lib/prisma";
import { getAiHealth } from "@/lib/ai-health";
import { PeriodSwitch, parsePeriod } from "@/components/admin/period-switch";
import { PageHeader } from "@/components/admin/page-header";
import { RankedBarChart } from "@/components/admin/analytics-charts";
import { ResponsiveTable } from "@/components/admin/responsive-table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ExternalLink, TriangleAlert } from "lucide-react";

const FRUSTRATION_METRICS: {
  metricName: string;
  describe: (sessionsWithIssue: number, totalSessions: number) => string;
}[] = [
  {
    metricName: "DeadClickCount",
    describe: (n, total) =>
      `${sessionsPhrase(n, total)} had a click that didn't do anything (a "dead click").`,
  },
  {
    metricName: "RageClickCount",
    describe: (n, total) =>
      `${sessionsPhrase(n, total)} showed rapid, frustrated clicking on the same spot (a "rage click").`,
  },
  {
    metricName: "ExcessiveScroll",
    describe: (n, total) =>
      `${sessionsPhrase(n, total)} showed erratic, back-and-forth scrolling — often a sign someone couldn't find what they needed.`,
  },
  {
    metricName: "QuickbackClick",
    describe: (n, total) =>
      `${sessionsPhrase(n, total)} left a page almost immediately after opening it.`,
  },
  {
    metricName: "ScriptErrorCount",
    describe: (n, total) =>
      `${sessionsPhrase(n, total)} hit a technical error while on the site.`,
  },
  {
    metricName: "ErrorClickCount",
    describe: (n, total) => `${sessionsPhrase(n, total)} clicked something that was broken.`,
  },
];

function sessionsPhrase(n: number, total: number) {
  if (total > 0) return `${n} of ${total} sessions`;
  return n === 1 ? "1 session" : `${n} sessions`;
}

/** Request-time cutoff (server component, rendered once per request). */
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const days = parsePeriod((await searchParams).days);
  const [overview, byCountry, byPage] = await Promise.all([
    fetchClarityMetrics(3),
    fetchClarityMetrics(3, ["Country"]),
    fetchClarityMetrics(3, ["PageTitle"]),
  ]);

  const missingToken = overview === null && byCountry === null && byPage === null;
  const hits = await summarizeHits(days).catch(() => null);
  const feeds = await summarizeFeedHits(days).catch(() => null);
  const aiHealth = await getAiHealth();
  const funnel = await applyFunnel(days).catch(() => []);
  const landings = await summarizeLandingConversions(days).catch(() => null);
  const since30 = daysAgo(30);
  const [subs, lifecycle] = await Promise.all([
    prisma.newsletterSubscriber.findMany({ select: { signupSource: true, createdAt: true, unsubscribedAt: true } }).catch(() => []),
    prisma.emailLog.groupBy({ by: ["kind", "status"], where: { kind: { in: ["WELCOME", "DAY3"] }, createdAt: { gte: since30 } }, _count: true }).catch(() => []),
  ]);

  return (
    <>
      <PageHeader
        title="Analytics"
        description="Own counters follow the period you pick. Microsoft Clarity always shows the last 3 days (its limit)."
        actions={
          <>
            <PeriodSwitch current={days} basePath="/admin/analytics" />
          <Button variant="outline" asChild>
            <a href="https://clarity.microsoft.com" target="_blank" rel="noreferrer">
              Open Clarity dashboard
              <ExternalLink />
            </a>
          </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiCard label={`Page views, ${days} d`} value={hits ? hits.total.toLocaleString() : "—"} footer="Own counter" />
        <KpiCard label={`Feed and AI-file requests, ${days} d`} value={feeds ? feeds.total.toLocaleString() : "—"} footer="Own counter" />
        <KpiCard
          label={`Applications via SOJI, ${days} d`}
          value={funnel.reduce((n, r) => n + r.applications, 0).toLocaleString()}
          footer="Exact, from the database"
        />
        <KpiCard label="Sessions, last 3 d" value={num(metricRow(overview, "Traffic").totalSessionCount).toLocaleString()} footer="Microsoft Clarity" />
      </div>
      {aiHealth && !aiHealth.ok && (
        <Alert>
          <TriangleAlert />
          <AlertTitle>The AI-assistant files need attention</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4">
              {aiHealth.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            <p className="mt-1 text-xs">Checked {new Date(aiHealth.at).toLocaleString("en-GB")}. llms.txt, llms-full.txt and the job and Pay Index feeds are what ChatGPT, Perplexity and others read.</p>
          </AlertDescription>
        </Alert>
      )}
      {hits && <VisitCounter hits={hits} />}
      {feeds && <FeedUsage feeds={feeds} />}
      <FunnelPanel rows={funnel} days={days} />
      {landings && <LandingPanel rows={landings} days={days} />}
      <SubscriberPanel subs={subs} lifecycle={lifecycle.map((l) => ({ kind: l.kind, status: l.status, n: l._count }))} />
      <h2 className="flex items-center gap-2 text-base font-semibold">Visitor behaviour <Badge variant="outline">Microsoft Clarity · last 3 days</Badge></h2>
      {missingToken ? (
        <Alert>
          <TriangleAlert />
          <AlertTitle>Analytics isn&apos;t connected yet.</AlertTitle>
          <AlertDescription>
            <p>
              This page pulls visitor data from Microsoft Clarity, but no connection is configured
              (or the last request failed). Set{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">CLARITY_API_TOKEN</code> in the
              site&apos;s environment variables to start seeing traffic here.
            </p>
          </AlertDescription>
        </Alert>
      ) : (
        <AnalyticsBody overview={overview} byCountry={byCountry} byPage={byPage} />
      )}
    </>
  );
}

function AnalyticsBody({
  overview,
  byCountry,
  byPage,
}: {
  overview: ClarityMetric[] | null;
  byCountry: ClarityMetric[] | null;
  byPage: ClarityMetric[] | null;
}) {
  const traffic = metricRow(overview, "Traffic");
  const engagement = metricRow(overview, "EngagementTime");
  const scroll = metricRow(overview, "ScrollDepth");

  const sessions = num(traffic.totalSessionCount);
  const visitors = num(traffic.distinctUserCount);
  const activeTime = num(engagement.activeTime);
  const scrollDepth = num(scroll.averageScrollDepth);

  const hasTraffic = sessions > 0 || visitors > 0;

  const countryRows = toDimensionRows(findMetric(byCountry, "Country")?.information ?? []);
  const pageRows = toDimensionRows(findMetric(byPage, "PageTitle")?.information ?? []);

  const visitingFrom = [
    topDimensionLabel(overview, "Device"),
    topDimensionLabel(overview, "OS"),
    topDimensionLabel(overview, "Browser"),
  ].filter((v): v is string => !!v);

  const problems = FRUSTRATION_METRICS.map(({ metricName, describe }) => {
    const affected = sessionsWithMetric(metricRow(overview, metricName));
    if (affected <= 0) return null;
    return { metricName, text: describe(affected, sessions) };
  }).filter((p): p is { metricName: string; text: string } => p !== null);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Visitors" value={hasTraffic ? visitors.toLocaleString() : "—"} />
        <StatTile label="Sessions" value={hasTraffic ? sessions.toLocaleString() : "—"} />
        <StatTile
          label="Avg. time on site"
          value={hasTraffic ? formatDuration(activeTime) : "—"}
        />
        <StatTile
          label="Avg. scroll depth"
          value={hasTraffic ? formatPercent(scrollDepth) : "—"}
          bar={hasTraffic ? Math.min(100, Math.max(0, scrollDepth)) : undefined}
        />
      </div>

      {!hasTraffic && (
        <p className="text-sm text-muted-foreground">
          Not enough visits in the last 3 days to show traffic numbers yet.
        </p>
      )}

      {hasTraffic && (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <RankedSection
              title="Where people are coming from"
              rows={countryRows}
              emptyText="Not enough visits yet to show a country breakdown."
              itemLabel="sessions"
              header="Country"
              color="var(--chart-1)"
            />
            <RankedSection
              title="What people are looking at"
              rows={pageRows}
              emptyText="Not enough visits yet to show which pages people viewed."
              itemLabel="visits"
              header="Page"
              color="var(--chart-2)"
            />
          </div>

          {visitingFrom.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Visiting from</CardTitle>
                <CardDescription>Most common device, operating system and browser.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {visitingFrom.map((v) => (
                  <Badge key={v} variant="secondary">
                    {v}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          )}

          {problems.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Possible problems</CardTitle>
                <CardDescription>
                  Signals from Clarity that may point to a UX issue on the live site.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {problems.map((p) => (
                    <li
                      key={p.metricName}
                      className="flex items-start gap-3 py-3 text-sm first:pt-0 last:pb-0"
                    >
                      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      <span>{p.text}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </>
  );
}

function StatTile({ label, value, bar }: { label: string; value: string; bar?: number }) {
  return <KpiCard label={label} value={value} progress={bar} />;
}

function RankedSection({
  title,
  rows,
  emptyText,
  itemLabel,
  header,
  color,
}: {
  title: string;
  rows: DimensionRow[];
  emptyText: string;
  itemLabel: string;
  header: string;
  color: string;
}) {
  const top = rows.slice(0, 8);
  const rest = rows.length - top.length;

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {top.length === 0 ? (
          <div className="rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground">
            {emptyText}
          </div>
        ) : (
          <>
            <RankedBarChart rows={top} itemLabel={itemLabel} color={color} />
            <ResponsiveTable
              data={top}
              rowKey={(r) => r.label}
              columns={[
                {
                  key: "label",
                  header,
                  primary: true,
                  cell: (r) => <span className="break-words">{r.label}</span>,
                },
                {
                  key: "count",
                  header: itemLabel.charAt(0).toUpperCase() + itemLabel.slice(1),
                  align: "right",
                  className: "tabular-nums",
                  cell: (r) => r.count.toLocaleString(),
                },
              ]}
            />
          </>
        )}
        {rest > 0 && <p className="text-xs text-muted-foreground">+{rest} more not shown</p>}
      </CardContent>
    </Card>
  );
}

function FeedUsage({ feeds }: { feeds: FeedSummary }) {
  const lists: { title: string; rows: { label: string; count: number }[]; header: string }[] = [
    { title: "Feed", rows: feeds.byFeed, header: "Feed" },
    { title: "Client", rows: feeds.byClient, header: "Class" },
    { title: "Country", rows: feeds.byCountry, header: "Country" },
    { title: "Per day", rows: feeds.perDay, header: "Day" },
  ];
  return (
    <section className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold">Feed and API requests <Badge variant="outline">Own counter · {feeds.days} days</Badge></h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Requests to the public feeds and AI files in the last {feeds.days} days: jobs.json, jobs.xml, blog.xml, pay-index, llms.txt and the
          Markdown job pages. Only counts per day, feed, class of client and country; no address and no user agent is stored. Counted at the
          server, so a cached copy served elsewhere is not seen. Question this answers: does anyone besides AI crawlers use the feeds?
          {feeds.perDay.length > 0 && feeds.perDay.length < feeds.days ? ` Counting started ${feeds.perDay[feeds.perDay.length - 1].label}: ${feeds.perDay.length} day${feeds.perDay.length === 1 ? "" : "s"} so far.` : ""}
        </p>
      </div>
      <StatTile label={`Requests, ${feeds.days} days`} value={feeds.total.toLocaleString()} />
      {feeds.total === 0 ? (
        <p className="text-sm text-muted-foreground">No feed requests counted yet.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {lists.map((l) => (
            <Card key={l.title} className="min-w-0">
              <CardHeader>
                <CardTitle>{l.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveTable
                  data={l.rows}
                  rowKey={(r) => r.label}
                  columns={[
                    { key: "label", header: l.header, primary: true, cell: (r) => <span className="break-words">{r.label}</span> },
                    { key: "count", header: "Requests", align: "right", className: "tabular-nums", cell: (r) => r.count.toLocaleString() },
                  ]}
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}

function VisitCounter({ hits }: { hits: HitSummary }) {
  // Only a country the host reports is worth a list: when nearly every visit is "XX" the card says nothing.
  const unknownCountry = hits.byCountry.find((r) => r.label === "XX")?.count ?? 0;
  const countryKnown = hits.total > 0 && unknownCountry / hits.total < 0.9;
  const lists: { title: string; rows: { label: string; count: number }[]; header: string }[] = [
    { title: "Traffic type", rows: hits.bySource, header: "Type" },
    ...(countryKnown ? [{ title: "Country", rows: hits.byCountry, header: "Country" }] : []),
    { title: "Language", rows: hits.byLocale, header: "Language" },
    { title: "Top pages", rows: hits.topPages, header: "Page" },
    ...(hits.byCampaign.length ? [{ title: "Tagged links (first page of the visit)", rows: hits.byCampaign, header: "Source / campaign / content" }] : []),
  ];
  return (
    <section className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold">Visit counter <Badge variant="outline">Own counter · {hits.days} days</Badge></h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Page views from the last {hits.days} days, counted without cookies or any visitor identifier, for everyone whether or not they
          accepted analytics. Bots and custom events (such as the CV wizard steps, counted in CV Review) are excluded. &quot;Direct&quot; includes visits that arrive with no referrer, such as many from AI assistants, so it is higher than in Google Analytics. The country list only appears when the host provides it.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label="Page views today" value={hits.today.toLocaleString()} />
        <StatTile label={`Page views, ${hits.days} days`} value={hits.total.toLocaleString()} />
        <StatTile label={`AI line: views from an assistant, ${hits.days} d`} value={hits.ai.visits.toLocaleString()} />
        <StatTile label={`AI line: people opening .md / llms, ${hits.days} d`} value={hits.ai.browserFeed.toLocaleString()} />
      </div>
      <p className="text-xs text-muted-foreground">
        AI line: views whose landing referrer is ChatGPT, Perplexity, Gemini, Claude, Copilot and similar, and browser (not crawler) requests to the
        Markdown job pages and llms files. Assistants that send no referrer still land in &quot;direct&quot;. Shares from the site&apos;s buttons show as
        &quot;share:&lt;network&gt;&quot; in Traffic type.
      </p>
      {hits.total === 0 ? (
        <p className="text-sm text-muted-foreground">No visits counted yet.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {lists.map((l) => (
            <Card key={l.title} className="min-w-0">
              <CardHeader>
                <CardTitle>{l.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveTable
                  data={l.rows}
                  rowKey={(r) => r.label}
                  columns={[
                    { key: "label", header: l.header, primary: true, cell: (r) => <span className="break-words">{r.label}</span> },
                    { key: "count", header: "Views", align: "right", className: "tabular-nums", cell: (r) => r.count.toLocaleString() },
                  ]}
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}

function SubscriberPanel({
  subs,
  lifecycle,
}: {
  subs: { signupSource: string | null; createdAt: Date; unsubscribedAt: Date | null }[];
  lifecycle: { kind: string; status: string; n: number }[];
}) {
  const active = subs.filter((s) => !s.unsubscribedAt);
  const rows = summarizeSources(active).slice(0, 8);
  const sent = (kind: string) => lifecycle.filter((l) => l.kind === kind && l.status === "SENT").reduce((a, l) => a + l.n, 0);
  const failed = lifecycle.filter((l) => l.status === "FAILED").reduce((a, l) => a + l.n, 0);
  const d7 = rows.reduce((a, r) => a + r.d7, 0);
  const d28 = rows.reduce((a, r) => a + r.d28, 0);
  return (
    <section className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold">Subscribers <Badge variant="outline">Database · own windows</Badge></h2>
        <p className="mt-1 text-sm text-muted-foreground">From the database: sign-ups by where they happened, and the welcome and day-3 emails of the last 30 days.</p>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Active subscribers" value={active.length.toLocaleString()} />
        <StatTile label="New, last 7 days" value={d7.toLocaleString()} />
        <StatTile label="New, last 28 days" value={d28.toLocaleString()} />
        <StatTile label="Welcome / day-3 sent (30 d)" value={`${sent("WELCOME")} / ${sent("DAY3")}${failed ? ` · ${failed} failed` : ""}`} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Where active subscribers signed up</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveTable
            data={rows}
            rowKey={(r) => r.source}
            columns={[
              { key: "source", header: "Source", primary: true, cell: (r) => <span className="break-words">{r.source}</span> },
              { key: "d7", header: "7 d", align: "right", className: "tabular-nums", cell: (r) => r.d7 },
              { key: "d28", header: "28 d", align: "right", className: "tabular-nums", cell: (r) => r.d28 },
              { key: "total", header: "Total", align: "right", className: "tabular-nums", cell: (r) => r.total },
            ]}
          />
        </CardContent>
      </Card>
    </section>
  );
}

type FunnelRow = { slug: string; yes: number; notYet: number; notForMe: number; applications: number };

/** Answers to "Did you apply?" next to the applications submitted through SOJI, per role, last 30 days. */
async function applyFunnel(days: number): Promise<FunnelRow[]> {
  const since = new Date(Date.now() - days * 86_400_000);
  const day = since.toISOString().slice(0, 10);
  const [answers, apps] = await Promise.all([
    prisma.$queryRawUnsafe<{ jobSlug: string; answer: string; n: bigint | number }[]>(
      "SELECT `jobSlug`, `answer`, SUM(`count`) AS n FROM `ApplyFeedback` WHERE `day` >= ? GROUP BY `jobSlug`, `answer`",
      day,
    ),
    prisma.jobApplication.groupBy({ by: ["jobId"], where: { createdAt: { gte: since } }, _count: true }),
  ]);
  const jobs = await prisma.job.findMany({ where: { id: { in: apps.map((a) => a.jobId) } }, select: { id: true, slug: true } });
  const slugById = new Map(jobs.map((j) => [j.id, j.slug]));
  const rows = new Map<string, FunnelRow>();
  const row = (slug: string) => rows.get(slug) ?? rows.set(slug, { slug, yes: 0, notYet: 0, notForMe: 0, applications: 0 }).get(slug)!;
  for (const a of answers) {
    const r = row(a.jobSlug);
    const n = Number(a.n);
    if (a.answer === "yes") r.yes += n;
    else if (a.answer === "not_yet") r.notYet += n;
    else r.notForMe += n;
  }
  for (const a of apps) {
    const slug = slugById.get(a.jobId);
    if (slug) row(slug).applications += a._count;
  }
  return [...rows.values()].sort((a, b) => b.yes + b.applications - (a.yes + a.applications)).slice(0, 15);
}

function FunnelPanel({ rows, days }: { rows: FunnelRow[]; days: number }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold">Application funnel <Badge variant="outline">Database · {days} days</Badge></h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Answers to &quot;Did you apply?&quot; (anonymous) and applications submitted through SOJI, per role. Only a small share of people answer, so &quot;Applied&quot; is a floor, not the real number: compare it with &quot;Applications via SOJI&quot;, which is exact.
        </p>
      </div>
      <Card>
        <CardContent>
          {rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No answers yet.</p>
          ) : (
            <ResponsiveTable
              data={rows}
              rowKey={(r) => r.slug}
              columns={[
                { key: "slug", header: "Role", primary: true, cell: (r) => <span className="break-words">{r.slug}</span> },
                { key: "applications", header: "Applications via SOJI", align: "right", className: "tabular-nums", cell: (r) => r.applications },
                { key: "yes", header: "Applied", align: "right", className: "tabular-nums", cell: (r) => r.yes },
                { key: "notYet", header: "Not yet", align: "right", className: "tabular-nums", cell: (r) => r.notYet },
                { key: "notForMe", header: "Not for me", align: "right", className: "tabular-nums", cell: (r) => r.notForMe },
              ]}
            />
          )}
        </CardContent>
      </Card>
    </section>
  );
}

const EVENT_LABEL: Record<(typeof LANDING_EVENTS)[number], string> = {
  apply_ai: "AI apply form",
  referral_ai: "AI referral click",
  apply_tech: "Tech apply click",
  apply_world: "Worldwide apply click",
  pro_signup: "Pro sign-up",
  app_signup: "App sign-up",
};

/** SEO-01: which landing-page type leads to applications, referral clicks and sign-ups. */
function LandingPanel({ rows, days }: { rows: LandingRow[]; days: number }) {
  const cell = (r: LandingRow, n: number) => {
    const rate = ratePer100(n, r.visits);
    return n ? <span>{n}{rate !== null && <span className="ml-1 text-xs text-muted-foreground">({rate}/100)</span>}</span> : "—";
  };
  return (
    <section className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold">Conversions by landing page <Badge variant="outline">Own counter · {days} days</Badge></h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The type of the first page of each visit (session cookie sj_land, no person stored) against what the visit led to. Page views are all views of pages of that type in the same days, so &quot;/100&quot; is conversions per 100 page views, not per visitor. Visits without the cookie (blocked cookies, links opened later from an e-mail) are not counted.
        </p>
      </div>
      <Card>
        <CardContent>
          {rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No data yet.</p>
          ) : (
            <ResponsiveTable
              data={rows}
              rowKey={(r) => r.landingType}
              columns={[
                { key: "type", header: "Landing type", primary: true, cell: (r) => r.landingType },
                { key: "visits", header: "Page views", align: "right", className: "tabular-nums", cell: (r) => r.visits.toLocaleString() },
                ...LANDING_EVENTS.map((e) => ({ key: e, header: EVENT_LABEL[e], align: "right" as const, className: "tabular-nums", cell: (r: LandingRow) => cell(r, r.events[e] ?? 0) })),
                { key: "total", header: "All", align: "right", className: "tabular-nums font-semibold", cell: (r) => cell(r, r.total) },
              ]}
            />
          )}
        </CardContent>
      </Card>
    </section>
  );
}
