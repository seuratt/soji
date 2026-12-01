import { appDb } from "@/lib/app/db";
import Link from "next/link";
import {
  Calculator,
  CalendarClock,
  BriefcaseBusiness,
  KanbanSquare,
  ListTodo,
  MessagesSquare,
  ScanSearch,
  Sparkles,
  Wallet,
} from "lucide-react";
import { currentAccess } from "@/lib/app/entitlements-server";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { HOME_COPY } from "@/lib/app/copy-home";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { jobsForAccount } from "@/lib/app/jobs-feed";
import { funnelCounts, REPLY_STAGES, responseSummary } from "@/lib/app/applications";
import { loadProfile } from "@/lib/app/profile-load";
import { todayIn } from "@/lib/app/calendar";
import { intlLocale, formatMoney } from "@/lib/app/money";
import { totals as finTotals, goalPace } from "@/lib/app/finance";
import { FINANCE_COPY } from "@/lib/app/copy-finance";
import { GoalRing } from "@/components/app/goal-ring";
import { CardShell } from "@/components/app/card-shell";
import { WORK_COPY } from "@/lib/app/copy-work";
import { loadWorks } from "@/lib/app/work-load";
import { KpiTile } from "@/components/app/kpi-tile";
import { PipelineBar } from "@/components/app/pipeline-bar";
import { MiniCalendar, type CalEvent } from "@/components/app/mini-calendar";
import { CALENDAR_COPY } from "@/lib/app/copy-calendar";
import { calendarItems } from "@/lib/app/reminders/service";
import { addDays as addDaysIso } from "@/lib/app/reminders/engine";
import { TodayList, type TodayItem } from "@/components/app/today-list";
import { deliveryMonday } from "@/lib/app/weekly/core";
import { Pill, LockedPreview } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { TodayScreen } from "@/components/app/v2/screens/today/today-screen";
import { loadTodayV2 } from "@/lib/app/today-v2";
import { gameView } from "@/lib/app/gamification/service";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { readyOverride, screenReady, V2_SCREENS } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.today };
}
const DAY = 86_400_000;

/** Home (APP-100, DS9/DS11). Free plan: what is free (CV check, calculator) + a locked preview of the dashboard. */
export default async function AppHome({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchInput>;
}) {
  const l = appLocale((await params).locale);
  const c = HOME_COPY[l];
  const ac = APPLICATIONS_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  // Hoje v2 (APP-521/522/523) for every plan once Hoje is ready (V2_SCREENS.today, APP-523; development: `?v2ready=`).
  // The free plan gets the set-up banner, its own tasks and recent real jobs with the value hidden (R4.4).
  if (
    (await currentUiVersion()) === "v2" &&
    screenReady("today", readyOverride(toSearchParams(await searchParams)) ?? V2_SCREENS)
  ) {
    // APP-554: missions + weekly ring only while the game switch is on and the person did not hide it.
    // Same cached result as the shell's top bar (computed once per request, no writes).
    const game = await gameView(account.id, account.email, account.timezone, appPath(l)).catch(() => null);
    const data = await loadTodayV2(account, ent, l, undefined, { game });
    return <TodayScreen data={game ? { ...data, gameLinks: { progress: appPath(l, "/progress"), applications: appPath(l, "/applications"), base: appPath(l) } } : data} jobsCopy={JOBS_COPY[l]} />;
  }
  const now = new Date();
  const first = account.name.split(" ")[0];
  const dateFmt = new Intl.DateTimeFormat(intlLocale(l), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const short = new Intl.DateTimeFormat(intlLocale(l), {
    day: "numeric",
    month: "short",
  });
  const title = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {first ? c.hello.replace("{name}", first) : c.helloNoName}
        </h1>
        <p className="text-muted-foreground first-letter:uppercase">
          {c.sub.replace("{date}", dateFmt.format(now))}
        </p>
      </div>
      {/* Audit 2026-11-25 C4: one primary action. Adding an application by hand lives in Applications. */}
      {ent.paid && (
        <div className="flex gap-2">
          <Button
            asChild
            className="bg-brand-button text-white hover:bg-brand-button/90"
          >
            <Link href={appPath(l, "/jobs?view=foryou")}>
              <Sparkles /> {c.actions.matches}
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
  const onboardingCard =
    account.onboardingStep < 5 ? (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brand/30 bg-brand-soft px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{c.onboarding.title}</p>
          <p className="text-sm text-muted-foreground">{c.onboarding.body}</p>
        </div>
        <Button
          asChild
          size="sm"
          className="bg-brand-button text-white hover:bg-brand-button/90"
        >
          <Link href={appPath(l, "/onboarding")}>{c.onboarding.cta}</Link>
        </Button>
      </div>
    ) : null;

  if (!ent.paid && !ent.readOnly) {
    return (
      <div className="flex flex-col gap-5">
        {title}
        {onboardingCard}
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            {
              icon: <ScanSearch />,
              t: c.free.check,
              b: c.free.checkBody,
              href: appPath(l, "/cv-check"),
            },
            {
              icon: <Calculator />,
              t: c.free.calc,
              b: c.free.calcBody,
              href: appPath(l, "/calculator"),
            },
          ].map((x) => (
            <CardShell key={x.t} title={x.t} icon={x.icon}>
              <p className="text-sm text-muted-foreground">{x.b}</p>
              <Button asChild variant="outline" size="sm" className="mt-3">
                <Link href={x.href}>{c.free.open}</Link>
              </Button>
            </CardShell>
          ))}
        </div>
        <LockedPreview
          title={c.free.title}
          body={c.free.body}
          cta={c.free.cta}
          href={appPath(l, "/billing")}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            {[c.kpi.sojiNew, c.kpi.active, c.kpi.interviews].map((k, i) => (
              <KpiTile key={k} label={k} value={["–", "–", "–"][i]} />
            ))}
          </div>
        </LockedPreview>
      </div>
    );
  }

  const monthStart = new Date(
    `${todayIn(account.timezone, now).slice(0, 7)}-01T00:00:00Z`,
  );
  const [jobs, apps, profile, mm, fin, goal] =
    await Promise.all([
      jobsForAccount(account.id, l, 40, { early: ent.paid }),
      appDb().proApplication.findMany({ where: { accountId: account.id } }),
      loadProfile(account.id),
      // This week's picks for you, once sent (audit 2026-11-25 step 5; older weeks were Market Match deliveries).
      ent.can("weeklyMatch", "view")
        ? appDb().weeklyMatch.findFirst({
            where: { accountId: account.id, status: { in: ["DIGEST", "DELIVERED"] }, deliveredAt: { gte: new Date(now.getTime() - 7 * DAY) } },
            orderBy: { weekOf: "desc" },
            select: { id: true, jobs: true },
          })
        : null,
      appDb().finEntry.findMany({
        where: {
          accountId: account.id,
          date: { gte: monthStart },
          baseCurrency: account.financeCurrency,
        },
      }),
      appDb().finGoal.findUnique({
        where: {
          accountId_month: {
            accountId: account.id,
            month: todayIn(account.timezone, now).slice(0, 7),
          },
        },
      }),
    ]);
  // Older imports can lack event history. Their recorded status still counts.
  const historyIds = apps.filter((a) => !REPLY_STAGES.includes(a.status)).map((a) => a.id);
  const previousReplies = new Set<string>();
  for (let offset = 0; offset < historyIds.length; offset += 500) {
    const events = await appDb().proApplicationEvent.findMany({
      where: {
        applicationId: { in: historyIds.slice(offset, offset + 500) },
        OR: [{ from: { in: REPLY_STAGES } }, { to: { in: REPLY_STAGES } }],
      },
      select: { applicationId: true },
      distinct: ["applicationId"],
    });
    for (const event of events) previousReplies.add(event.applicationId);
  }
  const responses = responseSummary(apps, previousReplies);
  const earned = finTotals(
    fin.map((e) => ({
      kind: e.kind as "INCOME" | "EXPENSE",
      date: "",
      platform: null,
      amountCents: e.amountCents,
      currency: e.currency,
      amountBaseCents: e.amountBaseCents,
      hours: null,
      status: e.status as "PAID" | "PENDING",
    })),
  ).paid;
  const goalPct = goal ? Math.round((earned / goal.targetCents) * 100) : null;
  // Spec 2026-11-12 §5: active work with what it brought in this month.
  const wk = WORK_COPY[l];
  const works = await loadWorks(account.id, now);
  const activeWorks = works.rows.filter((w) => w.status === "ACTIVE");
  const active = apps.filter((a) =>
    ["APPLIED", "TEST", "INTERVIEW", "OFFER", "WORKING"].includes(a.status),
  ).length;
  const saved = apps.filter((a) => a.status === "SAVED").length;
  const inProgress = apps.filter(
    (a) => a.status === "TEST" || a.status === "INTERVIEW",
  ).length;

  const today = todayIn(account.timezone, now);
  const dayOf = (d: Date) => todayIn(account.timezone, d);
  const events: CalEvent[] = apps
    .filter((a) => a.eventAt)
    .map((a) => ({
      id: a.id,
      date: dayOf(a.eventAt!),
      title: `${a.eventKind === "TEST" ? c.cal.test : c.cal.interview} · ${a.company ?? a.title}`,
      sub: `${a.title} · ${new Intl.DateTimeFormat(intlLocale(l), { hour: "2-digit", minute: "2-digit", timeZone: account.timezone }).format(a.eventAt!)}`,
      kind: a.eventKind ?? "INTERVIEW",
      kindLabel: a.eventKind === "TEST" ? c.cal.test : c.cal.interview,
      tone: a.eventKind === "TEST" ? "warning" : "info",
    }));
  // SOJI Pro reminders in the home calendar (spec 2026-11-12): last month to two months ahead.
  const cc = CALENDAR_COPY[l];
  if (ent.can("reminders", "view")) {
    const rem = await calendarItems(account.id, account.timezone, addDaysIso(today, -31), addDaysIso(today, 62), cc.one, appPath(l)).catch(() => []);
    for (const r of rem) if (r.kind === "reminder" && r.status !== "SKIPPED") events.push({ id: r.id, date: r.date, title: r.title, sub: r.time ?? cc.allDay, kind: "REMINDER", kindLabel: cc.kinds.reminder, tone: r.status === "DONE" ? "success" : "brand" });
  }
  const when = (d: Date) => {
    const days = Math.round(
      (new Date(dayOf(d)).getTime() - new Date(today).getTime()) / DAY,
    );
    return days < 0
      ? c.reminders.overdue
      : days === 0
        ? c.reminders.today
        : days === 1
          ? c.reminders.tomorrow
          : c.reminders.inDays.replace("{n}", String(days));
  };
  // "Today" (council 2026-11-18): interviews and tests first, then the Market Match, follow-ups, hours and the profile.
  const t = c.today;
  const nextMonday = new Intl.DateTimeFormat(intlLocale(l), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${deliveryMonday(now)}T12:00:00Z`));
  const todayItems: TodayItem[] = [
    ...apps
      .filter((a) => a.eventAt && a.eventAt.getTime() >= now.getTime() - DAY && a.eventAt.getTime() <= now.getTime() + 7 * DAY)
      .sort((a, b) => a.eventAt!.getTime() - b.eventAt!.getTime())
      .map((a) => ({
        id: `e-${a.id}`,
        title: c.reminders.event.replace("{kind}", a.eventKind === "TEST" ? c.cal.test : c.cal.interview).replace("{job}", a.title),
        sub: a.company ?? undefined,
        when: when(a.eventAt!),
        href: appPath(l, "/applications"),
        cta: t.eventCta,
        tone: "brand" as const,
      })),
    ...(mm && Array.isArray(mm.jobs) && mm.jobs.length > 0
      ? [{ id: "mm", title: t.mmReady, sub: t.mmReadySub.replace("{n}", String(mm.jobs.length)), href: appPath(l, "/jobs?view=foryou"), cta: t.mmOpen, tone: "brand" as const }]
      : []),
    ...apps
      .filter((a) => a.status === "APPLIED" && a.remindAt && a.remindAt.getTime() <= now.getTime() + 2 * DAY)
      .map((a) => ({
        id: `r-${a.id}`,
        title: c.reminders.noReply.replace("{job}", a.company ? `${a.title} (${a.company})` : a.title),
        sub: c.reminders.noReplySub.replace("{date}", a.appliedAt ? short.format(a.appliedAt) : "—"),
        when: when(a.remindAt!),
        href: appPath(l, "/applications"),
        cta: t.followCta,
        tone: "warning" as const,
      })),
    ...(activeWorks.length && ent.can("finance", "edit")
      ? [{ id: "hours", title: t.hours, sub: t.hoursSub.replace("{n}", String(activeWorks.length)), href: appPath(l, "/platforms"), cta: t.hoursCta, tone: "neutral" as const }]
      : []),
    ...(profile.percent < 100
      ? [{ id: "profile", title: t.profile.replace("{p}", String(profile.percent)), sub: t.profileSub, href: appPath(l, "/profile"), cta: t.profileCta, tone: "neutral" as const }]
      : []),
  ].slice(0, 5);

  return (
    <div className="flex flex-col gap-5">
      {title}
      {onboardingCard}

      <CardShell title={t.title} subtitle={t.sub} icon={<ListTodo />} bodyClassName="p-0">
        {todayItems.length ? (
          <TodayList items={todayItems} />
        ) : (
          <p className="px-5 py-6 text-sm text-muted-foreground">{t.empty.replace("{date}", nextMonday)}</p>
        )}
      </CardShell>

      {/* "This week" (council 2026-11-18): only figures that mean something; no "0 new jobs" next to the jobs list. */}
      <section aria-label={t.week} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiTile label={c.kpi.active} icon={<KanbanSquare />} value={active} caption={c.kpi.activeCap.replace("{n}", String(saved))} />
        <KpiTile label={c.kpi.interviews} icon={<MessagesSquare />} value={inProgress} caption={c.kpi.interviewsCap} />
        {fin.length || goal ? (
          <KpiTile label={c.kpi.earnings} icon={<Wallet />}>
            <div className="flex items-center gap-3.5">
              {goalPct != null && <GoalRing percent={goalPct} label={`${goalPct}%`} />}
              <div>
                <div className="text-2xl leading-8 font-semibold tabular-nums">{formatMoney(earned, account.financeCurrency, l)}</div>
                {goal && <div className="text-xs text-muted-foreground">{c.kpi.goalOf.replace("{goal}", formatMoney(goal.targetCents, goal.currency, l))}</div>}
                {goal && (() => {
                  // Council 2026-11-18: the pace in calm words, as in Finance.
                  const fc = FINANCE_COPY[l].goal;
                  const p = goalPace(earned, goal.targetCents, today.slice(0, 7), today);
                  const mm = (x: number) => formatMoney(x, goal.currency, l);
                  return <div className="mt-1 text-xs">{p.state === "done" ? fc.done : p.state === "onTrack" ? fc.onTrack : fc.behind.replace("{left}", mm(p.leftCents)).replace("{perDay}", mm(p.perDayCents)).replace("{days}", String(p.daysLeft))}</div>;
                })()}
              </div>
            </div>
          </KpiTile>
        ) : (
          <KpiTile label={c.kpi.earnings} icon={<Wallet />} value="–" caption={c.kpi.earningsCap} />
        )}
        <KpiTile label={t.nextMM} icon={<Sparkles />}>
          <div className="text-lg leading-7 font-semibold first-letter:uppercase">{nextMonday}</div>
          <div className="text-xs text-muted-foreground">{t.nextMMSub}</div>
        </KpiTile>
      </section>

      {/* UI audit L-15: two independent columns (left: jobs → reminders, right: calendar → funnel) instead of rows with holes. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-4">
          <CardShell
            title={c.cards.forYou}
            subtitle={c.cards.forYouSub}
            bodyClassName="p-0"
            action={
              <Button asChild variant="outline" size="sm">
                <Link href={appPath(l, "/jobs?view=foryou")}>{c.cards.seeAll}</Link>
              </Button>
            }
          >
            {!jobs ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">
                <Link
                  href={appPath(l, "/profile")}
                  className="text-brand underline-offset-4 hover:underline"
                >
                  {c.completeProfile}
                </Link>
              </p>
            ) : jobs.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">
                {c.emptyJobs}
              </p>
            ) : (
              <ul className="divide-y">
                {jobs.slice(0, 3).map((j) => (
                  <li key={j.slug}>
                    <Link href={appPath(l, `/jobs?job=${encodeURIComponent(j.slug)}`)} className="flex items-center gap-3 px-5 py-3.5 hover:bg-muted/50">
                    <span
                      className={`grid size-10 shrink-0 place-items-center rounded-lg font-semibold tabular-nums ${j.score >= 85 ? "bg-brand-soft text-brand" : "bg-muted"}`}
                    >
                      {j.score}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{j.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {j.company}
                      </p>
                    </div>
                    <Pill
                      tone={
                        j.elig.status === "ok"
                          ? "success"
                          : j.elig.status === "check"
                            ? "warning"
                            : "danger"
                      }
                      className="hidden sm:inline-flex"
                    >
                      {JOBS_COPY[l].elig[j.elig.status]}
                    </Pill>
                  </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardShell>
        </div>
        <div className="grid gap-4">
          <CardShell
            title={wk.home.title}
            icon={<BriefcaseBusiness />}
            action={
              <Link href={appPath(l, "/work")} className="text-sm text-brand hover:underline">
                {wk.home.all}
              </Link>
            }
          >
            {activeWorks.length ? (
              <ul className="grid gap-2.5">
                {activeWorks.slice(0, 4).map((w) => (
                  <li key={w.id} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{w.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{w.company || "—"}</span>
                    </span>
                    <span className="text-right">
                      <span className="block text-sm font-semibold tabular-nums">{formatMoney(w.monthCents, works.base, l)}</span>
                      <span className="block text-[11px] text-muted-foreground">{wk.thisMonth}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{wk.home.none}</p>
            )}
          </CardShell>
          <CardShell title={c.cards.calendar} icon={<CalendarClock />}>
            <MiniCalendar
              events={events}
              today={today}
              locale={intlLocale(l)}
              filters={[
                { key: "all", label: c.cal.all },
                { key: "INTERVIEW", label: c.cal.interviews },
                { key: "TEST", label: c.cal.tests },
                ...(ent.can("reminders", "view") ? [{ key: "REMINDER", label: CALENDAR_COPY[l].kinds.reminder }] : []),
              ]}
              labels={{
                prev: c.cal.prev,
                next: c.cal.next,
                empty: c.cal.empty,
              }}
            />
          </CardShell>
          <CardShell title={c.cards.funnel} subtitle={c.cards.funnelSub}>
            <PipelineBar
              rows={funnelCounts(apps).map((r) => ({
                ...r,
                label: ac.status[r.key],
              }))}
            />
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              {(["sent", "replied", "unknown", "markedNoReply"] as const).map((key) => (
                <div key={key}>
                  <dt className="text-muted-foreground">{c.responses[key]}</dt>
                  <dd className="font-medium">{responses[key]}</dd>
                </div>
              ))}
            </dl>
            {responses.followUps.length > 0 && (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer">{c.responses.followUps} ({responses.followUps.length})</summary>
                <ul className="mt-2 grid gap-1">
                  {responses.followUps.map((a) => (
                    <li key={a.id}>{a.title}{a.company && ` · ${a.company}`} · {short.format(a.remindAt!)}</li>
                  ))}
                </ul>
              </details>
            )}
          </CardShell>
        </div>
      </div>
    </div>
  );
}
