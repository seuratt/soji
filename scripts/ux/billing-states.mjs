#!/usr/bin/env node
/**
 * Local helper for the Plano v2 captures (APP-531): puts the free test account (academy.test) in one plan state and takes
 * it away again. LOCAL database only (refuses anything else). Never touches Stripe, switches or e-mails.
 *
 *   node scripts/ux/billing-states.mjs up expired|pastdue|canceled|active
 *   node scripts/ux/billing-states.mjs down        # restores the exact old values
 *
 *   expired   trialUsedAt 8 days ago, trialEndsAt 1 day ago (read-only after the free week)
 *   pastdue   plan PAST_DUE, current period ends in 10 days
 *   canceled  plan CANCELED_UNTIL_END, ends in 20 days
 *   active    plan ACTIVE, renews in 30 days, plus a confirmed BillingState row (19 € monthly, last invoice paid)
 *
 * Not seedable without changing app switches (so not done): trial places full / waiting list — covered by billing-v2.test.ts.
 * What `up` changed is kept in scripts/ux/.billing-state.json (git-ignored) so `down` restores it.
 */
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import prismaPkg from "@prisma/client";

const { PrismaClient } = prismaPkg;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
dotenv.config({ path: path.join(ROOT, ".env"), quiet: true });
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) {
  console.error("Refusing: DATABASE_URL is not a local database.");
  process.exit(1);
}

const STATE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".billing-state.json");
const [cmd, which] = process.argv.slice(2);
const DAY = 86_400_000;
const db = new PrismaClient();
const FIELDS = { id: true, plan: true, trialUsedAt: true, trialEndsAt: true, currentPeriodEnd: true };

try {
  if (cmd === "up") {
    if (existsSync(STATE)) throw new Error("a previous `up` is still active: run `down` first");
    const a = await db.academyLearner.findFirst({ where: { email: "academy.test@example.test" }, select: FIELDS });
    if (!a) throw new Error("free test account not found");
    const hadState = !!(await db.billingState.findUnique({ where: { accountId: a.id } }));
    const now = Date.now();
    const data =
      which === "expired" ? { trialUsedAt: new Date(now - 8 * DAY), trialEndsAt: new Date(now - DAY) }
      : which === "pastdue" ? { plan: "PAST_DUE", currentPeriodEnd: new Date(now + 10 * DAY) }
      : which === "canceled" ? { plan: "CANCELED_UNTIL_END", currentPeriodEnd: new Date(now + 20 * DAY) }
      : which === "active" ? { plan: "ACTIVE", currentPeriodEnd: new Date(now + 30 * DAY) }
      : null;
    if (!data) throw new Error("state must be expired, pastdue, canceled or active");
    if (which === "active" && hadState) throw new Error("the free account already has a BillingState row; refusing to overwrite it");
    writeFileSync(STATE, JSON.stringify({ which, account: { ...a, trialUsedAt: a.trialUsedAt?.toISOString() ?? null, trialEndsAt: a.trialEndsAt?.toISOString() ?? null, currentPeriodEnd: a.currentPeriodEnd?.toISOString() ?? null }, createdState: which === "active" }));
    await db.academyLearner.update({ where: { id: a.id }, data });
    if (which === "active") {
      await db.billingState.create({
        data: {
          accountId: a.id, status: "active", cadence: "MONTHLY", amountCents: 1900, currency: "EUR",
          periodStart: new Date(now), periodEnd: new Date(now + 30 * DAY), cancelAtPeriodEnd: false,
          invoiceKind: "PAID", invoiceStatus: "paid", invoiceAmountCents: 1900, invoiceCurrency: "EUR", invoiceAt: new Date(now - DAY),
          syncState: "CONFIRMED", syncedAt: new Date(now),
        },
      });
    }
    console.log(`up: free account in state "${which}".`);
  } else if (cmd === "down") {
    if (!existsSync(STATE)) {
      console.log("nothing to restore.");
    } else {
      const s = JSON.parse(readFileSync(STATE, "utf8"));
      const a = s.account;
      await db.academyLearner.update({
        where: { id: a.id },
        data: { plan: a.plan, trialUsedAt: a.trialUsedAt ? new Date(a.trialUsedAt) : null, trialEndsAt: a.trialEndsAt ? new Date(a.trialEndsAt) : null, currentPeriodEnd: a.currentPeriodEnd ? new Date(a.currentPeriodEnd) : null },
      });
      if (s.createdState) await db.billingState.deleteMany({ where: { accountId: a.id } });
      unlinkSync(STATE);
      console.log("down: free account restored.");
    }
  } else {
    console.error("Usage: node scripts/ux/billing-states.mjs up expired|pastdue|canceled|active | down");
    process.exitCode = 1;
  }
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
