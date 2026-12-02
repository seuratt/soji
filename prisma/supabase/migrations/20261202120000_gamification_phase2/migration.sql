-- APP-554 phase 2 (mirror of prisma/migrations/20261202120000_gamification_phase2). Additive.
ALTER TABLE "ProGameState" ADD COLUMN IF NOT EXISTS "leagueOn" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ProGameState" ADD COLUMN IF NOT EXISTS "leagueTier" INTEGER NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS "ProLeague" ("id" TEXT NOT NULL, "week" VARCHAR(10) NOT NULL, "tier" INTEGER NOT NULL, "closedAt" TIMESTAMPTZ(3), "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ProLeague_pkey" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "ProLeague_week_tier_idx" ON "ProLeague"("week", "tier");
CREATE TABLE IF NOT EXISTS "ProLeagueMember" ("id" TEXT NOT NULL, "leagueId" TEXT NOT NULL, "accountId" TEXT NOT NULL, "week" VARCHAR(10) NOT NULL, "pseudonym" VARCHAR(40) NOT NULL, "avatar" VARCHAR(16) NOT NULL, "xp" INTEGER, "rank" INTEGER, "outcome" VARCHAR(8), "joinedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ProLeagueMember_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX IF NOT EXISTS "ProLeagueMember_accountId_week_key" ON "ProLeagueMember"("accountId", "week");
CREATE INDEX IF NOT EXISTS "ProLeagueMember_leagueId_idx" ON "ProLeagueMember"("leagueId");
CREATE TABLE IF NOT EXISTS "ProPeerStat" ("id" TEXT NOT NULL, "groupKey" VARCHAR(191) NOT NULL, "people" INTEGER NOT NULL, "appsPerWeek10" INTEGER NOT NULL, "interviewEvery" INTEGER, "computedAt" TIMESTAMPTZ(3) NOT NULL, CONSTRAINT "ProPeerStat_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX IF NOT EXISTS "ProPeerStat_groupKey_key" ON "ProPeerStat"("groupKey");
CREATE TABLE IF NOT EXISTS "ProReferralCode" ("accountId" TEXT NOT NULL, "code" VARCHAR(16) NOT NULL, "signals" JSONB, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ProReferralCode_pkey" PRIMARY KEY ("accountId"));
CREATE UNIQUE INDEX IF NOT EXISTS "ProReferralCode_code_key" ON "ProReferralCode"("code");
CREATE TABLE IF NOT EXISTS "ProReferral" ("id" TEXT NOT NULL, "accountId" TEXT NOT NULL, "inviteeId" TEXT NOT NULL, "ipHash" VARCHAR(64), "deviceHash" VARCHAR(64), "status" VARCHAR(12) NOT NULL, "reason" VARCHAR(40), "days" INTEGER, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "rewardedAt" TIMESTAMPTZ(3), CONSTRAINT "ProReferral_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX IF NOT EXISTS "ProReferral_inviteeId_key" ON "ProReferral"("inviteeId");
CREATE INDEX IF NOT EXISTS "ProReferral_accountId_createdAt_idx" ON "ProReferral"("accountId", "createdAt");
ALTER TABLE "ProLeagueMember" ADD CONSTRAINT "ProLeagueMember_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProReferralCode" ADD CONSTRAINT "ProReferralCode_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProReferral" ADD CONSTRAINT "ProReferral_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Only the server (service role) reads and writes them.
ALTER TABLE "ProLeague" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ProLeague" FROM anon, authenticated;
ALTER TABLE "ProLeagueMember" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ProLeagueMember" FROM anon, authenticated;
ALTER TABLE "ProPeerStat" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ProPeerStat" FROM anon, authenticated;
ALTER TABLE "ProReferralCode" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ProReferralCode" FROM anon, authenticated;
ALTER TABLE "ProReferral" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ProReferral" FROM anon, authenticated;
