// Local end-to-end check of the founder window (spec 2026-11-19 A17). Writes only to the local DB and .mail-outbox/.
process.env.SMTP_HOST = "";
process.env.MAIL_TRANSPORT = "";
process.env.TRANSACTIONAL_PROVIDER = "";
import { prisma } from "../src/lib/prisma";
import { sendTrialNotices } from "../src/lib/app/trial-notices";
import { groupPriceFor, seatsGiven } from "../src/lib/pro/waitlist";
import { placeFor } from "../src/lib/pro/waves";
import { providerFromEnv } from "../src/lib/mail/transactional";

const DAY = 86_400_000;
const T0 = new Date(Date.now() + 2 * DAY + 60_000); // trial ends in 2 days + 1 min
const emails = ["fw-founder@example.test", "fw-normal@example.test"];

async function main() {
  if (providerFromEnv() !== "dev") throw new Error("refusing: mail provider is not dev");
  await cleanup();
  const place = placeFor((await seatsGiven()) + 1)!;
  const [f, n] = await Promise.all(emails.map((email) => prisma.academyLearner.create({ data: { email, name: "FW test", locale: email.includes("founder") ? "pt" : "en", plan: "TRIAL", trialEndsAt: T0, trialUsedAt: new Date(T0.getTime() - 7 * DAY) } })));
  await prisma.proWaitlist.create({ data: { email: emails[0]!, locale: "pt", tokenHash: "e2e".padEnd(64, "0"), tokenAt: new Date(), consentAt: new Date(), confirmedAt: new Date(), wave: place.wave, seat: place.seat, source: "app" } });
  const steps: [string, number][] = [["-2d", 0], ["day7", 2 * DAY], ["day8", 3 * DAY], ["day9", 4 * DAY], ["day10", 5 * DAY], ["day10+10min", 5 * DAY + 600_000]];
  for (const [label, offset] of steps) {
    const now = new Date(Date.now() + offset + 120_000);
    const s = await sendTrialNotices(now);
    const price = await groupPriceFor(f!, now, true);
    console.log(label.padEnd(12), JSON.stringify(s), "founder price", price.price.month, price.forfeited ? "(forfeited)" : "");
  }
  const rows = await prisma.trialNotice.findMany({ where: { accountId: { in: [f!.id, n!.id] } }, orderBy: { createdAt: "asc" }, select: { accountId: true, kind: true, sentAt: true, skippedAt: true } });
  console.log(rows.map((r) => `${r.accountId === f!.id ? "founder" : "normal"}:${r.kind}:${r.sentAt ? "sent" : r.skippedAt ? "skipped" : "?"}`).join("\n"));
  const w = await prisma.proWaitlist.findUnique({ where: { email: emails[0]! }, select: { forfeitedAt: true, wave: true, seat: true } });
  console.log("waitlist row:", JSON.stringify(w), "seatsGiven", await seatsGiven());
  await cleanup();
}

async function cleanup() {
  const accs = await prisma.academyLearner.findMany({ where: { email: { in: emails } }, select: { id: true } });
  // TrialNotice is new: every local row comes from this script (other local TRIAL accounts get skipped rows too).
  await prisma.trialNotice.deleteMany({});
  await prisma.emailLog.deleteMany({ where: { to: { in: emails } } });
  await prisma.academyLearner.deleteMany({ where: { email: { in: emails } } });
  await prisma.proWaitlist.deleteMany({ where: { email: { in: emails } } });
}

main()
  .catch(async (e) => {
    console.error(e);
    await cleanup().catch(() => {});
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
