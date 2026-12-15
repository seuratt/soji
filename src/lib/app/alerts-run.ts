import { appDb } from "@/lib/app/db";
import { absoluteUrl } from "@/lib/site";
import { getEntitlement } from "@/lib/app/entitlements";
import { jobsForAccount } from "@/lib/app/jobs-feed";
import { notify } from "@/lib/app/notifications";
import { appLocale, appPath } from "@/lib/app/copy";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { sendTransactional } from "@/lib/mail/transactional";
import { renderAppEmail } from "@/lib/mail/layout";
import { AVI_VOICE_COPY } from "@/lib/app/copy-avi-voice";
import { getAppSettings } from "@/lib/app/settings";
import { matchLevel, ondaAOn } from "@/lib/app/onda-a";
import { ondaBOn } from "@/lib/pro/onda-b";
import { ONDA_B_APP } from "@/lib/pro/onda-b-copy";

const BATCH = 100;
const MAX_IN_MAIL = 10;
const DAY = 86_400_000;

/**
 * Job alerts (APP-081), once a day (~08:00 Lisbon): the new jobs that fit the person's profile since the last alert. DAILY
 * preferences (and old INSTANT ones: owner 2026-11-13, everyone sees jobs at the same time and Pro's edge is this daily
 * e-mail), WEEKLY ones on Mondays (UTC day). Paid plans only; nothing new → nothing sent.
 */
export async function runJobAlerts(now = new Date()) {
  const monday = now.getUTCDay() === 1;
  const where = { frequency: { in: monday ? ["DAILY", "INSTANT", "WEEKLY"] : ["DAILY", "INSTANT"] }, OR: [{ lastSentAt: null }, { lastSentAt: { lt: new Date(now.getTime() - 20 * 3_600_000) } }] };
  const prefs = await appDb().jobAlertPref.findMany({ where, orderBy: { lastSentAt: { sort: "asc", nulls: "first" } }, take: BATCH });
  const accounts = new Map((await appDb().academyLearner.findMany({ where: { id: { in: prefs.map((p) => p.accountId) }, deletedAt: null } })).map((a) => [a.id, a]));

  const settings = await getAppSettings();
  let sent = 0;
  let empty = 0;
  for (const pref of prefs) {
    const acc = accounts.get(pref.accountId);
    if (!acc) continue;
    const paid = getEntitlement(acc, now).can("alerts", "view");
    // Onda A (Pedro 2026-12-13): free accounts get the weekly e-mail while the switch is on for them (never daily).
    const freeWeekly = !paid && pref.frequency === "WEEKLY" && ondaAOn(settings, acc, { env: "production" });
    if (!paid && !freeWeekly) continue;
    const back = (pref.frequency === "WEEKLY" ? 7 : 1) * DAY;
    const since = pref.lastSentAt ?? new Date(now.getTime() - back);
    const l = appLocale(acc.locale);
    const jobs = ((await jobsForAccount(acc.id, l, 60, { early: paid })) ?? []).filter((j) => new Date(j.createdAt) > since && j.elig.status !== "no" && !j.status);
    await appDb().jobAlertPref.update({ where: { accountId: acc.id }, data: { lastSentAt: now } });
    if (!jobs.length) {
      empty++;
      continue;
    }
    const c = JOBS_COPY[l].mail;
    const list = jobs
      .slice(0, MAX_IN_MAIL)
      .map((j) => `• ${j.title} — ${j.company}\n  ${absoluteUrl(`${l === "en" ? "" : `/${l}`}/jobs/${j.slug}`)}`)
      .join("\n");
    const n = String(jobs.length);
    const href = appPath(l, "/jobs");
    await notify(acc.id, "NEW_JOBS", c.notify.replace("{n}", n), { href });
    // Onda B "email" moment (free weekly e-mail): how many strong matches, and the plans (no % or reasons in the e-mail).
    const strong = freeWeekly && ondaBOn(settings, acc, { env: "production" }) && settings.ondaBMoments.includes("email") ? jobs.filter((j) => matchLevel((j as { score?: number | null }).score) === "strong").length : 0;
    const extra = strong > 0 ? `\n\n${ONDA_B_APP[l].moments.email.replace("{n}", String(strong))}: ${absoluteUrl(appPath(l, "/billing"))}` : "";
    const { html, text } = renderAppEmail({ locale: l, heading: c.heading, body: c.body.replace("{list}", list) + extra, button: { label: c.button, href: absoluteUrl(href) }, avi: settings.aviVoice ? { line: AVI_VOICE_COPY[l].mail.alerts, alt: AVI_VOICE_COPY[l].mail.alt } : undefined });
    await sendTransactional({ to: acc.email, subject: c.subject.replace("{n}", n), html, text, tag: "job_alert", locale: l });
    sent++;
  }
  return { considered: prefs.length, sent, empty };
}
