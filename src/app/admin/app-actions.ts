"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { founderRestoreReasons, afterAuditedWrite, recordAppAdminAudit } from "@/lib/admin/app-audit";
import { appDb } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { revalidatePublicSite } from "@/lib/revalidate";
import { setAppSetting, parseEuros, parseAiExecutor, parseSoftFlagsMode, parseUiV2Mode, parseUiV2Preview, parseSince, parseDetailsWeek, parseCount, ONDA_B_MOMENTS, APP_ADMISSIONS_KEY, APP_PUBLIC_LAUNCH_KEY, SUPPORT_PILOT_INTAKE_KEY, expirePublicLaunchCache, launchSwitchAuditField, type AppSettingKey } from "@/lib/app/settings";

export async function saveAppSettings(fd: FormData) {
  const access = await requireAppAdmin("pilot:admin");
  const switches = {
    app_enabled: "enabled",
    app_signup_open: "signupOpen",
    cv_ai_enabled: "cvAiEnabled",
    app_billing_enabled: "billingEnabled",
    app_pulse_enabled: "pulseEnabled",
    app_interview_enabled: "interviewEnabled",
    app_public_profile_enabled: "publicProfileEnabled",
    app_plus_enabled: "plusEnabled",
    app_packs_enabled: "packsEnabled",
    app_trial_emails_enabled: "trialEmailsEnabled",
    job_prep_enabled: "jobPrepEnabled",
    cv_studio_public: "cvStudioPublic",
    // Codex provider (Pedro, 2026-12-08): the new consent texts naming OpenAI, and Codex routing. Off by default.
    ai_codex_consent: "aiCodexConsent",
    gamification_chest_reward: "gamificationChestReward",
    gamification_peers: "gamificationPeers",
    app_invites: "appInvites",
    [APP_PUBLIC_LAUNCH_KEY]: "publicLaunch",
  } satisfies Partial<Record<AppSettingKey, string>>;
  // The public site is cached (ISR): when a switch that changes public pages moves, refresh them now instead of in 5 minutes.
  // (app_admissions_open, the third launch switch, is saved by setIntakeSwitch below, which does the same.)
  const publicKeys = [APP_PUBLIC_LAUNCH_KEY, "app_enabled"] as const;
  const before = await prisma.appSetting.findMany({ where: { key: { in: [...publicKeys] } } }).catch(() => []);
  const changes = publicKeys
    .map((k) => ({ key: k, from: before.find((r) => r.key === k)?.value === "true", to: fd.get(switches[k]) === "on" }))
    .filter((c) => c.from !== c.to);
  const publicChanged = changes.length > 0;
  await prisma.$transaction(async (tx) => {
    for (const [key, field] of Object.entries(switches)) {
      await setAppSetting(key as keyof typeof switches, fd.get(field) === "on" ? "true" : "false", tx);
    }
    const plusCap = Number(fd.get("plusCapacity"));
    if (Number.isInteger(plusCap) && plusCap >= 0 && plusCap <= 1000) await setAppSetting("app_plus_capacity", String(plusCap), tx);
    const cap = Number(fd.get("seatCap"));
    if (Number.isInteger(cap) && cap >= 0 && cap <= 100_000) await setAppSetting("app_seat_cap", String(cap), tx);
    await setAppSetting("pro_early_days", "0", tx);
    // APP-559: AI daily alert and monthly cap, in euros (only valid amounts are stored).
    for (const [field, key] of [["aiDailyAlertEur", "ai_daily_alert_eur"], ["aiMonthlyCapEur", "ai_monthly_cap_eur"], ["aviMonthlyCapEur", "avi_monthly_cap_eur"]] as const) {
      if (!fd.has(field)) continue;
      const v = parseEuros(String(fd.get(field)), NaN);
      if (Number.isFinite(v)) await setAppSetting(key, String(v), tx);
    }
    // APP-559 I3: one executor for job preparations.
    if (fd.has("aiExecutor")) await setAppSetting("ai_executor", parseAiExecutor(String(fd.get("aiExecutor"))), tx);
    // APP-556 R7-I4: unknown organisations in AI text are HARD until the UI shows soft flags.
    if (fd.has("aiSoftFlagsMode")) await setAppSetting("ai_soft_flags_mode", parseSoftFlagsMode(String(fd.get("aiSoftFlagsMode"))), tx);
    // APP-500: redesign v2 switch and its preview list (only valid values are stored).
    // APP-554: gamification switch (off by default) and its preview list.
    if (fd.has("gamification")) await setAppSetting("gamification", parseUiV2Mode(String(fd.get("gamification"))), tx);
    if (fd.has("gamificationPreview")) await setAppSetting("gamification_preview", parseUiV2Preview(String(fd.get("gamificationPreview"))).join(","), tx);
    // Onda A (2026-12-13): 3-step wizard + free match level + free weekly alerts (off by default) and its preview list.
    if (fd.has("ondaA")) await setAppSetting("onda_a", parseUiV2Mode(String(fd.get("ondaA"))), tx);
    if (fd.has("ondaAPreview")) await setAppSetting("onda_a_preview", parseUiV2Preview(String(fd.get("ondaAPreview"))).join(","), tx);
    if (fd.has("appV3")) await setAppSetting("app_v3", parseUiV2Mode(String(fd.get("appV3"))), tx);
    if (fd.has("appV3Preview")) await setAppSetting("app_v3_preview", parseUiV2Preview(String(fd.get("appV3Preview"))).join(","), tx);
    if (fd.has("ondaC")) await setAppSetting("onda_c", parseUiV2Mode(String(fd.get("ondaC"))), tx);
    if (fd.has("ondaCPreview")) await setAppSetting("onda_c_preview", parseUiV2Preview(String(fd.get("ondaCPreview"))).join(","), tx);
    if (fd.has("cvFirst")) await setAppSetting("cv_first", parseUiV2Mode(String(fd.get("cvFirst"))), tx);
    if (fd.has("aviAgent")) await setAppSetting("avi_agent", parseUiV2Mode(String(fd.get("aviAgent"))), tx);
    if (fd.has("aviAgentPreview")) await setAppSetting("avi_agent_preview", parseUiV2Preview(String(fd.get("aviAgentPreview"))).join(","), tx);
    if (fd.has("passwordAuth")) await setAppSetting("password_auth", parseUiV2Mode(String(fd.get("passwordAuth"))), tx);
    if (fd.has("cvFirstPreview")) await setAppSetting("cv_first_preview", parseUiV2Preview(String(fd.get("cvFirstPreview"))).join(","), tx);
    if (fd.has("cvFirstIpHour")) await setAppSetting("cv_first_ip_hour", String(parseCount(String(fd.get("cvFirstIpHour")), 5, 1, 100)), tx);
    if (fd.has("cvFirstDailyCap")) await setAppSetting("cv_first_daily_cap", String(parseCount(String(fd.get("cvFirstDailyCap")), 300, 0, 100000)), tx);
    if (fd.has("prepLetters")) await setAppSetting("prep_letters", parseUiV2Mode(String(fd.get("prepLetters"))), tx);
    if (fd.has("prepLettersPreview")) await setAppSetting("prep_letters_preview", parseUiV2Preview(String(fd.get("prepLettersPreview"))).join(","), tx);
    // Onda B (2026-12-13): new prices, no free week for new accounts, weekly job-detail limit, sale moments (off by default).
    if (fd.has("ondaB")) {
      const mode = parseUiV2Mode(String(fd.get("ondaB")));
      await setAppSetting("onda_b", mode, tx);
      // The cut-off for "new accounts" is the first time Onda B leaves "off"; it is never moved after that (only by hand).
      const since = await tx.appSetting.findUnique({ where: { key: "onda_b_since" } });
      if (mode !== "off" && !parseSince(since?.value)) await setAppSetting("onda_b_since", new Date().toISOString(), tx);
    }
    if (fd.has("ondaBPreview")) await setAppSetting("onda_b_preview", parseUiV2Preview(String(fd.get("ondaBPreview"))).join(","), tx);
    if (fd.has("ondaBSince")) {
      const raw = String(fd.get("ondaBSince")).trim();
      const d = parseSince(raw);
      // An empty field must not wipe the cut-off the "ondaB" branch above just set (2026-12-14: saving the form with the
      // field still empty left onda_b_since blank, so nobody kept the promised free week). Clearing only works with Onda B off.
      const ondaBOff = parseUiV2Mode(String(fd.get("ondaB") ?? "off")) === "off";
      if (d) await setAppSetting("onda_b_since", d.toISOString(), tx);
      else if (raw === "" && ondaBOff) await setAppSetting("onda_b_since", "", tx);
    }
    if (fd.has("ondaBForm")) {
      await setAppSetting("onda_b_anchor", fd.get("ondaBAnchor") === "on" ? "on" : "off", tx);
      await setAppSetting("onda_b_moments", ONDA_B_MOMENTS.filter((m) => fd.get(`ondaBMoment_${m}`) === "on").join(","), tx);
    }
    if (fd.has("freeJobDetailsWeek")) await setAppSetting("free_job_details_week", String(parseDetailsWeek(String(fd.get("freeJobDetailsWeek")))), tx);
    await recordAppAdminAudit(tx, access, { targetId: "app-settings", targetType: "SETTINGS", action: "CONFIGURE", reason: "APP_SETTINGS_UPDATE" });
    // QA 2026-12-07: one extra row per launch switch that moved, with its old and new value (the row above keeps its format).
    for (const c of changes) {
      await recordAppAdminAudit(tx, access, { targetId: "app-settings", targetType: "SETTINGS", action: "CONFIGURE", field: launchSwitchAuditField(c.key, c.from, c.to), reason: "PUBLIC_LAUNCH_SWITCH" });
    }
  });
  revalidatePath("/admin/app");
  if (publicChanged) {
    expirePublicLaunchCache();
    revalidatePublicSite();
  }
  // R4 (info) · the privacy page names the AI providers by the switch "ai_codex_consent": refresh it now, not in 5 min.
  revalidatePath("/[locale]/privacy", "page");
}

const INTAKE_SWITCHES = {
  support: { key: SUPPORT_PILOT_INTAKE_KEY, reason: "SUPPORT_INTAKE" },
  admissions: { key: APP_ADMISSIONS_KEY, reason: "APP_ADMISSIONS" },
} as const;
export type IntakeSwitch = keyof typeof INTAKE_SWITCHES;

/** The two pilot entry switches are independent: pausing support never closes App sign-up, and vice versa. */
export async function setIntakeSwitch(which: IntakeSwitch, mode: "open" | "pause") {
  const access = await requireAppAdmin("pilot:admin");
  if (!Object.hasOwn(INTAKE_SWITCHES, which) || (mode !== "open" && mode !== "pause")) return;
  const { key, reason } = INTAKE_SWITCHES[which];
  const wasOpen = which === "admissions" ? (await prisma.appSetting.findUnique({ where: { key }, select: { value: true } }).catch(() => null))?.value !== "false" : null;
  await prisma.$transaction(async (tx) => {
    await setAppSetting(key, mode === "open" ? "true" : "false", tx);
    await recordAppAdminAudit(tx, access, {
      targetId: "app-settings", targetType: "SETTINGS", action: "CONFIGURE",
      field: key, reason: `${reason}_${mode === "open" ? "OPEN" : "PAUSED"}`,
    });
    // Admissions are one of the public launch switches: same extra row as in saveAppSettings, only when the value moved.
    if (wasOpen !== null && wasOpen !== (mode === "open")) {
      await recordAppAdminAudit(tx, access, { targetId: "app-settings", targetType: "SETTINGS", action: "CONFIGURE", field: launchSwitchAuditField(APP_ADMISSIONS_KEY, wasOpen, mode === "open"), reason: "PUBLIC_LAUNCH_SWITCH" });
    }
  });
  revalidatePath("/admin/app");
  // Admissions are part of the public launch (publicLaunchLive): pausing them puts the waitlist back on the cached site pages.
  if (which === "admissions") {
    expirePublicLaunchCache();
    revalidatePublicSite();
  }
}

/** Weekly Market Match queue actions (APP-210). */
export async function weeklyAction(fd: FormData) {
  const access = await requireAppAdmin("pilot:admin");
  const id = fd.get("id");
  const op = fd.get("op");
  if (typeof id !== "string" || !id || (op !== "requeue" && op !== "deliver" && op !== "skip")) return;
  await appDb().$transaction(async (tx) => {
    const result = op === "requeue"
      ? await tx.weeklyMatch.updateMany({ where: { id, status: { in: ["FAILED", "SKIPPED", "CLAIMED"] } }, data: { status: "QUEUED", attempts: 0, leaseUntil: null, error: null } })
      : op === "deliver"
        ? await tx.weeklyMatch.updateMany({ where: { id, status: "READY", priority: { not: 1 } }, data: { priority: 1 } })
        : await tx.weeklyMatch.updateMany({ where: { id, status: { in: ["QUEUED", "FAILED"] } }, data: { status: "SKIPPED" } });
    if (result.count) await recordAppAdminAudit(tx, access, { targetId: id, targetType: "WEEKLY_MATCH", action: "QUEUE_CHANGE", reason: op.toUpperCase() });
  });
  await afterAuditedWrite();
  revalidatePath("/admin/app/weekly");
}

export async function clearJobReports(fd: FormData) {
  const access = await requireAppAdmin("pilot:admin");
  const ref = fd.get("ref");
  if (typeof ref !== "string" || !ref || ref.length > 191) return;
  await appDb().$transaction(async (tx) => {
    const result = await tx.jobReport.deleteMany({ where: { jobRef: ref } });
    if (result.count) await recordAppAdminAudit(tx, access, { targetId: ref, targetType: "JOB", action: "REPORT_CLEAR", reason: "JOB_REVIEWED" });
  });
  await afterAuditedWrite();
  revalidatePath("/admin/app/weekly");
}

export async function restoreFounderSeat(fd: FormData) {
  const access = await requireAppAdmin("accounts:manage");
  const id = fd.get("id");
  if (typeof id !== "string" || !id) return;
  const reason = fd.get("reason");
  if (typeof reason !== "string" || !Object.hasOwn(founderRestoreReasons, reason)) {
    redirect("/admin/app/pro-list?restore=reason_required");
  }
  const { restoreFounderReservation } = await import("@/lib/pro/waitlist");
  const result = await restoreFounderReservation(id, access.actor.email, reason, (tx, accountId) =>
    recordAppAdminAudit(tx, access, { targetId: accountId, action: "FOUNDER_RESTORE", field: "founderSeat", reason }),
  );
  await afterAuditedWrite();
  revalidatePath("/admin/app/pro-list");
  redirect(`/admin/app/pro-list?restore=${result}`);
}

/**
 * APP-555 "Juntar pendentes" (D1–D3), step 1: dry run. Lists the unconfirmed founder-list rows by group and flags the e-mails that
 * look wrong. The MX lookup runs here, and only on a server with FOUNDER_MX_CHECK=1 (productionResolver); nothing on the list changes.
 */
export async function previewFounderMerge() {
  const access = await requireAppAdmin("accounts:manage");
  const { previewMerge, productionResolver } = await import("@/lib/pro/merge-pending");
  await previewMerge(access.actor.email, productionResolver());
  revalidatePath("/admin/app/pro-list");
  redirect("/admin/app/pro-list?merge=preview#merge");
}

/** Step 2: applies the dry run the admin saw (clean rows only), audited. Nothing is e-mailed. */
export async function applyFounderMerge(fd: FormData) {
  const access = await requireAppAdmin("pilot:admin");
  const at = fd.get("previewAt");
  if (typeof at !== "string" || fd.get("confirm") !== "on") redirect("/admin/app/pro-list?merge=confirm_required#merge");
  const { applyMerge } = await import("@/lib/pro/merge-pending");
  const result = await applyMerge(at, (tx, summary) =>
    recordAppAdminAudit(tx, access, { targetId: "pro-waitlist", targetType: "FOUNDER_LIST", action: "FOUNDER_MERGE", field: summary.slice(0, 80), reason: "D2 merge pending sign-ups (owner 01/12)" }),
  );
  await afterAuditedWrite();
  revalidatePath("/admin/app/pro-list");
  if (result.state === "stale") redirect("/admin/app/pro-list?merge=stale#merge");
  redirect(`/admin/app/pro-list?merge=applied&g1=${result.group1}&g2=${result.group2}&list=${result.launchList}&skip=${result.skipped}#merge`);
}

/** Launch e-mail to the founder list, one batch per press (Pedro 2026-12-08: everyone on the list, in batches). Audited. */
export async function sendFounderLaunchBatch(fd: FormData) {
  const access = await requireAppAdmin("pilot:admin");
  if (fd.get("confirm") !== "on") redirect("/admin/app/pro-list?launch=confirm_required#launch");
  const { sendLaunchBatch } = await import("@/lib/pro/launch-mail");
  const r = await sendLaunchBatch(20);
  await prisma.$transaction((tx) =>
    recordAppAdminAudit(tx, access, { targetId: "pro-waitlist", targetType: "FOUNDER_LIST", action: "SERVICE_MESSAGE", field: `launch-mail sent=${r.sent} failed=${r.failed}`, reason: "Founder launch e-mail batch (owner 08/12)" }),
  );
  await afterAuditedWrite();
  revalidatePath("/admin/app/pro-list");
  redirect(`/admin/app/pro-list?launch=sent&ls=${r.sent}&lf=${r.failed}#launch`);
}

/** Launch e-mail to everyone left in one press (Pedro 2026-12-09): first batch now, the rest by the app-support cron. Audited. */
export async function sendFounderLaunchAll(fd: FormData) {
  const access = await requireAppAdmin("pilot:admin");
  if (fd.get("confirm") !== "on") redirect("/admin/app/pro-list?launch=confirm_required#launch");
  const { sendLaunchBatch, startLaunchDrain } = await import("@/lib/pro/launch-mail");
  await startLaunchDrain();
  const r = await sendLaunchBatch(20);
  await prisma.$transaction((tx) =>
    recordAppAdminAudit(tx, access, { targetId: "pro-waitlist", targetType: "FOUNDER_LIST", action: "SERVICE_MESSAGE", field: `launch-mail all: first sent=${r.sent} failed=${r.failed}, rest by cron`, reason: "Founder launch e-mail to everyone left (owner 09/12)" }),
  );
  await afterAuditedWrite();
  revalidatePath("/admin/app/pro-list");
  redirect(`/admin/app/pro-list?launch=all&ls=${r.sent}&lf=${r.failed}#launch`);
}

/**
 * App + Academy maintenance for the cutover or a rollback (pilot:admin, audited). The operator who turns it on gets a cookie
 * that lets this browser keep using the App, to check it before reopening; it stops working when the window changes.
 */
export async function setAppMaintenance(fd: FormData) {
  const access = await requireAppAdmin("pilot:admin");
  const { MAINTENANCE_KEY, BYPASS_COOKIE, bypassToken, resetMaintenanceCache } = await import("@/lib/app/maintenance");
  const { cookies } = await import("next/headers");
  const on = fd.get("mode") === "on";
  const minutes = Number(fd.get("minutes"));
  if (on && (!Number.isInteger(minutes) || minutes < 5 || minutes > 720)) redirect("/admin/app?tab=config&mx=invalid#maintenance");
  const value = on ? new Date(Date.now() + minutes * 60_000).toISOString() : "";
  await prisma.$transaction(async (tx) => {
    await tx.appSetting.upsert({ where: { key: MAINTENANCE_KEY }, create: { key: MAINTENANCE_KEY, value }, update: { value } });
    await recordAppAdminAudit(tx, access, { targetId: "app-settings", targetType: "SETTINGS", action: "CONFIGURE", reason: on ? "APP_MAINTENANCE_ON" : "APP_MAINTENANCE_OFF", field: on ? `${minutes} min` : undefined });
  });
  resetMaintenanceCache();
  const jar = await cookies();
  if (on) jar.set(BYPASS_COOKIE, bypassToken(value), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 12 * 3600 });
  else jar.delete(BYPASS_COOKIE);
  revalidatePath("/admin/app");
  redirect(`/admin/app?tab=config&mx=${on ? "on" : "off"}#maintenance`);
}

/**
 * Passagem para o Supabase (fase E): copy the App and Academy from MySQL and verify, or verify only. Production needs the App
 * already on Supabase, maintenance on and the typed confirmation (checked again inside cutoverCopy). Idempotent: rows already
 * copied are kept, a row that changed on either side stops the copy instead of overwriting it.
 */
export async function runCutoverCopy(fd: FormData) {
  const access = await requireAppAdmin("pilot:admin");
  const { cutoverCopy, CUTOVER_REPORT_KEY } = await import("@/lib/app/cutover-copy");
  const copy = fd.get("mode") === "copy";
  const result = await cutoverCopy({ copy, confirmation: String(fd.get("confirmation") ?? "").trim() });
  const value = JSON.stringify(result);
  await prisma.$transaction(async (tx) => {
    await tx.appSetting.upsert({ where: { key: CUTOVER_REPORT_KEY }, create: { key: CUTOVER_REPORT_KEY, value }, update: { value } });
    await recordAppAdminAudit(tx, access, {
      targetId: "app-settings", targetType: "SETTINGS", action: "CONFIGURE",
      reason: copy ? "APP_CUTOVER_COPY" : "APP_CUTOVER_VERIFY",
      field: result.error ? "error" : `${result.target}: ${result.differences} differences`,
    });
  });
  revalidatePath("/admin/app");
  redirect("/admin/app?tab=config&cutover=1#cutover");
}

/** "Your match with this job" card + popup line (switch job_match_card, off by default). pilot:admin only, audited. */
export async function setJobMatchSwitch(fd: FormData) {
  const access = await requireAppAdmin("pilot:admin");
  const { JOB_MATCH_KEY, forgetJobMatchSetting } = await import("@/lib/job-match/settings");
  const value = fd.get("on") === "true" ? "true" : "false";
  await prisma.$transaction(async (tx) => {
    await tx.appSetting.upsert({ where: { key: JOB_MATCH_KEY }, create: { key: JOB_MATCH_KEY, value }, update: { value } });
    await recordAppAdminAudit(tx, access, { targetId: "app-settings", targetType: "SETTINGS", action: "CONFIGURE", reason: "JOB_MATCH_SWITCH", field: `${JOB_MATCH_KEY}=${value}` });
  });
  forgetJobMatchSetting();
  revalidatePath("/admin/app");
  redirect("/admin/app?tab=jobs#job-match");
}

/** Worldwide + Tech & Startups role pages out of Google (plan 2026-12-14, phase 1). pilot:admin only, audited. */
export async function setRoleNoindexSwitch(fd: FormData) {
  const access = await requireAppAdmin("pilot:admin");
  const { ROLE_NOINDEX_KEY, forgetRoleNoindexSetting } = await import("@/lib/role-pages-noindex");
  const value = fd.get("on") === "true" ? "true" : "false";
  await prisma.$transaction(async (tx) => {
    await tx.appSetting.upsert({ where: { key: ROLE_NOINDEX_KEY }, create: { key: ROLE_NOINDEX_KEY, value }, update: { value } });
    await recordAppAdminAudit(tx, access, { targetId: "app-settings", targetType: "SETTINGS", action: "CONFIGURE", reason: "ROLE_NOINDEX_SWITCH", field: `${ROLE_NOINDEX_KEY}=${value}` });
  });
  forgetRoleNoindexSetting();
  revalidatePath("/admin/app");
  redirect("/admin/app?tab=jobs#role-noindex");
}

/** Switch apply_via_app (plan noindex Worldwide/Tech, phase 2): role pages apply through the SOJI App. pilot:admin only, audited. */
export async function setApplyViaAppSwitch(fd: FormData) {
  const access = await requireAppAdmin("pilot:admin");
  const { APPLY_VIA_APP_KEY, forgetApplyViaAppSetting } = await import("@/lib/apply-via-app");
  const value = fd.get("on") === "true" ? "true" : "false";
  await prisma.$transaction(async (tx) => {
    await tx.appSetting.upsert({ where: { key: APPLY_VIA_APP_KEY }, create: { key: APPLY_VIA_APP_KEY, value }, update: { value } });
    await recordAppAdminAudit(tx, access, { targetId: "app-settings", targetType: "SETTINGS", action: "CONFIGURE", reason: "APPLY_VIA_APP_SWITCH", field: `${APPLY_VIA_APP_KEY}=${value}` });
  });
  forgetApplyViaAppSetting();
  revalidatePath("/admin/app");
  redirect("/admin/app?tab=jobs#apply-via-app");
}

/** Tech & Startups switches (section public; soft weekly counter). pilot:admin only, audited. */
export async function setTechJobsSwitch(fd: FormData) {
  const access = await requireAppAdmin("pilot:admin");
  const { TECH_PUBLIC_KEY, TECH_LIMIT_KEY } = await import("@/lib/tech-jobs/settings");
  const key = fd.get("key") === "limit" ? TECH_LIMIT_KEY : TECH_PUBLIC_KEY;
  const value = fd.get("on") === "true" ? "true" : "false";
  await prisma.$transaction(async (tx) => {
    await tx.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
    await recordAppAdminAudit(tx, access, { targetId: "app-settings", targetType: "SETTINGS", action: "CONFIGURE", reason: "TECH_JOBS_SWITCH", field: `${key}=${value}` });
  });
  revalidatePath("/admin/app");
  redirect("/admin/app?tab=jobs#tech-jobs");
}
