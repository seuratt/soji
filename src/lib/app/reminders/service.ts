import { EVENT_STAGES } from "@/lib/app/today-tasks";
import { appDb } from "@/lib/app/db";
import { addDays, noticeDue, occurrences, todayIn, type Override, type Unit } from "./engine";
import { DEFAULT_CATEGORIES } from "./templates";
import type { AppLocale } from "../copy";

/**
 * SOJI Pro calendar data (spec ESPECIFICACAO_LEMBRETES_CALENDARIO_2026-11-12): the person's reminders plus what the app
 * already knows (interviews/tests, 7-day follow-ups, pending payments, work end dates, Monday Market Match).
 */

export type CalKind = "reminder" | "interview" | "test" | "followup" | "payment" | "workEnd" | "match";
export const CAL_KINDS: CalKind[] = ["reminder", "interview", "test", "followup", "payment", "workEnd", "match"];

export type CalItem = {
  id: string;
  kind: CalKind;
  date: string;
  time: string | null;
  title: string;
  sub?: string | null;
  /** Palette key: the category colour for reminders, a fixed one for the other kinds. */
  color: string;
  categoryId?: string | null;
  status?: "DONE" | "SKIPPED" | null;
  href?: string | null;
  reminderId?: string;
  /** Original date of the occurrence (key for "this one only" actions). */
  occKey?: string;
  recurring?: boolean;
};

export const KIND_COLOR: Record<Exclude<CalKind, "reminder">, string> = { interview: "sky", test: "amber", followup: "violet", payment: "emerald", workEnd: "orange", match: "indigo" };

/** Creates the five suggested categories the first time (never again once the person has any). */
export async function ensureCategories(accountId: string, locale: AppLocale) {
  const have = await appDb().proReminderCategory.count({ where: { accountId } });
  if (have) return;
  await appDb().proReminderCategory.createMany({ data: DEFAULT_CATEGORIES.map((c, i) => ({ accountId, name: c.name[locale], color: c.color, sort: i })) });
}

const d10 = (d: Date) => d.toISOString().slice(0, 10);
const asUnit = (u: string): Unit => (["NONE", "DAY", "WEEK", "MONTH", "YEAR"].includes(u) ? (u as Unit) : "NONE");
const months = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= 12) : null);

export type ReminderRow = Awaited<ReturnType<typeof loadReminders>>[number];
export async function loadReminders(accountId: string) {
  return appDb().proReminder.findMany({ where: { accountId, archivedAt: null }, orderBy: { createdAt: "asc" } });
}
export const seriesOf = (r: { startDate: Date; unit: string; interval: number; byMonths: unknown; monthDay: number | null; endDate: Date | null; count: number | null; time: string | null }) => ({
  startDate: d10(r.startDate),
  unit: asUnit(r.unit),
  interval: r.interval,
  byMonths: months(r.byMonths),
  monthDay: r.monthDay,
  endDate: r.endDate ? d10(r.endDate) : null,
  count: r.count,
  time: r.time,
});

/** Everything shown in the calendar between two dates (inclusive), sorted. `labels` names the non-reminder items. */
export async function calendarItems(
  accountId: string,
  tz: string,
  from: string,
  to: string,
  labels: { interview: string; test: string; followup: string; payment: string; workEnd: string; match: string },
  base: string,
): Promise<CalItem[]> {
  const fromD = new Date(`${from}T00:00:00Z`);
  const toD = new Date(`${to}T23:59:59Z`);
  const [reminders, cats, apps, pending, works] = await Promise.all([
    loadReminders(accountId),
    appDb().proReminderCategory.findMany({ where: { accountId } }),
    appDb().proApplication.findMany({ where: { accountId }, select: { id: true, title: true, company: true, status: true, eventAt: true, eventKind: true, remindAt: true } }),
    appDb().finEntry.findMany({ where: { accountId, status: "PENDING", date: { gte: new Date(fromD.getTime() - 86_400_000), lte: toD } }, select: { id: true, date: true, platform: true, project: true, amountCents: true, currency: true } }),
    appDb().proWork.findMany({ where: { accountId, endDate: { gte: fromD, lte: toD } }, select: { id: true, title: true, company: true, endDate: true } }),
  ]);
  const occ = reminders.length
    ? await appDb().proReminderOccurrence.findMany({ where: { reminderId: { in: reminders.map((r) => r.id) } } })
    : [];
  const color = new Map(cats.map((c) => [c.id, c.color]));
  const out: CalItem[] = [];
  for (const r of reminders) {
    const ov: Override[] = occ.filter((o) => o.reminderId === r.id).map((o) => ({ date: d10(o.date), status: o.status, moveTo: o.moveTo ? d10(o.moveTo) : null, timeOverride: o.timeOverride, titleOverride: o.titleOverride }));
    for (const o of occurrences(seriesOf(r), from, to, ov)) {
      out.push({ id: `${r.id}:${o.key}`, kind: "reminder", date: o.date, time: o.time, title: o.title ?? r.title, sub: r.notes, color: (r.categoryId && color.get(r.categoryId)) || "slate", categoryId: r.categoryId, status: o.status, reminderId: r.id, occKey: o.key, recurring: r.unit !== "NONE" });
    }
  }
  const local = (d: Date) => todayIn(tz, d);
  const hhmm = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  for (const a of apps) {
    // APP-532 (same rule as Hoje, APP-521 QA I1): interviews and tests only from applications still on a live stage
    // (Teste / Entrevista); a rejected or withdrawn application keeps its date in the data but leaves the calendar.
    if (a.eventAt && (EVENT_STAGES as readonly string[]).includes(a.status)) {
      const date = local(a.eventAt);
      if (date >= from && date <= to) {
        const k = a.eventKind === "TEST" ? "test" : "interview";
        out.push({ id: `app:${a.id}`, kind: k, date, time: hhmm(a.eventAt), title: `${labels[k]} · ${a.company ?? a.title}`, sub: a.title, color: KIND_COLOR[k], href: `${base}/applications` });
      }
    }
    if (a.status === "APPLIED" && a.remindAt) {
      const date = local(a.remindAt);
      if (date >= from && date <= to) out.push({ id: `fu:${a.id}`, kind: "followup", date, time: null, title: `${labels.followup} · ${a.company ?? a.title}`, sub: a.title, color: KIND_COLOR.followup, href: `${base}/applications` });
    }
  }
  for (const e of pending) {
    const date = d10(e.date);
    if (date >= from && date <= to) out.push({ id: `pay:${e.id}`, kind: "payment", date, time: null, title: `${labels.payment} · ${e.platform ?? e.project ?? ""}`.trim(), sub: `${(e.amountCents / 100).toFixed(2)} ${e.currency}`, color: KIND_COLOR.payment, href: `${base}/finance` });
  }
  for (const w of works) {
    const date = d10(w.endDate!);
    out.push({ id: `work:${w.id}`, kind: "workEnd", date, time: null, title: `${labels.workEnd} · ${w.title}`, sub: w.company, color: KIND_COLOR.workEnd, href: `${base}/work` });
  }
  // Monday Market Match (08:00 Lisbon).
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (new Date(`${d}T00:00:00Z`).getUTCDay() === 1) out.push({ id: `mm:${d}`, kind: "match", date: d, time: null, title: labels.match, color: KIND_COLOR.match, href: `${base}/matches` });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "") || a.title.localeCompare(b.title));
}

/**
 * Cron (every 10 minutes, with application-emails): sends the early and on-the-day notices of reminders for accounts that may
 * use them. Marks the occurrence before sending, so a notice goes out at most once even if two runs overlap.
 */
export async function runReminderNotifications(now = new Date(), opts: { send: (acc: { id: string; email: string; locale: string; emailPrefs?: unknown }, r: { title: string; notes: string | null; date: string; time: string | null; kind: "lead" | "due"; leadDays: number; email: boolean }) => Promise<void> }) {
  const series = await appDb().proReminder.findMany({ where: { archivedAt: null }, take: 5000 });
  if (!series.length) return { sent: 0 };
  const accounts = new Map((await appDb().academyLearner.findMany({ where: { id: { in: [...new Set(series.map((s) => s.accountId))] }, deletedAt: null } })).map((a) => [a.id, a]));
  const { getEntitlement } = await import("../entitlements");
  let sent = 0;
  for (const r of series) {
    const acc = accounts.get(r.accountId);
    if (!acc || !getEntitlement(acc, now).can("reminders", "edit")) continue;
    const tz = acc.timezone || "Europe/Lisbon";
    const today = todayIn(tz, now);
    const window = occurrences(seriesOf(r), addDays(today, -2), addDays(today, Math.max(1, r.leadDays) + 1));
    if (!window.length) continue;
    const rows = await appDb().proReminderOccurrence.findMany({ where: { reminderId: r.id, date: { in: window.map((o) => new Date(`${o.key}T00:00:00Z`)) } } });
    for (const o of window) {
      const st = rows.find((x) => d10(x.date) === o.key);
      const kind = noticeDue({ date: o.date, time: o.time }, r.leadDays, tz, now, { leadSentAt: st?.leadSentAt, dueSentAt: st?.dueSentAt, snoozeUntil: st?.snoozeUntil, status: st?.status ?? o.status });
      if (!kind) continue;
      const mark = kind === "lead" ? { leadSentAt: now } : { dueSentAt: now };
      const date = new Date(`${o.key}T00:00:00Z`);
      // Claim first: only the run that flips the flag sends.
      const claimed = st
        ? (await appDb().proReminderOccurrence.updateMany({ where: { id: st.id, ...(kind === "lead" ? { leadSentAt: null } : { dueSentAt: null }) }, data: mark })).count === 1
        : await appDb().proReminderOccurrence.create({ data: { reminderId: r.id, accountId: r.accountId, date, ...mark } }).then(() => true).catch(() => false);
      if (!claimed) continue;
      await opts.send(acc, { title: o.title ?? r.title, notes: r.notes, date: o.date, time: o.time, kind, leadDays: r.leadDays, email: r.email }).catch((e) => console.error("reminder send failed", e instanceof Error ? e.message : e));
      sent++;
    }
  }
  return { sent };
}

/** The real sender for the cron: bell notification always, e-mail when the reminder asks for it. */
export async function sendReminderNotice(acc: { id: string; email: string; locale: string; emailPrefs?: unknown }, r: { title: string; notes: string | null; date: string; time: string | null; kind: "lead" | "due"; leadDays: number; email: boolean }) {
  const [{ CALENDAR_COPY }, { appLocale, appPath }, { notify }, { renderAppEmail }, { sendTransactional }, { absoluteUrl }] = await Promise.all([
    import("../copy-calendar"),
    import("../copy"),
    import("../notifications"),
    import("@/lib/mail/layout"),
    import("@/lib/mail/transactional"),
    import("@/lib/site"),
  ]);
  const l = appLocale(acc.locale);
  const c = CALENDAR_COPY[l];
  const href = appPath(l, "/calendar");
  const title = r.kind === "lead" ? c.notify.lead.replace("{n}", String(r.leadDays)).replace("{title}", r.title) : c.notify.due.replace("{title}", r.title);
  const when = `${new Intl.DateTimeFormat(l === "pt" ? "pt-PT" : l, { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${r.date}T12:00:00Z`))}${r.time ? ` · ${r.time}` : ""}`;
  await notify(acc.id, "REMINDER", title, { body: r.notes ?? undefined, href });
  // The account-wide "reminder e-mails" switch (Settings) wins over the per-reminder choice.
  const { readEmailPrefs } = await import("../account-data");
  if (!r.email || !readEmailPrefs(acc.emailPrefs).reminders) return;
  const subject = r.kind === "lead" ? c.mail.leadSubject.replace("{n}", String(r.leadDays)).replace("{title}", r.title) : c.mail.dueSubject.replace("{title}", r.title);
  const body = c.mail.body.replace("{title}", r.title).replace("{when}", when) + (r.notes ? `\n\n${r.notes}` : "");
  const { html, text } = renderAppEmail({ locale: l, heading: subject, body, button: { label: c.mail.button, href: absoluteUrl(href) } });
  await sendTransactional({ to: acc.email, subject, html, text, tag: `reminder_${r.kind}`, locale: l });
}
