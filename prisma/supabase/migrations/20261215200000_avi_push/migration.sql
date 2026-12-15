-- Avi fase 5 (2026-12-15), mirror of prisma/migrations/20261215200000_avi_push. Additive.
CREATE TABLE IF NOT EXISTS "AppPushSub" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "endpoint" VARCHAR(1000) NOT NULL,
  "p256dh" VARCHAR(200) NOT NULL,
  "auth" VARCHAR(100) NOT NULL,
  "locale" VARCHAR(5) NOT NULL,
  "failCount" INTEGER NOT NULL DEFAULT 0,
  "lastOkAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AppPushSub_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AppPushSub_endpoint_key" ON "AppPushSub"("endpoint");
CREATE INDEX IF NOT EXISTS "AppPushSub_accountId_idx" ON "AppPushSub"("accountId");
DO $$ BEGIN
  ALTER TABLE "AppPushSub" ADD CONSTRAINT "AppPushSub_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
