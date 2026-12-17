import { usingAppPostgres } from "@/lib/app/db";
import { reconcileJobsMirrorIfDue } from "@/lib/jobs-mirror";
import { drainDataCleanup } from "@/lib/app/data-cleanup";
import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { purgeExpiredApplications, runFollowups } from "@/lib/followup-emails";
import { runNewsletter } from "@/lib/newsletter";
import { runCampaigns } from "@/lib/newsletter-campaigns";
import { runTelegramAlerts } from "@/lib/telegram";
import { runLifecycle } from "@/lib/lifecycle-emails";
import { purgeOldHits } from "@/lib/page-hit";
import { runAiHealth } from "@/lib/ai-health";
import { purgeExpiredCvReviews } from "@/lib/cv/purge";
import { releaseEarlyJobs } from "@/lib/pro/early";
import { runReminderNotifications, sendReminderNotice } from "@/lib/app/reminders/service";
import { getAppSettings } from "@/lib/app/settings";
import { reconcileDueCheckouts } from "@/lib/app/checkout-reconcile";
import { sendTrialNotices } from "@/lib/app/trial-notices";
import { sendOndaCMails } from "@/lib/app/onda-c-mail";
import { releaseIdleAdminSeats } from "@/lib/pro/idle-seats";
import { runAviCron } from "@/lib/app/avi/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!cronSecretOk(req.headers.get("x-cron-secret"), secret)) {
    return new NextResponse(null, { status: 404 });
  }
  const summary = await runFollowups();
  // Cheap indexed delete; keeps the 12-month retention promised in the privacy policy.
  const purged = await purgeExpiredApplications().catch((err) => {
    console.error("purgeExpiredApplications failed:", err);
    return null;
  });
  const purgedHits = await purgeOldHits().catch(() => null);
  const purgedCv = await purgeExpiredCvReviews().catch((err) => {
    console.error("purgeExpiredCvReviews failed:", err);
    return null;
  });
  const aiHealth = await runAiHealth().catch(() => null);
  // SOJI Pro early access: jobs that just went public get the cache refresh and the IndexNow ping.
  const early = await releaseEarlyJobs().catch((err) => {
    console.error("releaseEarlyJobs failed:", err);
    return null;
  });
  const [jobsMirror, dataCleanup] = usingAppPostgres() ? await Promise.all([
    reconcileJobsMirrorIfDue().catch(() => { console.error("[jobs-mirror] periodic reconciliation failed"); return null; }),
    drainDataCleanup().catch(() => { console.error("[app] data cleanup failed"); return null; }),
  ]) : [undefined, undefined];
  const appSettings = await getAppSettings();
  const appOn = appSettings.enabled;
  if (appOn) await reconcileDueCheckouts(new Date()).catch((err) => {
    console.error("reconcileDueCheckouts failed:", err);
  });
  // Free-week and founder-window e-mails (spec 2026-11-19 §5): service e-mails, before the newsletter takes the daily limit.
  const trialNotices = appOn && appSettings.trialEmailsEnabled
    ? await sendTrialNotices(new Date(), 40, () => new Date()).catch((err) => {
        console.error("sendTrialNotices failed:", err);
        return null;
      })
    : null;
  // Onda C: activation, follow-up, renewal and abandoned-checkout e-mails. Quiet while onda_c is off.
  const ondaC = appOn
    ? await sendOndaCMails(new Date(), 40, appSettings).catch((err) => {
        console.error("sendOndaCMails failed:", err);
        return null;
      })
    : null;
  // APP-555 (D2): admin-merged founder seats with no App sign-in 30 days after launch are released. Off until its switch is on.
  const idleSeats = appOn
    ? await releaseIdleAdminSeats(new Date()).catch((err) => {
        console.error("releaseIdleAdminSeats failed:", err);
        return null;
      })
    : null;
  // SOJI Pro reminders: early and on-the-day notices (bell + optional e-mail). Quiet while the app is off.
  const reminders = appOn
    ? await runReminderNotifications(new Date(), { send: sendReminderNotice }).catch((err) => {
        console.error("runReminderNotifications failed:", err);
        return null;
      })
    : null;
  // Avi agent: followed companies (no AI) and stuck searches. Short budget; quiet while avi_agent is off.
  const avi = appOn && appSettings.aviAgent !== "off"
    ? await runAviCron(new Date(), 25_000).catch((err) => {
        console.error("runAviCron failed:", err);
        return null;
      })
    : null;
  // Welcome and day-3 emails first (small), then the weekly digest with what is left of the daily limit.
  const lifecycle = await runLifecycle().catch((err) => {
    console.error("runLifecycle failed:", err);
    return null;
  });
  // Weekly digest (NEWSLETTER_MODE=off by default): spills over days within the provider daily limit.
  const newsletter = await runNewsletter().catch((err) => {
    console.error("runNewsletter failed:", err);
    return null;
  });
  // Manual campaigns: what is left of the daily limit after lifecycle + digest; never on Tuesdays. Also refreshes their stats.
  const campaigns = await runCampaigns().catch((err) => {
    console.error("runCampaigns failed:", err);
    return null;
  });
  // Telegram job alerts (spec 2026-11-18 §2): once a day per linked chat, off until the bot token is set.
  const telegram = await runTelegramAlerts().catch((err) => {
    console.error("runTelegramAlerts failed:", err);
    return null;
  });
  return NextResponse.json({ ok: true, ...summary, purged, purgedHits, purgedCv, aiHealth: aiHealth ? { ok: aiHealth.ok, problems: aiHealth.problems } : undefined, early, jobsMirror, dataCleanup, reminders, trialNotices, ondaC, idleSeats, avi, lifecycle, newsletter, campaigns, telegram });
}

export const GET = handle;
export const POST = handle;
