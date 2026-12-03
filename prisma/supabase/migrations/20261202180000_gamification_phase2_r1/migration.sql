-- APP-554 phase 2 fix round 1 (mirror of prisma/migrations/20261202180000_gamification_phase2_r1). Additive.
ALTER TABLE "ProGameEvent" ADD COLUMN IF NOT EXISTS "leagueXp" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ProGameDaily" ADD COLUMN IF NOT EXISTS "leagueXp" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ProLeagueMember" ADD COLUMN IF NOT EXISTS "leftAt" TIMESTAMPTZ(3);
