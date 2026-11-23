import { KpiCard } from "@/components/admin/kpi-card";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DirtyForm, SettingSwitch } from "@/components/admin/cv-admin-bits";
import { prisma } from "@/lib/prisma";
import { getCvSettings, paymentPrerequisites, SETTINGS_AUDIT_ID } from "@/lib/cv/settings";
import { sendCvWaitlist, updateCvPaidSettings, updateCvSettings } from "@/app/admin/actions";
import { formatEur, parsePricing } from "@/lib/cv/pricing";
import { stripeConfigured, stripeTestMode } from "@/lib/cv/stripe";
import { LOW_TIER_COUNTRIES } from "@/lib/cv/constants";
import { cvMessages } from "@/lib/cv/i18n";
import {
  BAND_LABEL,
  ORIGIN_LABEL,
  PERIODS,
  applyFilters,
  clickedAny,
  flowState,
  loadHits,
  loadRows,
  metrics,
  originType,
  planOfInterest,
  scoreBand,
  wantsPlan,
  windowOf,
  type Filters,
  type Metrics,
  type OriginType,
  type Row,
  type ScoreBand,
} from "@/lib/cv/admin-stats";

export const dynamic = "force-dynamic";

type Search = Promise<Record<string, string | undefined>>;
const TABS = [
  ["funnel", "Funnel", "Visits, plans, revenue and scores"],
  ["people", "People", "Who submitted a CV: segments and every submission"],
  ["ops", "Operations & settings", "Paid queue, switches, waitlist"],
] as const;
/** Old tab names (bookmarks, redirects from actions) map to the three areas. */
const LEGACY_TAB: Record<string, (typeof TABS)[number][0]> = {
  overview: "funnel",
  plans: "funnel",
  segments: "people",
  submissions: "people",
  settings: "ops",
};
const nowMs = () => Date.now();
const EN = cvMessages("en");
const fieldName = (f: string) => (EN.cv.fields as Record<string, string>)[f] ?? f;
const goalName = (g: string | null) => (g ? ((EN.cv.wizard.goals as Record<string, string>)[g] ?? g).replace(/\s*\(.*\)$/, "") : "Skipped");
const countryName = (c: string) => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(c) ?? c;
  } catch {
    return c;
  }
};
const SMALL = 30;

/** "4 (31%)": the count first, the share second, so a small sample is never read as a trend. */
function Share({ n, of }: { n: number; of: number }) {
  return (
    <>
      <span className="font-semibold">{n}</span>
      <span className="text-muted-foreground"> {of ? `${Math.round((n / of) * 100)}%` : "–"}</span>
    </>
  );
}
function Delta({ now, prev }: { now: number; prev: number }) {
  if (!prev && !now) return null;
  // No data in the period before (a new product, or the first days of tracking): a "+N" equal to the total says nothing, so say so.
  if (!prev) return <span className="text-xs text-muted-foreground">no data in the previous period to compare</span>;
  const d = now - prev;
  return <span className={`text-xs ${d > 0 ? "text-emerald-500" : d < 0 ? "text-red-500" : "text-muted-foreground"}`}>{d > 0 ? `+${d}` : d} vs previous period</span>;
}
function SmallSample({ n }: { n: number }) {
  return n < SMALL ? <Badge variant="outline" className="ml-2 font-normal">n = {n} · small sample</Badge> : null;
}
function Bar({ value, max, className = "bg-primary" }: { value: number; max: number; className?: string }) {
  return (
    <div className="h-2.5 w-full rounded-full bg-muted" aria-hidden>
      <div className={`h-full rounded-full ${className}`} style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
    </div>
  );
}

export default async function AdminCvPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? (sp.tab as (typeof TABS)[number][0]) : (LEGACY_TAB[sp.tab ?? ""] ?? "funnel");
  const days = (PERIODS as readonly number[]).includes(Number(sp.days)) ? Number(sp.days) : 28;
  const { from, to, prevFrom } = windowOf(days);
  const [settings, rows, prevRows, hits, queue, todayCount] = await Promise.all([
    getCvSettings(),
    loadRows(from, to),
    loadRows(prevFrom, from),
    loadHits(from, to),
    prisma.cvReview.findMany({ where: { status: { in: ["QUEUED_PAID", "ANALYZING_PAID", "REVIEW_PENDING_PAID"] } }, orderBy: { paidAt: "asc" }, select: { id: true, status: true, paidAt: true, injectionSuspected: true, reportLocale: true, targetField: true, refundRequestedAt: true } }),
    prisma.cvReview.count({ where: { createdAt: { gte: new Date(nowMs() - 86_400_000) } } }),
  ]);
  const m = metrics(rows);
  const pm = metrics(prevRows);
  const paymentsOn = settings.paidEnabled && stripeConfigured();
  const prereqs = paymentPrerequisites();
  const qs = (extra: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const all: Record<string, string | number | undefined> = { tab, days, ...extra };
    for (const [k, v] of Object.entries(all)) if (v !== undefined && v !== "") p.set(k, String(v));
    return `/admin/cv?${p.toString()}`;
  };

  return (
    <>
      <PageHeader
        title="CV Review"
        description={`Free CV check and the paid packs. All numbers from the database; last ${days} days unless stated.`}
        actions={
          <div className="flex gap-1">
            {PERIODS.map((d) => (
              <Link key={d} href={qs({ days: d })} className={`rounded-md border px-2.5 py-1 text-sm ${d === days ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
                {d} days
              </Link>
            ))}
          </div>
        }
      />

      {/* Service state, always visible. */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border px-4 py-3 text-sm">
        <span className="flex items-center gap-2">
          <span className={`size-2 rounded-full ${settings.enabled ? "bg-emerald-500" : "bg-red-500"}`} aria-hidden />
          Service: <strong>{settings.enabled ? "On" : "Off"}</strong>
        </span>
        <span className="flex items-center gap-2">
          <span className={`size-2 rounded-full ${paymentsOn ? "bg-emerald-500" : "bg-muted-foreground"}`} aria-hidden />
          Payments: <strong>{paymentsOn ? (stripeTestMode() ? "On (Stripe test mode)" : "On (live)") : "Off"}</strong>
          {!paymentsOn && <span className="text-muted-foreground">— missing: {prereqs.filter((p) => !p.ok).map((p) => (p.key === "legal" ? "legal approval" : p.key)).join(", ") || "switch off"}</span>}
        </span>
        <span>
          Today: <strong>{todayCount}</strong> / {settings.dailyCap} free checks
        </span>
      </div>

      <nav aria-label="CV Review sections" className="flex flex-wrap gap-1 border-b">
        {TABS.map(([k, label, hint]) => (
          <Link key={k} title={hint} href={qs({ tab: k, page: undefined })} aria-current={k === tab ? "page" : undefined} className={`-mb-px border-b-2 px-3 py-2 text-sm ${k === tab ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {label}
          </Link>
        ))}
      </nav>

      {tab === "funnel" && (
        <>
          <Overview m={m} pm={pm} hits={hits} days={days} />
          <Plans rows={rows} m={m} paymentsOn={paymentsOn} />
        </>
      )}
      {tab === "people" && (
        <>
          <Segments rows={rows} />
          <Submissions rows={rows} sp={sp} qs={qs} />
        </>
      )}
      {tab === "ops" && (
        <>
          <Link href="/admin/cv/data" className="inline-block text-sm underline">What CV Review stores, and why</Link>
          <PaidQueue queue={queue} />
          <Settings settings={settings} prereqs={prereqs} msg={sp.msg} />
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------------------------------------------ overview */

function Overview({ m, pm, hits, days }: { m: Metrics; pm: Metrics; hits: Awaited<ReturnType<typeof loadHits>>; days: number }) {
  const funnel: [string, number, string][] = [
    ["Visits to the landing", hits.visits, "Page views of /cv-review (all languages), counted by the site"],
    ["Wizard opened", hits.wizardOpen, "Counted since 29 Oct 2026"],
    ["CV submitted", m.submitted, ""],
    ["Result seen", m.seen, ""],
    ["Saw the plans", m.sawPlans, "Plan cards on screen for 1 s"],
    ["Clicked a plan", m.clicked, "Any plan button or “tell me”"],
    ["Checkout started", m.checkout, "Stripe page opened"],
    ["Paid", m.paid, ""],
    ["Refund requested", m.refundRequested, ""],
  ];
  const top = Math.max(...funnel.map((f) => f[1]), 1);
  const mix: [string, number, string][] = [
    ["Free only", m.freeOnly, "bg-muted-foreground/50"],
    ["Interest €9 · CV Rebuild", m.interest1, "bg-primary"],
    ["Interest €15 · + Market Match", m.interest2, "bg-violet-500"],
    ["Clicked, plan not chosen", m.interestUnspecified, "bg-sky-500"],
    ["Paid €9", m.paid1, "bg-emerald-500"],
    ["Paid €15", m.paid2, "bg-emerald-700"],
  ];
  const kpis: [string, React.ReactNode, React.ReactNode, string][] = [
    ["Submissions", m.submitted, <Delta key="d1" now={m.submitted} prev={pm.submitted} />, "CVs sent through the form"],
    ["Results seen", <Share key="s" n={m.seen} of={m.submitted} />, <Delta key="d2" now={m.seen} prev={pm.seen} />, "Opened the result page"],
    [
      "Interest in a plan",
      <Share key="s2" n={m.clicked} of={m.seen} />,
      <span key="t" className="text-xs text-muted-foreground">
        €9: {m.interest1} · €15: {m.interest2} · unspecified: {m.interestUnspecified}
      </span>,
      "Clicked a plan or “tell me when it’s ready”, of results seen",
    ],
    ["Purchases", `${m.paid} · ${formatEur(m.revenueCents)}`, m.paid ? <Delta key="d4" now={m.paid} prev={pm.paid} /> : <span key="e" className="text-xs text-muted-foreground">No purchases yet.</span>, m.voucher ? `Paid, net of refunds. Not counted: ${m.voucher} paid with a course voucher (0 €).` : "Paid, net of refunds"],
  ];
  return (
    <>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(([label, value, sub, hint]) => (
          <KpiCard key={label} label={label} value={value} info={hint} footer={sub} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              Funnel <SmallSample n={m.submitted} />
            </CardTitle>
            <CardDescription>Each step with its count and the share of the step before it.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {funnel.map(([label, n, note], i) => (
              <div key={label} title={note || undefined}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span>
                    {label}
                    {note && <span className="ml-1 text-xs text-muted-foreground">· {note}</span>}
                  </span>
                  <span className="shrink-0">
                    <span className="font-semibold">{n}</span>
                    {i > 0 && <span className="text-muted-foreground"> {funnel[i - 1][1] ? `${Math.round((n / funnel[i - 1][1]) * 100)}% of previous` : "–"}</span>}
                  </span>
                </div>
                <Bar value={n} max={top} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              Plan mix <SmallSample n={m.seen} />
            </CardTitle>
            <CardDescription>Of the {m.seen} people who saw their result. Interest = a click; nothing is on sale while payments are off.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {mix.map(([label, n, color]) => (
              <div key={label}>
                <div className="flex justify-between text-sm">
                  <span>{label}</span>
                  <Share n={n} of={m.seen} />
                </div>
                <Bar value={n} max={Math.max(m.seen, 1)} className={color} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Phase 1 gate</CardTitle>
            <CardDescription>Criteria set before building the paid phases.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {[
              ["Uploads", m.submitted, 50, `${m.submitted} / 50`, m.submitted >= 50],
              ["Click on a plan", m.seen ? (m.clicked / m.seen) * 100 : 0, 5, `${m.seen ? Math.round((m.clicked / m.seen) * 100) : 0}% / 5%`, m.seen > 0 && m.clicked / m.seen >= 0.05],
            ].map(([label, v, goal, text, ok]) => (
              <div key={String(label)}>
                <div className="flex justify-between">
                  <span>{label}</span>
                  <span>
                    {text} {ok ? <span className="text-emerald-500">✓ met</span> : <span className="text-muted-foreground">✗ not yet</span>}
                  </span>
                </div>
                <Bar value={Number(v)} max={Number(goal)} className={ok ? "bg-emerald-500" : "bg-primary"} />
              </div>
            ))}
            <p className="text-xs text-muted-foreground">“25% verified” is retired: the result no longer needs a confirmed email (the email is only for the newsletter). Newsletter opt-in: {m.newsletter}, confirmed: {m.emailConfirmed}.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Scores</CardTitle>
            <CardDescription>
              n = {m.scores.length}
              {m.median !== null && ` · median ${m.median} · average ${m.avg} · ${m.high} at 85+`}. The offer copy changes at 85. The formula is never tuned for sales.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Histogram scores={m.scores} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Wizard answered</CardDescription>
            <CardTitle className="text-2xl">
              <Share n={m.answered} of={m.submitted} />
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">The rest skipped the questions ({hits.wizardSkip} skips counted).</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>SOJI roles per result</CardDescription>
            <CardTitle className="text-2xl">{m.avgMatches ?? "–"}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Average matches; {m.withMatch} of {m.answered} who answered got at least one.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Useful?</CardDescription>
            <CardTitle className="text-2xl">{m.helpfulYes + m.helpfulNo ? `${Math.round((m.helpfulYes / (m.helpfulYes + m.helpfulNo)) * 100)}%` : "–"}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            n = {m.helpfulYes + m.helpfulNo} ({m.helpfulYes} yes, {m.helpfulNo} no)
          </CardContent>
        </Card>
      </div>

      {hits.steps.some(Boolean) && (
        <Card>
          <CardHeader>
            <CardTitle>Wizard drop-off by step</CardTitle>
            <CardDescription>Completions of each screen ({days} days). 0 = welcome, 1 goal, 2 roles, 3 field, 4 countries, 5 languages, 6 time, 7 experience.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-8 gap-2 text-center text-xs">
            {hits.steps.slice(0, 8).map((n, i) => (
              <div key={i}>
                <div className="flex h-20 items-end">
                  <div className="w-full rounded-sm bg-primary/70" style={{ height: `${hits.wizardOpen ? Math.max(4, (n / hits.wizardOpen) * 100) : 4}%` }} />
                </div>
                <div className="mt-1 font-semibold">{n}</div>
                <div className="text-muted-foreground">step {i}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </>
  );
}

function PaidQueue({ queue }: { queue: { id: string; status: string; paidAt: Date | null; injectionSuspected: boolean; reportLocale: string; targetField: string; refundRequestedAt: Date | null }[] }) {
  return (
    <>
      {queue.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Paid queue ({queue.length})</CardTitle>
            <CardDescription>Oldest first. The runner picks up QUEUED_PAID; review REVIEW_PENDING_PAID here. Alert if anything waits more than 20 hours.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            {queue.map((q) => {
              const hours = q.paidAt ? Math.floor((nowMs() - q.paidAt.getTime()) / 3_600_000) : 0;
              return (
                <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-1.5">
                  <span>
                    {q.status}
                    {q.injectionSuspected ? " ⚠ injection" : ""}
                    {q.refundRequestedAt ? " · refund requested" : ""} · {fieldName(q.targetField)} · {q.reportLocale}
                  </span>
                  <span className={hours >= 20 ? "font-medium text-red-500" : ""}>
                    {hours} h waiting · <Link className="underline" href={`/admin/cv/${q.id}`}>Open</Link>
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
      {queue.length === 0 && <p className="text-sm text-muted-foreground">The paid queue is empty.</p>}
    </>
  );
}

function Histogram({ scores }: { scores: number[] }) {
  const bins = Array.from({ length: 10 }, (_, i) => scores.filter((s) => s >= i * 10 && s < (i === 9 ? 101 : i * 10 + 10)).length);
  const max = Math.max(...bins, 1);
  return (
    <div className="relative">
      <div className="grid grid-cols-10 gap-1 text-center text-xs">
        {bins.map((n, i) => (
          <div key={i}>
            <div className="text-[11px] font-semibold">{n || ""}</div>
            <div className="flex h-24 items-end">
              <div className={`w-full rounded-sm ${i >= 8 ? "bg-primary" : "bg-primary/50"}`} style={{ height: `${n ? Math.max(6, (n / max) * 100) : 2}%` }} />
            </div>
            <div className="mt-1 text-muted-foreground">
              {i * 10}–{i === 9 ? 100 : i * 10 + 9}
            </div>
          </div>
        ))}
      </div>
      {/* threshold at 85: halfway through the 80–89 bin */}
      <div className="pointer-events-none absolute bottom-5 top-4 border-l-2 border-dashed border-amber-500" style={{ left: "85%" }} aria-hidden />
      <p className="mt-2 text-xs text-muted-foreground">
        <span className="mr-1 inline-block h-3 border-l-2 border-dashed border-amber-500 align-middle" aria-hidden /> 85: the offer switches to the high-score copy.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------ plans */

function Plans({ rows, m, paymentsOn }: { rows: Row[]; m: Metrics; paymentsOn: boolean }) {
  const line = (label: string, plan: 1 | 2, tier?: "STANDARD" | "LOW") => {
    const rs = tier ? rows.filter((r) => r.priceTier === tier) : rows;
    const paid = rs.filter((r) => r.paidAt && (r.tier ?? 1) === plan);
    return {
      label,
      saw: rs.filter((r) => r.offerViewedAt).length,
      clicked: rs.filter((r) => wantsPlan(r, plan)).length,
      checkout: plan === 1 ? rs.filter((r) => r.checkout || (r.paidAt && (r.tier ?? 1) === 1)).length : rs.filter((r) => r.paidAt && r.tier === 2).length,
      paid: paid.length,
      revenue: paid.filter((r) => !r.refundedAt).reduce((n, r) => n + (r.amountCents ?? 0), 0),
      refunds: paid.filter((r) => r.refundedAt).length,
      sub: !!tier,
    };
  };
  const table = [
    line("CV Rebuild · €9", 1),
    line("standard price", 1, "STANDARD"),
    line("low price tier", 1, "LOW"),
    line("CV Rebuild + Market Match · €15", 2),
    line("standard price", 2, "STANDARD"),
    line("low price tier", 2, "LOW"),
  ];
  return (
    <>
      {!paymentsOn && <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">Payments are off: “Clicked” is interest (“tell me when it’s ready”). Checkout, paid and revenue stay at 0 until payments are switched on.</p>}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            Plans <SmallSample n={m.seen} />
          </CardTitle>
          <CardDescription>
            Free: {m.seen} saw their result. Plan and price tier are separate: the plan is what they want (Free / €9 / €15), the price tier is the regional price (Standard / Low).
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="py-2">Plan</th>
                <th>Saw plans</th>
                <th>Clicked</th>
                <th>Checkout</th>
                <th>Paid</th>
                <th>Revenue</th>
                <th>Refunds</th>
              </tr>
            </thead>
            <tbody>
              {table.map((t, i) => (
                <tr key={i} className={`border-t ${t.sub ? "text-muted-foreground" : "font-medium"}`}>
                  <td className={`py-2 ${t.sub ? "pl-5" : ""}`}>{t.sub ? `└ ${t.label}` : t.label}</td>
                  <td>{t.saw}</td>
                  <td>
                    <Share n={t.clicked} of={t.saw} />
                  </td>
                  <td>{t.checkout}</td>
                  <td>{t.paid}</td>
                  <td>{formatEur(t.revenue)}</td>
                  <td>{t.refunds}</td>
                </tr>
              ))}
              <tr className="border-t text-muted-foreground">
                <td className="py-2">Upgrade 1 → 2</td>
                <td colSpan={6}>Not on sale yet (phase B).</td>
              </tr>
            </tbody>
          </table>
        </CardContent>
      </Card>
    </>
  );
}

/* ------------------------------------------------------------------------------------------------ segments */

function Segments({ rows }: { rows: Row[] }) {
  const dims: [string, (r: Row) => string][] = [
    ["Origin", (r) => ORIGIN_LABEL[originType(r.src)]],
    ["Score band", (r) => (scoreBand(r.score) ? BAND_LABEL[scoreBand(r.score) as ScoreBand] : "–")],
    ["Price tier", (r) => (r.priceTier === "LOW" ? "Low" : "Standard")],
    ["Country", (r) => countryName(r.country)],
    ["Field", (r) => fieldName(r.targetField)],
    ["Wizard goal", (r) => goalName(r.goal)],
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {dims.map(([title, key]) => {
        const groups = new Map<string, Row[]>();
        for (const r of rows) groups.set(key(r), [...(groups.get(key(r)) ?? []), r]);
        const list = [...groups.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 10);
        return (
          <Card key={title}>
            <CardHeader>
              <CardTitle>{title}</CardTitle>
              <CardDescription>Submissions, results seen and clicks on a plan (share of results seen).</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {list.length === 0 ? (
                <p className="text-sm text-muted-foreground">No submissions in this period.</p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr>
                      <th className="py-1">{title}</th>
                      <th>Sent</th>
                      <th>Seen</th>
                      <th>Clicked a plan</th>
                      <th>Paid</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map(([k, rs]) => {
                      const seen = rs.filter((r) => r.freeViewedAt).length;
                      return (
                        <tr key={k} className="border-t">
                          <td className="py-1.5">{k}</td>
                          <td>{rs.length}</td>
                          <td>{seen}</td>
                          <td>
                            <Share n={rs.filter(clickedAny).length} of={seen} />
                          </td>
                          <td>{rs.filter((r) => r.paidAt).length}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------ submissions */

const PAGE = 50;
function ago(d: Date) {
  const min = Math.round((nowMs() - d.getTime()) / 60_000);
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}
const BAND_STYLE: Record<ScoreBand, string> = { high: "text-emerald-500", mid: "text-amber-500", low: "text-red-500" };

function Submissions({ rows, sp, qs }: { rows: Row[]; sp: Record<string, string | undefined>; qs: (x: Record<string, string | number | undefined>) => string }) {
  const f: Filters = { plan: sp.plan, band: sp.band, country: sp.country, origin: sp.origin, field: sp.field, q: sp.q };
  const filtered = applyFilters(rows, f);
  const page = Math.max(1, Number(sp.page) || 1);
  const shown = filtered.slice((page - 1) * PAGE, page * PAGE);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const countries = [...new Set(rows.map((r) => r.country))].sort();
  const fields = [...new Set(rows.map((r) => r.targetField))].sort();
  const showStatus = new Set(rows.map((r) => flowState(r))).size > 1;
  const sel = "rounded-md border bg-background px-2 py-1.5 text-sm";
  const exportHref = `/api/admin/cv/export?${new URLSearchParams(Object.entries({ days: sp.days ?? "", ...f }).filter(([, v]) => v) as [string, string][]).toString()}`;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Submissions</CardTitle>
        <CardDescription>
          Showing {shown.length} of {filtered.length}
          {filtered.length !== rows.length && ` (filtered from ${rows.length})`}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form method="get" action="/admin/cv" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="tab" value="people" />
          <input type="hidden" name="days" value={sp.days ?? "28"} />
          <input name="q" defaultValue={f.q} placeholder="Search id, source…" className={`${sel} w-44`} aria-label="Search" />
          <select name="plan" defaultValue={f.plan ?? ""} className={sel} aria-label="Plan">
            <option value="">Any plan</option>
            <option value="free">Free only</option>
            <option value="1">€9 interest</option>
            <option value="2">€15 interest</option>
            <option value="paid">Paid</option>
          </select>
          <select name="band" defaultValue={f.band ?? ""} className={sel} aria-label="Score">
            <option value="">Any score</option>
            {(Object.keys(BAND_LABEL) as ScoreBand[]).map((b) => (
              <option key={b} value={b}>
                {BAND_LABEL[b]}
              </option>
            ))}
          </select>
          <select name="country" defaultValue={f.country ?? ""} className={sel} aria-label="Country">
            <option value="">Any country</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {countryName(c)}
              </option>
            ))}
          </select>
          <select name="origin" defaultValue={f.origin ?? ""} className={sel} aria-label="Origin">
            <option value="">Any origin</option>
            {(Object.keys(ORIGIN_LABEL) as OriginType[]).map((o) => (
              <option key={o} value={o}>
                {ORIGIN_LABEL[o]}
              </option>
            ))}
          </select>
          <select name="field" defaultValue={f.field ?? ""} className={sel} aria-label="Field">
            <option value="">Any field</option>
            {fields.map((x) => (
              <option key={x} value={x}>
                {fieldName(x)}
              </option>
            ))}
          </select>
          <button type="submit" className="h-9 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground">
            Filter
          </button>
          <Link href={qs({ tab: "people" })} className="px-2 text-sm underline">
            Clear
          </Link>
          <a href={exportHref} className="ml-auto rounded-md border px-3 py-1.5 text-sm hover:bg-muted">
            Export CSV
          </a>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="py-2">When</th>
                {showStatus && <th scope="col">State</th>}
                <th scope="col">Score</th>
                <th scope="col">Plan of interest</th>
                <th scope="col">Field</th>
                <th scope="col">Country</th>
                <th scope="col">Price tier</th>
                <th scope="col">Wizard goal</th>
                <th scope="col">Origin</th>
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const band = scoreBand(r.score);
                return (
                  <tr key={r.id} className="border-t">
                    <td className="py-2" title={r.createdAt.toISOString().replace("T", " ").slice(0, 16)}>
                      {ago(r.createdAt)}
                    </td>
                    {showStatus && (
                      <td>
                        <Badge variant="outline" className="font-normal">
                          {flowState(r)}
                        </Badge>
                        {r.injectionSuspected ? " ⚠" : ""}
                      </td>
                    )}
                    <td className={band ? BAND_STYLE[band] : ""}>
                      {r.score ?? "–"}
                      {band && <span className="ml-1 text-xs text-muted-foreground">{BAND_LABEL[band]}</span>}
                    </td>
                    <td>{planOfInterest(r)}</td>
                    <td>{fieldName(r.targetField)}</td>
                    <td>{countryName(r.country)}</td>
                    <td title="Regional price: Low = lower price in some countries">{r.priceTier === "LOW" ? "Low" : "Standard"}</td>
                    <td>{goalName(r.goal)}</td>
                    <td>
                      {originType(r.src) === "job" && r.src ? (
                        <a className="underline" href={`/jobs/${r.src.replace(/^jobs?:/, "")}`} target="_blank" rel="noreferrer">
                          Job: {r.src.replace(/^jobs?:/, "")}
                        </a>
                      ) : (
                        ORIGIN_LABEL[originType(r.src)]
                      )}
                    </td>
                    <td>
                      <Link className="underline" href={`/admin/cv/${r.id}`}>
                        Open
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-6 text-center text-muted-foreground">
                    No submissions match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {pages > 1 && (
          <div className="flex items-center gap-3 text-sm">
            {page > 1 && <Link href={qs({ ...f, tab: "people", page: page - 1 })} className="underline">← Previous</Link>}
            <span>
              Page {page} of {pages}
            </span>
            {page < pages && <Link href={qs({ ...f, tab: "people", page: page + 1 })} className="underline">Next →</Link>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------------------------------------ settings */

async function Settings({ settings, prereqs, msg }: { settings: Awaited<ReturnType<typeof getCvSettings>>; prereqs: { key: string; ok: boolean }[]; msg?: string }) {
  const pricing = parsePricing(settings.pricingRaw);
  const ready = prereqs.every((p) => p.ok);
  const audit = await prisma.cvEvent.findMany({ where: { cvId: SETTINGS_AUDIT_ID }, orderBy: { createdAt: "desc" }, take: 20 });
  const waitRows = await prisma.cvReview.findMany({ where: { offerClickedAt: { not: null }, paidAt: null, NOT: { email: { startsWith: "deleted+" } } }, select: { email: true } });
  const waitlist = new Set(waitRows.map((r) => r.email.toLowerCase())).size;
  const waitSent = await prisma.cvEvent.count({ where: { to: "WAITLIST_SENT" } });
  const liveReal = settings.paidEnabled && stripeConfigured() && !stripeTestMode();
  const input = "w-24 rounded-md border bg-background px-2 py-1.5 text-sm";
  const PRE_LABEL: Record<string, string> = {
    STRIPE_SECRET_KEY: "STRIPE_SECRET_KEY set on the server",
    STRIPE_WEBHOOK_SECRET: "STRIPE_WEBHOOK_SECRET set (webhook created in Stripe)",
    CV_AGENT_API_KEY: "CV_AGENT_API_KEY set (24+ characters) for the Claude routine",
    CV_NOTIFY_EMAIL: "CV_NOTIFY_EMAIL set (new paid requests and alerts)",
    legal: "Privacy, refund and terms texts approved (AI processing included) — needed for the live key; with a test key only you can buy",
  };
  return (
    <>
      {msg === "saved" && <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm">Saved. The change is in the log below.</p>}
      {msg?.startsWith("waitlist_sent_") && <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm">Waiting list emailed: {msg.replace("waitlist_sent_", "")} sent.</p>}
      {msg === "waitlist_blocked" && <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">Not sent: payments must be on with the live Stripe key.</p>}
      {msg === "payments_blocked" && <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">Payments stayed off: some prerequisites are missing.</p>}

      <Card>
        <CardHeader>
          <CardTitle>Free check</CardTitle>
          <CardDescription>Changes the live site. Switching it off shows “service paused” and hides the popup, CTAs and sitemap entry.</CardDescription>
        </CardHeader>
        <CardContent>
          <DirtyForm action={updateCvSettings} saveLabel="Save changes">
            <SettingSwitch name="enabled" label="CV Review enabled" defaultChecked={settings.enabled} confirmOff="The site will show “service paused” and hide the popup, CTAs and sitemap entry. Switch off?" />
            <SettingSwitch name="rebuild" label="Show the CV Rebuild preview on the landing" defaultChecked={settings.rebuildPreview} />
            <label className="block text-sm">
              <span className="block font-medium">Daily limit of free checks</span>
              <span className="block text-xs text-muted-foreground">Submissions per 24 h; above it the form shows “service paused”.</span>
              <input type="number" name="cap" min={1} max={5000} defaultValue={settings.dailyCap} className={`${input} mt-1`} />
            </label>
          </DirtyForm>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Payments <Badge variant={settings.paidEnabled && stripeConfigured() ? "default" : "outline"}>{settings.paidEnabled && stripeConfigured() ? (stripeTestMode() ? "On (test mode)" : "On (live)") : "Off"}</Badge>
          </CardTitle>
          <CardDescription>Prices are decided here, never by the browser. Fixed prices per plan (D-18, D-21): no launch price and no struck-through price.</CardDescription>
        </CardHeader>
        <CardContent>
          <DirtyForm action={updateCvPaidSettings} saveLabel="Save payment settings">
            <div>
              <p className="text-sm font-medium">Before switching payments on</p>
              <ul className="mt-2 space-y-1 text-sm">
                {prereqs.map((p) => (
                  <li key={p.key} className="flex items-center gap-2">
                    <span className={p.ok ? "text-emerald-500" : "text-red-500"} aria-hidden>
                      {p.ok ? "✓" : "✗"}
                    </span>
                    {PRE_LABEL[p.key]} <span className="text-xs text-muted-foreground">· {p.ok ? "done" : "missing"}</span>
                  </li>
                ))}
              </ul>
            </div>
            <SettingSwitch name="legal" label="I approved the privacy, refund and terms texts" hint="Until ticked, only you (signed in) can buy; visitors do not see the buy buttons." defaultChecked={settings.legalApproved} />
            <SettingSwitch name="flowAdmin" label="Guided flow (upload first, step-by-step): only me" hint="On: while signed in as admin, /cv-review opens on the upload and continues as a wizard. Visitors keep the current flow." defaultChecked={settings.flowV2Admin} />
            <SettingSwitch name="flowPublic" label="Guided flow for everyone" hint="Turn on only after you have tested the flow with real CVs." defaultChecked={settings.flowV2Public} />
            <SettingSwitch name="campaign" label="Campaign SOJICV (60% off with the code)" hint="On: the offers show the struck base price and the code, and checkout accepts SOJICV. Off: nothing about it is shown and the code is refused." defaultChecked={settings.campaignActive} />
            <SettingSwitch name="scout" label="Role scout for Market Match" hint="On: when our sources give fewer than 3 roles, the request waits for the scout routine (soji-scout/) and is searched again, up to 7 days after payment. Off: it goes out with the roles there are. Turn on only when the scout routine is running." defaultChecked={settings.scoutEnabled} />
            <SettingSwitch name="market" label="Market Match (€15) on sale" hint="Off: only you (signed in) can buy the CV Rebuild + Market Match. Turn on only after a week of tests." defaultChecked={settings.marketEnabled} />
            <SettingSwitch
              name="paid"
              label="Accept payments"
              hint={ready ? "All prerequisites are met." : "Locked until every item above is done (the legal approval counts once saved)."}
              defaultChecked={settings.paidEnabled}
              disabled={!ready && !settings.paidEnabled}
              confirmOn="People will be able to pay for CV Rebuild. Switch payments on?"
            />

            <div className="overflow-x-auto">
              <p className="text-sm font-medium">Prices (€)</p>
              <table className="mt-2 text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th className="py-1 pr-4 text-left">Plan</th>
                    <th className="pr-4 text-left">Standard</th>
                    <th className="text-left">Low price tier</th>
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["tier1", "CV Rebuild", ""],
                      ["tier2", "CV Rebuild + Market Match", "Not on sale (phase B)"],
                      ["upgrade", "Upgrade 1 → 2", "Not on sale (phase B)"],
                    ] as const
                  ).map(([k, label, note]) => (
                    <tr key={k} className="border-t">
                      <td className="py-2 pr-4">
                        {label}
                        {note && <span className="block text-xs text-muted-foreground">{note}</span>}
                      </td>
                      <td className="pr-4">
                        <input name={`${k}_standard`} defaultValue={pricing[k].standard / 100} className={input} aria-label={`${label} standard price`} />
                      </td>
                      <td>
                        <input name={`${k}_low`} defaultValue={pricing[k].low / 100} className={input} aria-label={`${label} low tier price`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-muted-foreground">Low price tier countries: {LOW_TIER_COUNTRIES.map(countryName).join(", ")}. Everyone else pays the standard price.</p>
            </div>

            <label className="block text-sm">
              <span className="block font-medium">Daily capacity of paid deliveries</span>
              <span className="block text-xs text-muted-foreground">0 = no limit and no scarcity text on the site.</span>
              <input type="number" name="rebuildCap" min={0} max={500} defaultValue={settings.rebuildDailyCap} className={`${input} mt-1`} />
            </label>
          </DirtyForm>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Waiting list</CardTitle>
          <CardDescription>
            {waitlist} {waitlist === 1 ? "person" : "people"} clicked “tell me when it’s ready” and did not pay ({waitSent} already emailed). One email each, once, when payments are live with the real Stripe key.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {liveReal ? (
            <form action={sendCvWaitlist}>
              <button type="submit" className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90">
                Email the waiting list now
              </button>
            </form>
          ) : (
            <p className="text-sm text-muted-foreground">Available once payments are on with the live key (not in test mode).</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Change log</CardTitle>
          <CardDescription>Last 20 changes to these settings: what, from → to, and who.</CardDescription>
        </CardHeader>
        <CardContent className="text-sm">
          {audit.length === 0 ? (
            <p className="text-muted-foreground">No changes logged yet.</p>
          ) : (
            audit.map((a) => (
              <div key={a.id} className="flex flex-wrap justify-between gap-2 border-b py-1.5">
                <span className="break-all">{a.note}</span>
                <span className="text-muted-foreground">{a.createdAt.toISOString().replace("T", " ").slice(0, 16)}</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </>
  );
}
