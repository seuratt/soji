-- Onda B · job details a free account opened in the App per week (additive).
CREATE TABLE IF NOT EXISTS "JobDetailView" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "jobRef" VARCHAR(200) NOT NULL,
    "week" VARCHAR(10) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "JobDetailView_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "JobDetailView_accountId_week_jobRef_key" ON "JobDetailView"("accountId", "week", "jobRef");
CREATE INDEX IF NOT EXISTS "JobDetailView_accountId_week_idx" ON "JobDetailView"("accountId", "week");
-- Only the server (service role) reads and writes it.
ALTER TABLE "JobDetailView" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "JobDetailView" FROM anon, authenticated;
