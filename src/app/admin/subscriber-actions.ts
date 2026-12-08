"use server";

import { revalidatePath } from "next/cache";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { afterAuditedWrite, recordAppAdminAudit } from "@/lib/admin/app-audit";
import { redirect } from "next/navigation";
import { z } from "zod";
import { accountTransaction } from "@/lib/app/account-transaction";
import {
  endGrant, grantConflict, grantTransaction, lockGrantAccount, pendingOffer, seatAvailable, writeGrant, type GrantConflict,
} from "@/lib/app/pro-grant";

function accountTarget(fd: FormData) {
  const id = fd.get("id");
  return typeof id === "string" && id.length > 0 && id.length <= 191 ? id : null;
}

export async function editSubscriber(fd: FormData) {
  const access = await requireAppAdmin("accounts:manage");
  const id = accountTarget(fd);
  if (!id) return;
  const name = String(fd.get("name") ?? "").trim().slice(0, 120);
  const headline = fd.get("headline");
  await accountTransaction(id, async (tx) => {
    const acc = await tx.academyLearner.findUniqueOrThrow({ where: { id }, select: { name: true } });
    if (name && name !== acc.name) {
      await tx.academyLearner.update({ where: { id }, data: { name } });
      await recordAppAdminAudit(tx, access, { targetId: id, action: "EDIT", field: "name", reason: "ACCOUNT_CORRECTION" });
    }
    if (typeof headline === "string") {
      const value = headline.trim().slice(0, 160) || null;
      const prof = await tx.proProfile.findUnique({ where: { accountId: id }, select: { headline: true } });
      if (prof && prof.headline !== value) {
        await tx.proProfile.update({ where: { accountId: id }, data: { headline: value } });
        await recordAppAdminAudit(tx, access, { targetId: id, action: "EDIT", field: "profile.headline", reason: "ACCOUNT_CORRECTION" });
      }
    }
  });
  await afterAuditedWrite();
  revalidatePath(`/admin/app/${id}`);
}

/** Record a credit locally. Issuing an actual Stripe coupon belongs to APP-121. */
export async function giveCredit(fd: FormData) {
  const access = await requireAppAdmin("billing:write");
  const id = accountTarget(fd);
  const months = Number(fd.get("months"));
  const note = String(fd.get("note") ?? "").slice(0, 200);
  if (!id || !Number.isInteger(months) || months < 1 || months > 12) return;
  await accountTransaction(id, async (tx) => {
    await tx.academyLearner.update({ where: { id }, data: { creditMonths: { increment: months } } });
    await tx.subEvent.create({ data: { accountId: id, type: "CREDIT", meta: { months, note, by: access.actor.email } } });
    await recordAppAdminAudit(tx, access, { targetId: id, action: "CREDIT", field: `${months} months`, reason: "SUBSCRIPTION_CREDIT" });
  });
  await afterAuditedWrite();
  revalidatePath(`/admin/app/${id}`);
}

export async function forceDowngrade(fd: FormData) {
  const access = await requireAppAdmin("accounts:manage");
  const id = accountTarget(fd);
  if (!id) return;
  await accountTransaction(id, async (tx) => {
    const acc = await tx.academyLearner.findUniqueOrThrow({ where: { id }, select: { stripeSubId: true, checkoutRef: true, plan: true } });
    if (acc.stripeSubId || acc.checkoutRef || acc.plan === "FREE") return;
    await tx.academyLearner.update({ where: { id }, data: { plan: "FREE", trialEndsAt: null, currentPeriodEnd: null } });
    await tx.subEvent.create({ data: { accountId: id, type: "ENDED", meta: { forcedBy: access.actor.email, from: acc.plan } } });
    await recordAppAdminAudit(tx, access, { targetId: id, action: "DOWNGRADE", field: "plan", reason: "MANUAL_DOWNGRADE" });
  });
  await afterAuditedWrite();
  revalidatePath(`/admin/app/${id}`);
}

const grantText = z.string().trim().min(3).max(200);
const ticketText = z.string().trim().max(191).optional().transform((v) => v || null);
type GrantOutcome = "granted" | "granted_already" | "revoked" | "full" | "invalid" | "none" | Exclude<GrantConflict, "granted">;
const refused = (c: GrantConflict) => (c === "granted" ? "granted_already" : c);

function done(id: string, outcome: GrantOutcome): never {
  revalidatePath(`/admin/app/${id}`);
  redirect(`/admin/app/${encodeURIComponent(id)}?pro=${outcome}#pro`);
}

/**
 * Offer PRO for 30 days (APP-136). Separate from Stripe: no plan change, no invoice, not a paying account.
 * Under the admission lock: eligibility, no stacking, no pending invitation offer, and the seat cap.
 */
export async function grantPro(fd: FormData) {
  const access = await requireAppAdmin("accounts:manage");
  const id = accountTarget(fd);
  if (!id) return;
  const reason = grantText.safeParse(fd.get("reason"));
  const ticket = ticketText.safeParse(fd.get("ticket") ?? undefined);
  if (!reason.success || !ticket.success) done(id, "invalid");
  const outcome = await grantTransaction(async (tx, now): Promise<GrantOutcome> => {
    const free = await seatAvailable(tx, now, id);
    const account = await lockGrantAccount(tx, id);
    const conflict = grantConflict(account, now);
    if (conflict) return refused(conflict);
    if (await pendingOffer(tx, account!.email, now)) return "offered";
    if (!free) return "full";
    const grant = await writeGrant(tx, { accountId: id, origin: "ADMIN", reason: reason.data!, ticketRef: ticket.data, grantedBy: access.actor.email, now });
    await recordAppAdminAudit(tx, access, { targetId: id, action: "PRO_GRANT", field: `until ${grant.endsAt.toISOString().slice(0, 16)}Z`, reason: "PRO_OFFERED" });
    return "granted";
  });
  await afterAuditedWrite();
  done(id, outcome);
}

/** End the offered PRO now, with a mandatory reason. Data stays readable as after any paid period. */
export async function revokePro(fd: FormData) {
  const access = await requireAppAdmin("accounts:manage");
  const id = accountTarget(fd);
  if (!id) return;
  const reason = grantText.safeParse(fd.get("reason"));
  if (!reason.success) done(id, "invalid");
  const outcome = await grantTransaction(async (tx, now): Promise<GrantOutcome> => {
    if (!(await lockGrantAccount(tx, id))) return "none";
    const ended = await endGrant(tx, id, access.actor.email, reason.data!, now);
    if (!ended) return "none";
    await recordAppAdminAudit(tx, access, { targetId: id, action: "PRO_REVOKE", field: "access:ended", reason: "PRO_REVOKED" });
    return "revoked";
  });
  await afterAuditedWrite();
  done(id, outcome);
}

/**
 * Internal test access. It used to write plan ACTIVE without Stripe, which counted as a paying account; it is now an
 * offered grant with origin TEST (APP-122 §5: the test access keeps its internal nature and the file shows the origin).
 * Internal, so it may go to an unverified test account and does not wait for a free seat; it still holds one while it runs.
 */
export async function grantTestPlan(fd: FormData) {
  const access = await requireAppAdmin("accounts:manage");
  const id = accountTarget(fd);
  if (!id) return;
  const outcome = await grantTransaction(async (tx, now): Promise<GrantOutcome> => {
    await seatAvailable(tx, now, id);
    const account = await lockGrantAccount(tx, id);
    const conflict = grantConflict(account, now, { requireVerified: false });
    if (conflict) return refused(conflict);
    await writeGrant(tx, { accountId: id, origin: "TEST", reason: "INTERNAL_TEST", grantedBy: access.actor.email, now });
    await recordAppAdminAudit(tx, access, { targetId: id, action: "TEST_ACCESS", field: "pro:test", reason: "INTERNAL_TEST" });
    return "granted";
  });
  await afterAuditedWrite();
  done(id, outcome);
}

/** Pedro 2026-11-25: old test-plan accounts (ACTIVE without Stripe) become offered PRO with origin TEST. Audited per account. */
export async function convertLegacyTestPlansAction() {
  const access = await requireAppAdmin("pilot:admin");
  const { convertLegacyTestPlans } = await import("@/lib/app/pro-grant");
  const result = await convertLegacyTestPlans(access.actor.email, (tx, accountId, endsAt) =>
    recordAppAdminAudit(tx, access, { targetId: accountId, action: "TEST_ACCESS", reason: "LEGACY_TEST_PLAN_CONVERTED", field: `until ${endsAt.toISOString().slice(0, 16)}Z` }));
  await afterAuditedWrite();
  revalidatePath("/admin/app");
  redirect(`/admin/app?tab=config&legacy=${result.converted}#legacy-test-plans`);
}
