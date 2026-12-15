import { appDb } from "@/lib/app/db";
import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { absoluteUrl } from "@/lib/site";
import { getAppSettings } from "@/lib/app/settings";
import { getEntitlement } from "@/lib/app/entitlements";
import { notify } from "@/lib/app/notifications";
import { appLocale, appPath } from "@/lib/app/copy";
import { REMINDER_COPY } from "@/lib/app/copy-reminders";
import { sendTransactional } from "@/lib/mail/transactional";
import { readEmailPrefs } from "@/lib/app/account-data";
import { renderAppEmail } from "@/lib/mail/layout";
import { AVI_VOICE_COPY } from "@/lib/app/copy-avi-voice";

export const dynamic = "force-dynamic";
const BATCH = 200;

/**
 * 7-day "no reply" reminder (APP-074). Picks applications still APPLIED whose remindAt has passed and that were not reminded yet;
 * one bell notification + one e-mail per application, then remindSentAt is set so it never repeats (snooze clears it).
 * Only accounts that may still edit applications (paid plans) are reminded. Same secret as the other cron routes; no-op while the app is off.
 * Schedule: once a day (e.g. 09:00 Lisbon).
 */
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!cronSecretOk(req.headers.get("x-cron-secret"), secret)) return new NextResponse(null, { status: 404 });
  const settings = await getAppSettings();
  if (!settings.enabled) return NextResponse.json({ ok: true, sent: 0, note: "app off" });

  const now = new Date();
  const due = await appDb().proApplication.findMany({
    where: { status: "APPLIED", remindAt: { lte: now }, remindSentAt: null },
    orderBy: { remindAt: "asc" },
    take: BATCH,
  });
  const accounts = await appDb().academyLearner.findMany({ where: { id: { in: [...new Set(due.map((d) => d.accountId))] }, deletedAt: null } });
  const byId = new Map(accounts.map((a) => [a.id, a]));

  let sent = 0;
  let skipped = 0;
  for (const app of due) {
    const acc = byId.get(app.accountId);
    // Mark first: a crash after this point loses one reminder rather than sending it twice.
    await appDb().proApplication.update({ where: { id: app.id }, data: { remindSentAt: now } });
    if (!acc || !getEntitlement(acc, now).can("reminders", "edit")) {
      skipped++;
      continue;
    }
    const l = appLocale(acc.locale);
    const c = REMINDER_COPY[l];
    const href = appPath(l, "/applications");
    const title = c.title.replace("{job}", app.title);
    await notify(acc.id, "REMINDER", title, { body: c.body, href });
    // The bell always gets it; the e-mail only if the person keeps reminder e-mails on (APP-130).
    if (!readEmailPrefs(acc.emailPrefs).reminders) {
      sent++;
      continue;
    }
    const { html, text } = renderAppEmail({ locale: l, heading: title, body: c.mailBody.replace("{job}", app.title), button: { label: c.button, href: absoluteUrl(href) }, avi: settings.aviVoice ? { line: AVI_VOICE_COPY[l].mail.reminder7, alt: AVI_VOICE_COPY[l].mail.alt } : undefined });
    await sendTransactional({ to: acc.email, subject: title, html, text, tag: "reminder_7d", locale: l });
    sent++;
  }
  return NextResponse.json({ ok: true, due: due.length, sent, skipped });
}

export const GET = handle;
export const POST = handle;
