"use server";

import { revalidatePath } from "next/cache";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { recordAppAdminAudit, requireMysqlAppAdminWrites } from "@/lib/admin/app-audit";
import { accountTransaction } from "@/lib/app/account-transaction";

function accountTarget(fd: FormData) {
  const id = fd.get("id");
  return typeof id === "string" && id.length > 0 && id.length <= 191 ? id : null;
}

export async function editSubscriber(fd: FormData) {
  const access = await requireAppAdmin("accounts:manage");
  requireMysqlAppAdminWrites();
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
  revalidatePath(`/admin/app/${id}`);
}

/** Record a credit locally. Issuing an actual Stripe coupon belongs to APP-121. */
export async function giveCredit(fd: FormData) {
  const access = await requireAppAdmin("billing:write");
  requireMysqlAppAdminWrites();
  const id = accountTarget(fd);
  const months = Number(fd.get("months"));
  const note = String(fd.get("note") ?? "").slice(0, 200);
  if (!id || !Number.isInteger(months) || months < 1 || months > 12) return;
  await accountTransaction(id, async (tx) => {
    await tx.academyLearner.update({ where: { id }, data: { creditMonths: { increment: months } } });
    await tx.subEvent.create({ data: { accountId: id, type: "CREDIT", meta: { months, note, by: access.actor.email } } });
    await recordAppAdminAudit(tx, access, { targetId: id, action: "CREDIT", field: `${months} months`, reason: "SUBSCRIPTION_CREDIT" });
  });
  revalidatePath(`/admin/app/${id}`);
}

export async function forceDowngrade(fd: FormData) {
  const access = await requireAppAdmin("accounts:manage");
  requireMysqlAppAdminWrites();
  const id = accountTarget(fd);
  if (!id) return;
  await accountTransaction(id, async (tx) => {
    const acc = await tx.academyLearner.findUniqueOrThrow({ where: { id }, select: { stripeSubId: true, checkoutRef: true, plan: true } });
    if (acc.stripeSubId || acc.checkoutRef || acc.plan === "FREE") return;
    await tx.academyLearner.update({ where: { id }, data: { plan: "FREE", trialEndsAt: null, currentPeriodEnd: null } });
    await tx.subEvent.create({ data: { accountId: id, type: "ENDED", meta: { forcedBy: access.actor.email, from: acc.plan } } });
    await recordAppAdminAudit(tx, access, { targetId: id, action: "DOWNGRADE", field: "plan", reason: "MANUAL_DOWNGRADE" });
  });
  revalidatePath(`/admin/app/${id}`);
}

/** Legacy internal test access. The customer-facing PRO grant belongs to APP-136. */
export async function grantTestPlan(fd: FormData) {
  const access = await requireAppAdmin("accounts:manage");
  requireMysqlAppAdminWrites();
  const id = accountTarget(fd);
  if (!id) return;
  await accountTransaction(id, async (tx) => {
    const acc = await tx.academyLearner.findUniqueOrThrow({ where: { id }, select: { stripeSubId: true, checkoutRef: true, plan: true } });
    if (acc.stripeSubId || acc.checkoutRef) return;
    const end = new Date(Date.now() + 30 * 86_400_000);
    await tx.academyLearner.update({ where: { id }, data: { plan: "ACTIVE", currentPeriodEnd: end } });
    await tx.subEvent.create({ data: { accountId: id, type: "CREDIT", meta: { testPlan: true, from: acc.plan, until: end.toISOString(), by: access.actor.email } } });
    await recordAppAdminAudit(tx, access, { targetId: id, action: "TEST_ACCESS", field: "plan", reason: "INTERNAL_TEST" });
  });
  revalidatePath(`/admin/app/${id}`);
}
