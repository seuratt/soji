-- APP-554 fix round 1 (mirror of prisma/migrations/20261202090000_gamification_r1). Additive.
ALTER TABLE "ProGameState" ADD COLUMN IF NOT EXISTS "milestones" JSONB;
ALTER TABLE "ProGameState" ADD COLUMN IF NOT EXISTS "celebrate" JSONB;
ALTER TABLE "ProGameState" ADD COLUMN IF NOT EXISTS "goalHistory" JSONB;
ALTER TABLE "ProGameState" ADD COLUMN IF NOT EXISTS "lastActiveDay" VARCHAR(10);
ALTER TABLE "ProGameEvent" ADD COLUMN IF NOT EXISTS "tier" VARCHAR(8) NOT NULL DEFAULT 'meta';
ALTER TABLE "ProGameEvent" ADD COLUMN IF NOT EXISTS "quality" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ProGameEvent" ADD COLUMN IF NOT EXISTS "src" VARCHAR(191);
CREATE INDEX IF NOT EXISTS "ProGameEvent_accountId_src_idx" ON "ProGameEvent"("accountId", "src");
CREATE TABLE IF NOT EXISTS "ProGameDaily" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "day" VARCHAR(10) NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "saves" INTEGER NOT NULL DEFAULT 0,
    "cv" INTEGER NOT NULL DEFAULT 0,
    "statusLogs" INTEGER NOT NULL DEFAULT 0,
    "followups" INTEGER NOT NULL DEFAULT 0,
    "applyCv" INTEGER NOT NULL DEFAULT 0,
    "quality" INTEGER NOT NULL DEFAULT 0,
    "qualityXp" INTEGER NOT NULL DEFAULT 0,
    "lowXp" INTEGER NOT NULL DEFAULT 0,
    "bonusXp" INTEGER NOT NULL DEFAULT 0,
    "rejections" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "ProGameDaily_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProGameDaily_accountId_day_key" ON "ProGameDaily"("accountId", "day");
ALTER TABLE "ProGameDaily" ADD CONSTRAINT "ProGameDaily_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Only the server (service role) reads and writes it.
ALTER TABLE "ProGameDaily" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ProGameDaily" FROM anon, authenticated;
