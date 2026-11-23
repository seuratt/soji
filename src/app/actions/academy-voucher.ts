"use server";

import { redirect } from "next/navigation";
import { appDb, usingAppPostgres } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { transition } from "@/lib/cv/events";
import { parsePrefs } from "@/lib/cv/prefs";
import { sendNewRequestNotice } from "@/lib/cv/emails";
import { createRateLimiter } from "@/lib/rate-limit";
import { academyLocale, academyPath } from "@/lib/academy/locale";
import { senderIp } from "@/lib/academy/session";

export type VoucherState = { error?: "invalid" | "email" | "used" | "expired" | "needs_prefs" | "not_buyable" | "rate_limited" | "generic" };

const limit = createRateLimiter({ limit: 10, windowMs: 3_600_000, globalLimit: 500 });
const DAY = 86_400_000;

/**
 * Pays a CV review with a course voucher: no Stripe, amount 0. All checks are on the server: the code exists, is unused, not expired,
 * not revoked, belongs to a learner who has not been refunded, and that learner's e-mail is the one on this request.
 * The voucher is claimed first (a single conditional update), so two clicks cannot use it twice; if the request cannot move to "paid"
 * the claim is undone.
 */
export async function redeemCvVoucher(token: string, _prev: VoucherState, fd: FormData): Promise<VoucherState> {
  if (!/^[a-f0-9]{48}$/.test(token)) return { error: "not_buyable" };
  if (!limit.check(await senderIp()).ok) return { error: "rate_limited" };
  const code = String(fd.get("code") ?? "").trim().toUpperCase().replace(/\s+/g, "");
  if (!/^ACAD-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code)) return { error: "invalid" };

  const review = await prisma.cvReview.findUnique({ where: { token } });
  if (!review || review.paidAt || !review.extractedText || !["FREE_READY", "DELIVERED_FREE_AI"].includes(review.status)) return { error: "not_buyable" };
  const voucher = await prisma.cvVoucher.findUnique({ where: { code }, include: { learner: true } });
  if (!voucher || voucher.revokedAt) return { error: "invalid" };
  const learner = usingAppPostgres() ?
    await appDb().academyLearner.findUnique({ where: { id: voucher.learnerId } }) : voucher.learner;
  if (!learner || learner.deletedAt || learner.refundedAt || !learner.paidAt) return { error: "invalid" };
  if (voucher.usedAt) return { error: "used" };
  if (voucher.expiresAt.getTime() < Date.now()) return { error: "expired" };
  if (learner.email.toLowerCase() !== review.email.toLowerCase()) return { error: "email" };
  const level: 1 | 2 = voucher.level === 2 ? 2 : 1;
  if (level === 2 && !parsePrefs(review.prefs as Record<string, unknown> | null)) return { error: "needs_prefs" };

  const claimed = await prisma.cvVoucher.updateMany({ where: { id: voucher.id, usedAt: null, revokedAt: null }, data: { usedAt: new Date(), usedByReviewId: review.id } });
  if (claimed.count !== 1) return { error: "used" };
  const now = new Date();
  const moved = await transition(review.id, ["FREE_READY", "DELIVERED_FREE_AI"], "QUEUED_PAID", `voucher:${voucher.id}`, {
    paidAt: now, amountCents: 0, currency: "eur", tier: level, priority: 10, purgeAfter: new Date(now.getTime() + 14 * DAY),
  });
  if (!moved) {
    await prisma.cvVoucher.updateMany({ where: { id: voucher.id }, data: { usedAt: null, usedByReviewId: null } });
    return { error: "not_buyable" };
  }
  if (level === 2) void import("@/lib/cv/pack").then((m) => m.buildPack(review.id)).catch(() => {});
  await sendNewRequestNotice({ id: review.id, targetField: review.targetField, reportLocale: review.reportLocale }).catch(() => {});
  redirect(academyPath(academyLocale(review.reportLocale), `/cv-review/r/${review.token}?paid=1`));
}
