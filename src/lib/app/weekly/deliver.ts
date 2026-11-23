import { appDb } from "@/lib/app/db";
import { absoluteUrl } from "@/lib/site";
import { notify } from "@/lib/app/notifications";
import { appLocale, appPath } from "@/lib/app/copy";
import { WEEKLY_COPY } from "@/lib/app/copy-weekly";
import { readEmailPrefs } from "@/lib/app/account-data";
import { sendTransactional } from "@/lib/mail/transactional";
import { renderAppEmail } from "@/lib/mail/layout";
import { sendOwnerAlert } from "@/lib/cv/emails";
import { lisbonClock, lisbonDay } from "./core";

/**
 * Delivery of the weekly Market Match (spec §9.1, APP-206):
 * - Monday from 08:00 Lisbon, every READY match of that week (or earlier) becomes DELIVERED: bell + e-mail (if the person keeps it on).
 * - Trial first matches (priority 1) are delivered as soon as they are READY, any day (§9.6).
 * - Monday from 12:00, a match of this week that is not READY gets one "late" e-mail and the owner one alert.
 * The A4 credit for a FAILED week is not applied here (open decision in the spec).
 */
export async function deliverReady(now: Date) {
  const today = lisbonDay(now);
  const { hour, weekday } = lisbonClock(now);
  const mondayMorning = weekday === 1 && hour >= 8;
  const rows = await appDb().weeklyMatch.findMany({
    where: {
      status: "READY",
      OR: [{ priority: 1 }, ...(mondayMorning ? [{ weekOf: { lte: new Date(`${today}T00:00:00Z`) } }] : weekday !== 1 ? [{ weekOf: { lt: new Date(`${today}T00:00:00Z`) } }] : [])],
    },
    take: 200,
  });
  let delivered = 0;
  for (const r of rows) {
    const acc = await appDb().academyLearner.findUnique({ where: { id: r.accountId } });
    const done = await appDb().weeklyMatch.updateMany({ where: { id: r.id, status: "READY" }, data: { status: "DELIVERED", deliveredAt: now } });
    if (!done.count || !acc || acc.deletedAt) continue;
    delivered++;
    const l = appLocale(acc.locale);
    const c = WEEKLY_COPY[l].mail;
    const href = appPath(l, "/matches");
    const n = Array.isArray(r.jobs) ? r.jobs.length : 0;
    await notify(acc.id, "MM_READY", c.notify, { href });
    if (readEmailPrefs(acc.emailPrefs).weeklyMatch) {
      const { html, text } = renderAppEmail({ locale: l, heading: c.readyHeading, body: c.readyBody.replace("{n}", String(n)), button: { label: c.readyButton, href: absoluteUrl(href) } });
      const sent = await sendTransactional({ to: acc.email, subject: c.readySubject, html, text, tag: "weekly_match", locale: l });
      if (sent.ok) await appDb().weeklyMatch.update({ where: { id: r.id }, data: { emailedAt: now } });
    }
  }
  return { delivered };
}

export async function notifyLate(now: Date) {
  const today = lisbonDay(now);
  const { hour, weekday } = lisbonClock(now);
  if (weekday !== 1 || hour < 12) return { late: 0 };
  const rows = await appDb().weeklyMatch.findMany({
    where: { weekOf: new Date(`${today}T00:00:00Z`), status: { in: ["QUEUED", "CLAIMED", "FAILED"] }, lateNotifiedAt: null },
    take: 500,
  });
  for (const r of rows) {
    const acc = await appDb().academyLearner.findUnique({ where: { id: r.accountId } });
    await appDb().weeklyMatch.update({ where: { id: r.id }, data: { lateNotifiedAt: now } });
    if (!acc || acc.deletedAt) continue;
    const l = appLocale(acc.locale);
    const c = WEEKLY_COPY[l].mail;
    const { html, text } = renderAppEmail({ locale: l, heading: c.lateHeading, body: c.lateBody, button: { label: c.readyButton, href: absoluteUrl(appPath(l, "/matches")) } });
    await sendTransactional({ to: acc.email, subject: c.lateSubject, html, text, tag: "weekly_late", locale: l });
  }
  if (rows.length) {
    await sendOwnerAlert(
      `SOJI App: ${rows.length} weekly Market Match late`,
      `Monday ${today}: ${rows.length} weekly matches were not ready at 12:00 Lisbon.\nStatuses: ${rows.map((r) => r.status).join(", ")}\nOpen /admin/app/weekly.`,
    ).catch(() => {});
  }
  return { late: rows.length };
}
