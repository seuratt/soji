import { appDb } from "@/lib/app/db";
import { appPath, type AppLocale } from "@/lib/app/copy";
import { HOME_COPY } from "@/lib/app/copy-home";
import { CALENDAR_COPY } from "@/lib/app/copy-calendar";
import { REPLY_STAGES, responseSummary } from "@/lib/app/applications";
import { loadProfile } from "@/lib/app/profile-load";
import { loadWorks } from "@/lib/app/work-load";
import { jobsForAccount } from "@/lib/app/jobs-feed";
import { isFreshJob } from "@/lib/app/job-row";
import { todayIn } from "@/lib/app/calendar";
import { totals as finTotals } from "@/lib/app/finance";
import { calendarItems } from "@/lib/app/reminders/service";
import { addDays as addDaysIso } from "@/lib/app/reminders/engine";
import { deliveryMonday } from "@/lib/app/weekly/core";
import { intlLocale } from "@/lib/app/money";
import { fmtDate, fmtMoney, fmtTime } from "@/lib/app/format";
import { dayPart, daysBetween, eventInProgress, isLiveEvent, localHour, nextLiveEvent, pickTasks, stateLine, type TodayTask } from "@/lib/app/today-tasks";
import type { TodayData } from "@/components/app/v2/screens/today/today-screen";
import type { getEntitlement } from "@/lib/app/entitlements";

const DAY = 86_400_000;
const ACTIVE = ["APPLIED", "TEST", "INTERVIEW", "OFFER", "WORKING"];

type Account = { id: string; name: string; timezone: string; financeCurrency: string; onboardingStep: number };
type Ent = ReturnType<typeof getEntitlement>;

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
const plural = (n: number, [one, many]: [string, string]) => fill(n === 1 ? one : many, { n });
const capital = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
/** Short weekday for tight places (APP-521 QA M2): pt "sáb", "ter"; es "sáb"; en "Sat". */
const shortDay = (d: Date, l: AppLocale, timeZone: string) => {
  if (l === "pt") return new Intl.DateTimeFormat("pt-PT", { timeZone, weekday: "long" }).format(d).replace(/-feira$/, "").slice(0, 3);
  return new Intl.DateTimeFormat(l === "en" ? "en-GB" : intlLocale(l), { timeZone, weekday: "short" }).format(d).replace(/\.$/, "");
};

/**
 * Hoje v2 data (APP-521, PLANO_REDESIGN_UX_UI.md §6 Hoje). Same sources as the v1 home (no schema change): applications
 * and their history, finance this month and the goal, works, profile completeness, reminders, AI preparations, the
 * weekly picks and the jobs feed. Every text is built here, in the account's locale and time zone.
 */
export async function loadTodayV2(account: Account, ent: Ent, l: AppLocale, now = new Date()): Promise<TodayData> {
  const c = HOME_COPY[l].v2;
  const tz = account.timezone;
  const today = todayIn(tz, now);
  const month = today.slice(0, 7);
  const monthStart = new Date(`${month}-01T00:00:00Z`);

  const [apps, profile, works, jobs, picks, fin, goal, preps] = await Promise.all([
    appDb().proApplication.findMany({ where: { accountId: account.id } }),
    loadProfile(account.id),
    loadWorks(account.id, now),
    jobsForAccount(account.id, l, 40, { early: ent.paid }),
    ent.can("weeklyMatch", "view")
      ? appDb().weeklyMatch.findFirst({
          where: { accountId: account.id, status: { in: ["DIGEST", "DELIVERED"] }, deliveredAt: { gte: new Date(now.getTime() - 7 * DAY) } },
          orderBy: { weekOf: "desc" },
          select: { id: true, jobs: true },
        })
      : null,
    appDb().finEntry.findMany({ where: { accountId: account.id, date: { gte: monthStart }, baseCurrency: account.financeCurrency } }),
    appDb().finGoal.findUnique({ where: { accountId_month: { accountId: account.id, month } } }),
    appDb().jobPrep.findMany({
      where: { accountId: account.id, status: "READY", finishedAt: { gte: new Date(now.getTime() - 14 * DAY) } },
      orderBy: { finishedAt: "desc" },
      select: { id: true, jobRef: true, jobTitle: true, company: true, finishedAt: true },
      take: 20,
    }),
  ]);

  // Replies, as in v1 (older imports can lack event history; their recorded status still counts).
  const historyIds = apps.filter((a) => !REPLY_STAGES.includes(a.status)).map((a) => a.id);
  const previousReplies = new Set<string>();
  for (let offset = 0; offset < historyIds.length; offset += 500) {
    const events = await appDb().proApplicationEvent.findMany({
      where: { applicationId: { in: historyIds.slice(offset, offset + 500) }, OR: [{ from: { in: REPLY_STAGES } }, { to: { in: REPLY_STAGES } }] },
      select: { applicationId: true },
      distinct: ["applicationId"],
    });
    for (const e of events) previousReplies.add(e.applicationId);
  }
  const replied = responseSummary(apps, previousReplies).replied;

  const appHref = (id: string) => `${appPath(l, "/applications")}?app=${encodeURIComponent(id)}`;
  const jobHref = (slug: string) => `${appPath(l, "/jobs")}?job=${encodeURIComponent(slug).replace(/%3A/gi, ":")}`;
  const time = (d: Date) => fmtTime(d, l, { timeZone: tz });
  const t = c.tasks;
  const tasks: TodayTask[] = [];

  // 1. Interview or test today.
  // Live stages only and not yet past (30 min of grace: an interview in progress shows "agora"). APP-521 QA I1/M1.
  for (const a of apps) {
    if (!isLiveEvent(a, now) || todayIn(tz, a.eventAt!) !== today) continue;
    tasks.push({
      id: `event-${a.id}`,
      kind: "event",
      at: a.eventAt!.toISOString(),
      title: fill(a.eventKind === "TEST" ? t.test : t.interview, { job: a.title }),
      meta: fill(eventInProgress(a.eventAt!, now) ? t.eventNow : t.eventMeta, { company: a.company ?? a.title, time: time(a.eventAt!) }),
      action: t.eventCta,
      href: appHref(a.id),
    });
  }

  // 2. Reminders due today or overdue (last 7 days), not done or skipped.
  if (ent.can("reminders", "view")) {
    const items = await calendarItems(account.id, tz, addDaysIso(today, -7), today, CALENDAR_COPY[l].one, appPath(l)).catch(() => []);
    for (const r of items) {
      if (r.kind !== "reminder" || r.status === "DONE" || r.status === "SKIPPED") continue;
      const overdue = r.date < today;
      tasks.push({
        id: `rem-${r.id}`,
        kind: "reminder",
        at: `${r.date}T${r.time ?? "00:00"}`,
        title: r.title,
        meta: fill(t.reminderMeta, { time: overdue ? t.reminderOverdue : (r.time ?? t.reminderAllDay) }),
        action: t.reminderCta,
        href: appPath(l, "/calendar"),
      });
    }
  }

  // 3. Follow-ups: applied with no reply yet, and either the follow-up reminder is due within 2 days (as v1) or, with no
  // reminder set, applied 7+ days ago (the same rule as the "Sem resposta há N dias" note in Candidaturas, APP-519).
  for (const a of apps) {
    if (a.status !== "APPLIED") continue;
    const since = a.appliedAt ? daysBetween(todayIn(tz, a.appliedAt), today) : null;
    const due = a.remindAt ? a.remindAt.getTime() <= now.getTime() + 2 * DAY : since != null && since >= 7;
    if (!due) continue;
    tasks.push({
      id: `follow-${a.id}`,
      kind: "followup",
      at: (a.appliedAt ?? a.remindAt ?? now).toISOString(),
      title: fill(t.followup, { job: a.title }),
      meta: since != null ? fill(t.followupMeta, { company: a.company ?? "—", n: since }) : (a.company ?? ""),
      action: t.followupCta,
      href: appHref(a.id),
    });
  }

  // 4. AI preparation ready and not applied yet (no application past SAVED for that job).
  const movedOn = new Set(apps.filter((a) => a.jobSlug && a.status !== "SAVED").map((a) => a.jobSlug));
  const seen = new Set<string>();
  for (const p of preps) {
    if (movedOn.has(p.jobRef) || seen.has(p.jobRef)) continue;
    seen.add(p.jobRef);
    tasks.push({
      id: `prep-${p.id}`,
      kind: "prep",
      at: (p.finishedAt ?? now).toISOString(),
      title: fill(t.prep, { job: p.jobTitle }),
      meta: fill(t.prepMeta, { company: p.company }),
      action: t.prepCta,
      href: jobHref(p.jobRef),
    });
  }

  // 5. Today's hours, when there is active work and the plan can log.
  const activeWorks = works.rows.filter((w) => w.status === "ACTIVE").length;
  if (activeWorks && ent.can("finance", "edit")) {
    tasks.push({ id: "hours", kind: "hours", at: "", title: t.hours, meta: plural(activeWorks, t.hoursMeta), action: t.hoursCta });
  }

  // 6. This week's picks for you arrived.
  if (picks && Array.isArray(picks.jobs) && picks.jobs.length > 0) {
    tasks.push({ id: "picks", kind: "picks", at: "", title: t.picks, meta: fill(t.picksMeta, { n: picks.jobs.length }), action: t.picksCta, href: appPath(l, "/jobs") });
  }

  // 7. Setup (onboarding not finished) or, after it, an incomplete profile.
  if (account.onboardingStep < 5) {
    tasks.push({ id: "setup", kind: "setup", at: "", title: t.setup, meta: fill(t.setupMeta, { n: Math.max(1, account.onboardingStep + 1) }), action: t.setupCta, href: appPath(l, "/onboarding") });
  } else if (profile.percent < 100) {
    tasks.push({ id: "profile", kind: "profile", at: "", title: fill(t.profile, { p: profile.percent }), meta: t.profileMeta, action: t.profileCta, href: appPath(l, "/profile") });
  }

  const { all } = pickTasks(tasks);

  // Greeting and state line.
  const first = account.name.split(" ")[0];
  const part = dayPart(localHour(now, tz));
  const greeting = first ? fill(c.greeting[part], { name: first }) : c.greeting.noName[part];
  let day = fmtDate(now, "full", l, { timeZone: tz, now });
  if (l === "pt") day = day.replace(/-feira/, "");
  const newJobs = (jobs ?? []).filter((j) => isFreshJob(j.createdAt, now)).length;
  const state = stateLine(capital(day), all.length, newJobs, c.state);

  // Numbers.
  const active = apps.filter((a) => ACTIVE.includes(a.status)).length;
  const saved = apps.filter((a) => a.status === "SAVED").length;
  const inProgress = apps.filter((a) => a.status === "TEST" || a.status === "INTERVIEW").length;
  // Same filter as the count (Teste/Entrevista) and not yet past. APP-521 QA I1.
  const next = nextLiveEvent(apps, now)?.eventAt ?? null;
  let nextLabel: string = c.stats.noneBooked;
  if (next) {
    const gap = daysBetween(today, todayIn(tz, next));
    const when = eventInProgress(next, now)
      ? c.stats.now
      : gap === 0
        ? fill(c.stats.today, { time: time(next) })
        : gap === 1
          ? fill(c.stats.tomorrow, { time: time(next) })
          : `${shortDay(next, l, tz)}, ${fmtDate(next, "list", l, { timeZone: tz, now })}, ${time(next)}`;
    nextLabel = fill(c.stats.next, { when });
  }

  const earned = finTotals(
    fin.map((e) => ({ kind: e.kind as "INCOME" | "EXPENSE", date: "", platform: null, amountCents: e.amountCents, currency: e.currency, amountBaseCents: e.amountBaseCents, hours: null, status: e.status as "PAID" | "PENDING" })),
  ).paid;
  const monthName = new Intl.DateTimeFormat(l === "en" ? "en-GB" : intlLocale(l), { timeZone: tz, month: "long" }).format(now);
  const pct = goal && goal.targetCents > 0 ? Math.round((earned / goal.targetCents) * 100) : null;
  const goalMoney = goal ? fmtMoney(goal.targetCents, goal.currency, l) : "";

  return {
    locale: l,
    greeting,
    state,
    stats: {
      label: c.stats.label,
      active: {
        label: c.stats.active,
        value: active,
        sub: replied > 0 ? plural(replied, c.stats.replied) : saved > 0 ? plural(saved, c.stats.saved) : undefined,
        href: appPath(l, "/applications"),
      },
      interviews: { label: c.stats.interviews, value: inProgress, sub: nextLabel, href: appPath(l, "/applications") },
      earnings: {
        label: fill(c.stats.earnings, { month: monthName }),
        cents: fin.length || goal ? earned : null,
        currency: account.financeCurrency,
        sub: pct != null ? fill(c.stats.goalOf, { p: pct, goal: goalMoney }) : fin.length ? c.stats.setGoal : c.stats.noEarnings,
        progress: pct ?? undefined,
        progressLabel: pct != null ? fill(c.stats.goalLabel, { p: pct, goal: goalMoney }) : undefined,
        // No goal yet and the plan can set one: the item goes straight to the goal dialog ("Definir meta", QA M3).
        href: pct == null && fin.length && ent.can("finance", "edit") ? `${appPath(l, "/finance")}?goal=1` : appPath(l, "/finance"),
      },
    },
    todo: {
      title: c.todo.title,
      meta: c.todo.meta,
      seeAll: c.todo.seeAll,
      seeLess: c.todo.seeLess,
      empty: fill(c.todo.empty, { date: fmtDate(new Date(`${deliveryMonday(now)}T12:00:00Z`), "full", l, { timeZone: "UTC", now }) }),
    },
    tasks: all,
  };
}
