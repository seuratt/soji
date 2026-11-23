"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { founderRestoreReasons, afterAuditedWrite, recordAppAdminAudit } from "@/lib/admin/app-audit";
import { appDb } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { setAppSetting, APP_ADMISSIONS_KEY, SUPPORT_PILOT_INTAKE_KEY, type AppSettingKey } from "@/lib/app/settings";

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
  } satisfies Partial<Record<AppSettingKey, string>>;
  await prisma.$transaction(async (tx) => {
    for (const [key, field] of Object.entries(switches)) {
      await setAppSetting(key as keyof typeof switches, fd.get(field) === "on" ? "true" : "false", tx);
    }
    const plusCap = Number(fd.get("plusCapacity"));
    if (Number.isInteger(plusCap) && plusCap >= 0 && plusCap <= 1000) await setAppSetting("app_plus_capacity", String(plusCap), tx);
    const cap = Number(fd.get("seatCap"));
    if (Number.isInteger(cap) && cap >= 0 && cap <= 100_000) await setAppSetting("app_seat_cap", String(cap), tx);
    await setAppSetting("pro_early_days", "0", tx);
    await recordAppAdminAudit(tx, access, { targetId: "app-settings", targetType: "SETTINGS", action: "CONFIGURE", reason: "APP_SETTINGS_UPDATE" });
  });
  revalidatePath("/admin/app");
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
  await prisma.$transaction(async (tx) => {
    await setAppSetting(key, mode === "open" ? "true" : "false", tx);
    await recordAppAdminAudit(tx, access, {
      targetId: "app-settings", targetType: "SETTINGS", action: "CONFIGURE",
      field: key, reason: `${reason}_${mode === "open" ? "OPEN" : "PAUSED"}`,
    });
  });
  revalidatePath("/admin/app");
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
