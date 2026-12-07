import { appDb } from "./db";
import { addExtension, settleCycle, stalePending, voidExtension, type ExtStripe } from "./subscription-extensions";

/**
 * APP-555 r3 round 3 · daily pass over renewal-date extensions left PENDING for more than an hour (a webhook whose retries ran
 * out, an invite whose retry never came). Each one is re-driven through the same two-phase path (same row, same key, re-attached
 * to the current cycle when a renewal happened meanwhile), or made VOID when it cannot be resolved:
 *   - the subscription is gone or canceled;
 *   - INVITE: the invite was finally rejected or voided (its days or month were not earned);
 *   - BONUS: the founder row no longer qualifies (released seat).
 * VOID rows never count for the renewal date, the labels or the MRR.
 */
const DEAD = new Set(["canceled", "incomplete_expired"]);

export async function reconcilePendingExtensions(stripe: ExtStripe | null, now = new Date()) {
  const out = { checked: 0, applied: 0, voided: 0, failed: 0 };
  if (!stripe) return out;
  const rows = await stalePending(now);
  const touched = new Map<string, Date>();
  // Rejected invites and released seats first, so a re-driven row never counts days that are about to be voided.
  for (const row of rows) {
    if (row.kind === "INVITE") {
      // R4-M2: only invites given as renewal days, or held back after a Stripe error, are re-driven. Anything else (rejected,
      // held by the monthly limit, still pending) is not earned now: VOID (it counts again if the invite is rewarded later).
      // Invites 2026-12-07: a month earned under the new rule (REWARDED with `months`, not voided) is re-driven too.
      const ref = await appDb().proReferral.findUnique({ where: { id: row.ref }, select: { status: true, reason: true, months: true, voidedAt: true } });
      if (ref && ((ref.status === "REWARDED" && (ref.reason === "renewal" || (!!ref.months && !ref.voidedAt))) || (ref.status === "DEFERRED" && ref.reason === "stripe_error"))) continue;
    } else {
      const seat = await appDb().proWaitlist.findUnique({ where: { id: row.ref }, select: { forfeitedAt: true } });
      if (seat && !seat.forfeitedAt) continue;
    }
    await voidExtension(row.id);
    (row as { voided?: boolean }).voided = true;
    touched.set(row.subscriptionId, row.paidEnd);
    out.checked++;
    out.voided++;
  }
  for (const row of rows) {
    if ((row as { voided?: boolean }).voided) continue;
    out.checked++;
    try {
      const sub = await stripe.subscriptions.retrieve(row.subscriptionId).catch((e: { statusCode?: number; code?: string }) => {
        if (e?.statusCode === 404 || e?.code === "resource_missing") return null;
        throw e;
      });
      if (!sub || DEAD.has(String(sub.status))) {
        await voidExtension(row.id);
        out.voided++;
        continue;
      }
      if (row.kind === "INVITE") {
        const done = await addExtension(stripe, { id: row.subscriptionId, accountId: row.accountId }, { kind: "INVITE", ref: row.ref, seconds: () => row.seconds }, now);
        const days = Math.round(row.seconds / 86_400);
        // Already rewarded: keep its original rewardedAt. Held back after a Stripe error: rewarded now.
        await appDb().proReferral.updateMany({ where: { id: row.ref, status: "REWARDED", reason: "renewal" }, data: { days, renewalTargetAt: new Date(done.target * 1000) } });
        // Invites 2026-12-07: a month whose Stripe answer was lost is applied now (the kept month leaves the "kept" count).
        await appDb().proReferral.updateMany({ where: { id: row.ref, status: "REWARDED", months: { gt: 0 }, appliedAt: null }, data: { appliedAt: now, renewalTargetAt: new Date(done.target * 1000) } });
        await appDb().proReferral.updateMany({
          where: { id: row.ref, status: "DEFERRED", reason: "stripe_error" },
          data: { status: "REWARDED", reason: "renewal", rewardedAt: now, days, renewalTargetAt: new Date(done.target * 1000) },
        });
      } else {
        const seat = await appDb().proWaitlist.findUnique({ where: { id: row.ref }, select: { forfeitedAt: true, bonusPaidUntil: true } });
        if (!seat || seat.forfeitedAt) {
          await voidExtension(row.id);
          out.voided++;
          continue;
        }
        const items = (sub as { items?: { data?: { price?: { recurring?: { interval?: string } } }[] } }).items;
        const paidUntil = seat.bonusPaidUntil ? Math.floor(seat.bonusPaidUntil.getTime() / 1000) : Math.floor(row.paidEnd.getTime() / 1000);
        // Same metadata as the webhook sent, so the keyed request is the same body.
        const metadata = { founderBonus: items?.data?.[0]?.price?.recurring?.interval === "month" ? "month" : "year", founderBonusPaidUntil: String(paidUntil) };
        await addExtension(stripe, { id: row.subscriptionId, accountId: row.accountId }, { kind: "BONUS", ref: row.ref, seconds: () => row.seconds, metadata }, now);
        await appDb().proWaitlist.updateMany({ where: { id: row.ref, bonusAppliedAt: null }, data: { bonusAppliedAt: now, bonusPaidUntil: new Date(paidUntil * 1000) } });
      }
      out.applied++;
    } catch (e) {
      out.failed++;
      console.error("[app] extension reconcile", row.id, e instanceof Error ? e.message : e);
    }
  }
  // A voided row may have been counted by an earlier write: settle those cycles (down only by what the void explains).
  for (const [subId, paidEnd] of touched) await settleCycle(stripe, subId, paidEnd).catch(() => undefined);
  return out;
}
