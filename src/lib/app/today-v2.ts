import { appDb } from "@/lib/app/db";
import { appPath, type AppLocale } from "@/lib/app/copy";
import { HOME_COPY } from "@/lib/app/copy-home";
import { CALENDAR_COPY } from "@/lib/app/copy-calendar";
import { REPLY_STAGES, responseSummary } from "@/lib/app/applications";
import { loadProfile } from "@/lib/app/profile-load";
import { loadWorks } from "@/lib/app/work-load";
import { allJobsForAccount, jobsForAccount, type SojiJob } from "@/lib/app/jobs-feed";
import { forYouCandidates, pickForYou } from "@/lib/app/for-you-pick";
import { fitPercent } from "@/lib/app/fit-band";
import { matchLevel } from "@/lib/app/onda-a";
import { ONDA_A_COPY } from "@/lib/app/copy-onda-a";
import { ONDA_C_COPY } from "@/lib/app/copy-onda-c";
import { todayThree } from "@/lib/app/onda-c";
import { asSearching, asSituation, asStart, asWorkTypes, goalsOf, mainGoal, setupDone, situationTip, todayNudge, weekStart } from "@/lib/app/profile-wizard";
import { asRelocateWhen } from "@/lib/app/wizard-where";
import { stepsDone, storedProgress } from "@/lib/app/wizard-graph";
import { WIZARD_V2_COPY } from "@/lib/app/copy-wizard-v2";
import { jobWhere } from "@/lib/app/job-row";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { weekEvents, weekWindow, WEEK_SPAN } from "@/lib/app/today-week";
import { zonedToUtc } from "@/lib/app/reminders/engine";
import { academyVisible } from "@/lib/academy/gate";
import { boughtCourse } from "@/lib/academy/access";
import { getCourse } from "@/lib/academy/content";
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
import { applyReminderDue } from "@/lib/app/apply-flow";
import { APPLY_V2_COPY } from "@/lib/app/copy-apply-v2";
import { openJobRefs } from "@/lib/app/job-detail";
import type { getEntitlement } from "@/lib/app/entitlements";
import type { GameData } from "@/lib/app/gamification/service";
import { GAME_COPY } from "@/lib/app/copy-gamification";

const DAY = 86_400_000;
const ACTIVE = ["APPLIED", "TEST", "INTERVIEW", "OFFER", "WORKING"];

type Account = { id: string; name: string; timezone: string; financeCurrency: string; onboardingStep: number; wizardStep?: number | null; wizardAt?: string | null; paidAt?: Date | null; refundedAt?: Date | null };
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
export async function loadTodayV2(account: Account, ent: Ent, l: AppLocale, now = new Date(), opts: { game?: GameData | null; /** Onda A: the 3-step wizard (the set-up counts 3 steps). */ quick?: boolean; /** Onda C: "3 jobs today". */ ondaC?: boolean } = {}): Promise<TodayData> {
  const c = HOME_COPY[l].v2;
  const tz = account.timezone;
  const today = todayIn(tz, now);
  // APP-523 · free plan (not paid, not read-only): set-up banner until onboarding is done, no numbers, free tasks, and
  // recent real jobs with the value hidden (R4.4).
  const free = !ent.paid && !ent.readOnly;
  // APP-544/546: set-up = the adaptive wizard (or the older five-step onboarding, already finished by many accounts).
  const done = setupDone(account);
  const setupOpen = free && !done;
  const month = today.slice(0, 7);
  const monthStart = new Date(`${month}-01T00:00:00Z`);

  const [apps, profile, works, jobs, picks, fin, goal, preps, answers] = await Promise.all([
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
      select: { id: true, jobRef: true, jobTitle: true, company: true, finishedAt: true, kind: true },
      take: 20,
    }),
    // APP-544: goal and start from the wizard (Hoje line and the "candidata-te esta semana" task).
    appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { goal: true, goals: true, goalMain: true, startWhen: true, workTypes: true, relocateWhen: true, situation: true, searchingFor: true } }),
  ]);
  // Steps of the adaptive wizard this person sees (they depend on the answers) and how many are done (APP-546).
  const steps = stepsDone(storedProgress(account), { goals: goalsOf(answers), workTypes: asWorkTypes(answers?.workTypes) });
  // Onda A: the set-up is the 3-step wizard (CV → essentials → match); "Passo 1 de 18" scared people off before any value.
  const wizardDone = opts.quick ? 0 : steps.done;
  const WIZARD_TOTAL = opts.quick ? 3 : Math.max(1, steps.total);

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
      // APP-554: with the game visible, the row also logs "Fiz follow-up" (a quality action for the week).
      ...(opts.game ? { followup: { appId: a.id, ...GAME_COPY[l].followup } } : {}),
    });
  }

  // 3b. APP-552 · "Ainda não" to "Já te candidataste?" 2 days ago: once per role, gone when the role closes.
  // QA M15: closed roles are left out before the 5-row cap, with one light query per source.
  const due = apps.filter((a) => a.jobSlug && applyReminderDue(a, now));
  const openRefs = due.length ? await openJobRefs(due.map((a) => a.jobSlug!), { early: ent.paid }).catch(() => new Set<string>()) : new Set<string>();
  const later = due.filter((a) => openRefs.has(a.jobSlug!)).slice(0, 5);
  const laterRefs = new Set(later.map((a) => a.jobSlug));
  if (later.length) {
    const ac = APPLY_V2_COPY[l];
    for (const a of later) {
      const opened = a.listingOpenedAt ?? a.applyLaterAt!;
      tasks.push({
        id: `later-${a.id}`,
        kind: "applyLater",
        at: a.applyLaterAt!.toISOString(),
        title: fill(ac.today.title, { title: a.title }),
        meta: fill(ac.today.meta, { company: a.company ?? "—", n: Math.max(1, daysBetween(todayIn(tz, opened), today)) }),
        action: ac.today.open,
        href: jobHref(a.jobSlug!),
        applyLater: { appId: a.id, applied: ac.today.applied, drop: ac.today.drop, appliedToast: ac.today.appliedToast, dropToast: ac.today.dropToast, undone: ac.today.undone, error: ac.error },
      });
    }
  }

  // 4. AI preparation ready and not applied yet (no application past SAVED for that job).
  const movedOn = new Set(apps.filter((a) => a.jobSlug && a.status !== "SAVED").map((a) => a.jobSlug));
  const seen = new Set<string>();
  for (const p of preps) {
    if (movedOn.has(p.jobRef) || seen.has(p.jobRef) || laterRefs.has(p.jobRef)) continue;
    seen.add(p.jobRef);
    tasks.push({
      id: `prep-${p.id}`,
      kind: "prep",
      at: (p.finishedAt ?? now).toISOString(),
      title: fill(t.prep, { job: p.jobTitle }),
      // APP-552 QA M6: a message-only preparation says "Mensagem", never "CV e mensagem".
      meta: fill(p.kind === "MESSAGE" ? t.prepMetaMessage : t.prepMeta, { company: p.company }),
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

  // Free plan (APP-523): save roles (nothing saved yet) and the free CV check (while checks are left this month).
  if (free) {
    if (!apps.some((a) => a.status === "SAVED")) {
      tasks.push({ id: "save", kind: "save", at: "1", title: t.saveJobs, meta: t.saveJobsMeta, action: t.saveJobsCta, href: appPath(l, "/jobs") });
    }
    const left = typeof ent.cvChecksLeft === "number" ? ent.cvChecksLeft : 0;
    if (left > 0) tasks.push({ id: "cvcheck", kind: "cvcheck", at: "2", title: t.cvCheck, meta: fill(t.cvCheckMeta, { left }), action: t.cvCheckCta, href: appPath(l, "/profile?check=1") });
  }

  // 7. Setup (onboarding not finished) or, after it, an incomplete profile. On the free plan the set-up banner says it.
  if (setupOpen) {
    // the banner (data.setup) replaces the task
  } else if (!done) {
    tasks.push({ id: "setup", kind: "setup", at: "", title: t.setup, meta: fill(t.setupMeta, { n: Math.max(1, wizardDone + 1), total: WIZARD_TOTAL }), action: t.setupCta, href: appPath(l, "/onboarding") });
  } else if (profile.percent < 100) {
    tasks.push({ id: "profile", kind: "profile", at: "", title: fill(t.profile, { p: profile.percent }), meta: t.profileMeta, action: t.profileCta, href: appPath(l, "/profile") });
  }

  // APP-544 · "Quero começar já" (wizard): apply to 3 of the jobs that fit this week, until done.
  const w = WIZARD_V2_COPY[l];
  // QA M1: "this week" = the calendar week (from Monday) in the account's time zone.
  const monday = weekStart(today);
  const appliedThisWeek = apps.filter((a) => a.appliedAt && todayIn(tz, a.appliedAt) >= monday).length;
  const nudge = todayNudge(mainGoal(answers), asStart(answers?.startWhen), appliedThisWeek);
  if (nudge.applyTask && !setupOpen) {
    tasks.push({ id: "apply-week", kind: "picks", at: "0", title: fill(w.applyTask, { n: nudge.target }), meta: fill(w.applyTaskMeta, { done: appliedThisWeek, n: nudge.target }), action: w.applyTaskCta, href: appPath(l, "/jobs") });
  }

  const { all } = pickTasks(tasks);

  // Greeting and state line.
  const first = account.name.split(" ")[0];
  const part = dayPart(localHour(now, tz));
  const greeting = first ? fill(c.greeting[part], { name: first }) : c.greeting.noName[part];
  let day = fmtDate(now, "full", l, { timeZone: tz, now });
  if (l === "pt") day = day.replace(/-feira/, "");
  const newJobs = (jobs ?? []).filter((j) => isFreshJob(j.createdAt, now)).length;
  const stepsLeft = Math.max(1, WIZARD_TOTAL - wizardDone);
  const state = setupOpen ? [{ text: plural(stepsLeft, c.setup.state) }] : stateLine(capital(day), all.length, newJobs, c.state);

  // Numbers.
  const active = apps.filter((a) => ACTIVE.includes(a.status)).length;
  const saved = apps.filter((a) => a.status === "SAVED").length;
  const inProgress = apps.filter((a) => a.status === "TEST" || a.status === "INTERVIEW").length;
  // Same filter as the count (Teste/Entrevista) and not yet past. APP-521 QA I1.
  const next = nextLiveEvent(apps, now)?.eventAt ?? null;
  // APP-522 QA I2: "nenhuma marcada" only when the count is 0; with applications in Teste/Entrevista but no dated
  // event ahead, "sem data marcada".
  let nextLabel: string = inProgress > 0 ? c.stats.noDate : c.stats.noneBooked;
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

  // APP-522 · Esta semana, Vagas para ti, Academy (the right column from 900 px; after Para fazer on phones).
  const [week, forYou, academy] = await Promise.all([
    loadWeek(account, ent, l, now, today).catch(() => null),
    // Not scored (free, read-only or expired): recent real jobs, locked, never the Monday promise (APP-523 QA I2).
    (ent.can("alerts", "view") ? loadForYou(account, ent, l, now) : loadRecentFree(account, l, now)).catch(() => null),
    loadAcademy(account, ent, l).catch(() => null),
  ]);

  const today3 = opts.ondaC ? await loadTodayThree(account, ent, l, now).catch(() => null) : null;

  return {
    today3,
    locale: l,
    greeting,
    state,
    // APP-546 B: "abroad" with a relocation timeframe says when they could move.
    // APP-546 C: a tip that follows the situation and the time searching (Hoje's line under the greeting).
    tipLine: !setupOpen ? (() => {
      const tip = situationTip(asSituation(answers?.situation), asSearching(answers?.searchingFor));
      return tip ? w.tips[tip] : null;
    })() : null,
    goalLine: !setupOpen && nudge.line ? (nudge.line === "abroad" && asRelocateWhen(answers?.relocateWhen) ? w.abroadWhen[asRelocateWhen(answers?.relocateWhen)!] : w.today[nudge.line]) : null,
    setup: setupOpen
      ? {
          label: c.setup.label,
          title: fill(c.setup.title, { n: wizardDone, total: WIZARD_TOTAL }),
          progress: Math.round((wizardDone / WIZARD_TOTAL) * 100),
          cta: c.setup.cta,
          href: appPath(l, "/onboarding"),
        }
      : null,
    stats: free ? null : {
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
    week,
    forYou,
    academy,
    game: opts.game ?? null,
  };
}


/** "Esta semana" (APP-522): today plus the days with something, up to today + 6, at most 5 days. */
async function loadWeek(account: Account, ent: Ent, l: AppLocale, now: Date, today: string): Promise<NonNullable<TodayData["week"]>> {
  const c = HOME_COPY[l].v2.week;
  const tz = account.timezone;
  const end = addDaysIso(today, WEEK_SPAN);
  const from = new Date(`${addDaysIso(today, -1)}T00:00:00Z`);
  const to = new Date(`${addDaysIso(end, 1)}T23:59:59Z`);
  const [apps, reminders, pending, works, platforms] = await Promise.all([
    appDb().proApplication.findMany({ where: { accountId: account.id, eventAt: { gte: new Date(now.getTime() - DAY), lte: to } }, select: { id: true, title: true, company: true, status: true, eventAt: true, eventKind: true } }),
    ent.can("reminders", "view") ? calendarItems(account.id, tz, today, end, CALENDAR_COPY[l].one, appPath(l)).catch(() => []) : Promise.resolve([]),
    ent.can("finance", "view")
      ? appDb().finEntry.findMany({ where: { accountId: account.id, status: "PENDING", kind: "INCOME", date: { gte: from, lte: to } }, select: { id: true, date: true, platform: true, project: true } })
      : Promise.resolve([]),
    appDb().proWork.findMany({ where: { accountId: account.id, endDate: { gte: from, lte: to } }, select: { id: true, title: true, endDate: true } }),
    ent.can("finance", "view")
      ? appDb().proPlatform.findMany({ where: { accountId: account.id, stage: "ACTIVE", payCadence: { not: null } }, select: { id: true, name: true, payCadence: true, payDay: true } })
      : Promise.resolve([]),
  ]);
  // The Monday delivery of "Vagas para ti" (08:00, Lisbon time), shown at the account's local time.
  const picks: Date[] = [];
  if (ent.can("weeklyMatch", "view")) {
    for (let d = addDaysIso(today, -1); d <= addDaysIso(end, 1); d = addDaysIso(d, 1)) {
      if (new Date(`${d}T00:00:00Z`).getUTCDay() === 1) picks.push(zonedToUtc(d, "08:00", "Europe/Lisbon"));
    }
  }
  const d10 = (d: Date) => d.toISOString().slice(0, 10);
  const items = [
    ...reminders.filter((r) => r.kind === "reminder").map((r) => ({ id: r.id, kind: "reminder", date: r.date, time: r.time, title: r.title, status: r.status ?? null })),
    ...pending.map((e) => ({ id: e.id, kind: "payment", date: d10(e.date), time: null, title: "", platform: e.platform ?? e.project ?? null })),
    ...works.filter((w) => w.endDate).map((w) => ({ id: w.id, kind: "workEnd", date: d10(w.endDate!), time: null, title: w.title })),
  ];
  const events = weekEvents({
    now,
    tz,
    apps,
    items,
    platforms,
    picks,
    c,
    href: {
      application: (id) => `${appPath(l, "/applications")}?app=${encodeURIComponent(id)}`,
      calendar: appPath(l, "/calendar"),
      finance: appPath(l, "/finance"),
      jobs: appPath(l, "/jobs"),
    },
  });
  const dayNum = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric" });
  const { days, hidden } = weekWindow(events, today);
  return {
    title: c.title,
    label: c.label,
    agenda: c.agenda,
    agendaHref: appPath(l, "/calendar"),
    todayEmpty: c.todayEmpty,
    more: hidden > 0 ? plural(hidden, c.more) : null,
    days: days.map((d) => {
      const at = new Date(`${d.date}T12:00:00Z`);
      return {
        date: d.date,
        isToday: d.isToday,
        weekday: shortDay(at, l, "UTC"),
        day: dayNum.format(at),
        full: fmtDate(at, "full", l, { timeZone: "UTC", now }),
        events: d.events.map((e) => ({ id: e.id, kind: e.kind, text: e.time ? `${e.text} · ${e.time}` : e.text, href: e.href })),
      };
    }),
  };
}

/**
 * Onda C · "As tuas 3 vagas de hoje": three fits (the same set as Vagas › Para ti), new ones first, rotating daily. Free
 * plans get the level only; the % never leaves the server for them. Null without a usable profile or fits.
 */
async function loadTodayThree(account: Account, ent: Ent, l: AppLocale, now: Date): Promise<TodayData["today3"]> {
  const paid = ent.can("weeklyMatch", "view");
  const rows = await allJobsForAccount(account.id, l, { scored: true, early: paid, world: true });
  const fits = forYouCandidates(rows);
  if (!fits.length) return null;
  const c = ONDA_C_COPY[l].today;
  const a = ONDA_A_COPY[l];
  const jobs = appPath(l, "/jobs");
  return {
    title: c.title,
    meta: c.meta,
    seeAll: c.seeAll,
    allHref: jobs,
    lockedLabel: a.lockedPctLabel,
    jobs: todayThree(fits, now, (j) => ({ strong: 3, good: 2, weak: 1 })[matchLevel(j.score) ?? "weak"]).map((j) => {
      const level = matchLevel(j.score) ?? "weak";
      return { slug: j.slug, title: j.title, company: j.company, href: `${jobs}?job=${encodeURIComponent(j.slug)}`, level, levelShort: a.levelShort[level], levelLabel: a.level[level], score: paid ? fitPercent(j, true) : null };
    }),
  };
}

/** "Vagas para ti" on Hoje (APP-522): the first 4 picks for you (never one the ad rules out), as in Vagas › Para ti. */
async function loadForYou(account: Account, ent: Ent, l: AppLocale, now: Date): Promise<NonNullable<TodayData["forYou"]>> {
  const c = HOME_COPY[l].v2.forYou;
  const jc = JOBS_COPY[l];
  const scored = ent.can("alerts", "view");
  const all: SojiJob[] = scored ? await allJobsForAccount(account.id, l, { scored, world: true }) : [];
  const picks = pickForYou(all);
  return {
    title: c.title,
    seeAll: fill(c.seeAll, { n: picks.length }),
    allHref: appPath(l, "/jobs"),
    empty: c.empty,
    emptyLink: c.emptyLink,
    emptyHref: `${appPath(l, "/jobs")}?view=all`,
    now: now.toISOString(),
    jobs: picks.slice(0, 4).map((j) => ({ ...j, reason: null, where: jobWhere(j, l, jc.v2) })),
    total: picks.length,
  };
}

/**
 * "Vagas para ti" for the free plan (APP-523, R4.4): the newest real jobs from Todas (not scored, the public list), up to
 * 5, shown locked (no eligibility, no score), then the invite to the 7 free days. Never the Monday delivery promise.
 */
async function loadRecentFree(account: Account, l: AppLocale, now: Date): Promise<NonNullable<TodayData["forYou"]>> {
  const c = HOME_COPY[l].v2.forYou;
  const jc = JOBS_COPY[l];
  const all = (await allJobsForAccount(account.id, l, { scored: false, world: true })).slice().sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  return {
    title: c.titleRecent,
    seeAll: fill(c.seeAll, { n: all.length }),
    allHref: appPath(l, "/jobs"),
    empty: c.emptyFree,
    emptyLink: c.emptyLink,
    emptyHref: appPath(l, "/jobs"),
    now: now.toISOString(),
    jobs: all.slice(0, 5).map((j) => ({ ...j, reason: null, where: jobWhere(j, l, jc.v2) })),
    total: all.length,
    locked: true,
    invite: { title: c.inviteTitle, meta: c.inviteMeta, trial: c.inviteTrial, pro: c.invitePro },
  };
}

/** Academy row (APP-522): the module of the next step not done yet, only for accounts with access and while it is open. */
async function loadAcademy(account: Account, ent: Ent, l: AppLocale): Promise<TodayData["academy"]> {
  if (!(await academyVisible())) return null;
  if (!ent.can("academy", "view") && !boughtCourse({ paidAt: account.paidAt ?? null, refundedAt: account.refundedAt ?? null })) return null;
  const course = await getCourse(l);
  if (!course.length) return null;
  const done = new Set(
    (await appDb().academyStepProgress.findMany({ where: { learnerId: account.id }, select: { stepId: true } })).map((p) => p.stepId),
  );
  const index = course.findIndex((m) => m.steps.some((s) => !done.has(s.id)));
  if (index < 0) return null;
  const m = course[index];
  const c = HOME_COPY[l].v2.academy;
  return { title: c.title, module: m.title, meta: fill(c.meta, { n: index + 1, total: course.length, min: m.minutes }), href: appPath(l, "/academy") };
}
