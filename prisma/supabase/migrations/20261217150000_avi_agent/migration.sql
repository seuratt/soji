-- Avi agent (Pedro 2026-12-17, SPEC_AVI_AGENTE): followed companies, found jobs, web searches, weekly-search preference.
-- Mirror of prisma/migrations/20261217150000_avi_agent. Additive.
CREATE TABLE IF NOT EXISTS "AviFollow" (
  "id" TEXT NOT NULL,
  "accountId" VARCHAR(191) NOT NULL,
  "ats" VARCHAR(16) NOT NULL,
  "board" VARCHAR(160) NOT NULL,
  "company" VARCHAR(160) NOT NULL,
  "knownIds" JSONB NOT NULL,
  "lastCheckedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AviFollow_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AviFollow_accountId_ats_board_key" ON "AviFollow"("accountId", "ats", "board");
CREATE INDEX IF NOT EXISTS "AviFollow_lastCheckedAt_idx" ON "AviFollow"("lastCheckedAt");
ALTER TABLE "AviFollow" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS "AviFind" (
  "id" TEXT NOT NULL,
  "accountId" VARCHAR(191) NOT NULL,
  "origin" VARCHAR(8) NOT NULL,
  "searchId" VARCHAR(191),
  "jobRef" VARCHAR(220) NOT NULL,
  "title" VARCHAR(300) NOT NULL,
  "company" VARCHAR(160) NOT NULL,
  "url" VARCHAR(1000) NOT NULL,
  "why" VARCHAR(300),
  "level" VARCHAR(8),
  "seenAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AviFind_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AviFind_accountId_jobRef_key" ON "AviFind"("accountId", "jobRef");
CREATE INDEX IF NOT EXISTS "AviFind_accountId_createdAt_idx" ON "AviFind"("accountId", "createdAt");
ALTER TABLE "AviFind" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS "AviSearch" (
  "id" TEXT NOT NULL,
  "accountId" VARCHAR(191) NOT NULL,
  "status" VARCHAR(10) NOT NULL DEFAULT 'QUEUED',
  "weekly" BOOLEAN NOT NULL DEFAULT false,
  "step" INTEGER NOT NULL DEFAULT 0,
  "steps" INTEGER NOT NULL DEFAULT 4,
  "found" INTEGER NOT NULL DEFAULT 0,
  "good" INTEGER NOT NULL DEFAULT 0,
  "reason" VARCHAR(40),
  "claimedAt" TIMESTAMPTZ(3),
  "finishedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AviSearch_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AviSearch_status_createdAt_idx" ON "AviSearch"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "AviSearch_accountId_createdAt_idx" ON "AviSearch"("accountId", "createdAt");
ALTER TABLE "AviSearch" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS "AviPrefs" (
  "accountId" VARCHAR(191) NOT NULL,
  "weeklySearch" BOOLEAN NOT NULL DEFAULT false,
  "nextSearchAt" TIMESTAMPTZ(3),
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "AviPrefs_pkey" PRIMARY KEY ("accountId")
);
CREATE INDEX IF NOT EXISTS "AviPrefs_weeklySearch_nextSearchAt_idx" ON "AviPrefs"("weeklySearch", "nextSearchAt");
ALTER TABLE "AviPrefs" ENABLE ROW LEVEL SECURITY;
