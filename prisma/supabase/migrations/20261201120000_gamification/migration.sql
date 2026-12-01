-- APP-554 · gamification (mirror of prisma/migrations/20261201120000_gamification). Additive: two new tables.
CREATE TABLE IF NOT EXISTS "ProGameState" (
    "accountId" TEXT NOT NULL,
    "weeklyGoal" INTEGER,
    "freezes" INTEGER NOT NULL DEFAULT 0,
    "frozenDays" JSONB,
    "pauses" JSONB,
    "settledDay" VARCHAR(10),
    "goalWeeks" JSONB,
    "startedDay" VARCHAR(10),
    "bestStreak" INTEGER NOT NULL DEFAULT 0,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "sound" BOOLEAN NOT NULL DEFAULT false,
    "reminderHour" INTEGER,
    "reminderDay" VARCHAR(10),
    "reminderMisses" INTEGER NOT NULL DEFAULT 0,
    "chestWeek" VARCHAR(10),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "ProGameState_pkey" PRIMARY KEY ("accountId")
);
CREATE TABLE IF NOT EXISTS "ProGameEvent" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" VARCHAR(24) NOT NULL,
    "ref" VARCHAR(191) NOT NULL,
    "day" VARCHAR(10) NOT NULL,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProGameEvent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProGameEvent_accountId_kind_ref_key" ON "ProGameEvent"("accountId", "kind", "ref");
CREATE INDEX IF NOT EXISTS "ProGameEvent_accountId_day_idx" ON "ProGameEvent"("accountId", "day");
CREATE INDEX IF NOT EXISTS "ProGameEvent_kind_day_idx" ON "ProGameEvent"("kind", "day");
ALTER TABLE "ProGameState" ADD CONSTRAINT "ProGameState_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProGameEvent" ADD CONSTRAINT "ProGameEvent_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Only the server (service role) reads and writes them.
ALTER TABLE "ProGameState" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ProGameState" FROM anon, authenticated;
ALTER TABLE "ProGameEvent" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ProGameEvent" FROM anon, authenticated;
