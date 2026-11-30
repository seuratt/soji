-- APP-552 · "Candidatar" flow (mirror of prisma/migrations/20261130180000_apply_flow). Additive, nullable.
ALTER TABLE "ProApplication" ADD COLUMN IF NOT EXISTS "listingOpenedAt" TIMESTAMPTZ(3);
ALTER TABLE "ProApplication" ADD COLUMN IF NOT EXISTS "applyAskedAt" TIMESTAMPTZ(3);
ALTER TABLE "ProApplication" ADD COLUMN IF NOT EXISTS "applyLaterAt" TIMESTAMPTZ(3);
ALTER TABLE "ProApplication" ADD COLUMN IF NOT EXISTS "applyReminderDoneAt" TIMESTAMPTZ(3);
ALTER TABLE "JobPrep" ADD COLUMN IF NOT EXISTS "kind" VARCHAR(8);
