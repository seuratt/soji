-- Avi fase 6 (2026-12-16), mirror of prisma/migrations/20261216100000_avi_social. Additive.
CREATE TABLE IF NOT EXISTS "AppFriendLink" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "friendId" TEXT NOT NULL,
  "pairId" VARCHAR(32) NOT NULL,
  "startDay" VARCHAR(10) NOT NULL,
  "seenMilestone" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AppFriendLink_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AppFriendLink_accountId_key" ON "AppFriendLink"("accountId");
CREATE INDEX IF NOT EXISTS "AppFriendLink_friendId_idx" ON "AppFriendLink"("friendId");
CREATE INDEX IF NOT EXISTS "AppFriendLink_pairId_idx" ON "AppFriendLink"("pairId");
CREATE TABLE IF NOT EXISTS "AppFriendInvite" (
  "code" VARCHAR(16) NOT NULL,
  "accountId" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AppFriendInvite_pkey" PRIMARY KEY ("code")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AppFriendInvite_accountId_key" ON "AppFriendInvite"("accountId");
DO $$ BEGIN
  ALTER TABLE "AppFriendLink" ADD CONSTRAINT "AppFriendLink_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AppFriendInvite" ADD CONSTRAINT "AppFriendInvite_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
