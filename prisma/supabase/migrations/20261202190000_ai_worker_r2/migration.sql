-- APP-556 fix round 2 (mirror of prisma/migrations/20261202190000_ai_worker_r2). Additive.
ALTER TABLE "AiUsage" ADD COLUMN IF NOT EXISTS "callKey" VARCHAR(191);
CREATE UNIQUE INDEX IF NOT EXISTS "AiUsage_callKey_key" ON "AiUsage"("callKey");
