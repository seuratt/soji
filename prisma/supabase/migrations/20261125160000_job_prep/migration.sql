-- CreateTable
CREATE TABLE "JobPrep" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "jobRef" VARCHAR(200) NOT NULL,
    "jobTitle" VARCHAR(300) NOT NULL,
    "company" VARCHAR(160) NOT NULL,
    "versionId" TEXT NOT NULL,
    "note" VARCHAR(300),
    "status" VARCHAR(10) NOT NULL,
    "weekOf" DATE NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "leaseUntil" TIMESTAMPTZ(3),
    "resultVersionId" TEXT,
    "applicationId" TEXT,
    "message" TEXT,
    "report" JSONB,
    "error" VARCHAR(500),
    "model" VARCHAR(40),
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMPTZ(3),

    CONSTRAINT "JobPrep_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JobPrep_accountId_weekOf_idx" ON "JobPrep"("accountId", "weekOf");

-- CreateIndex
CREATE INDEX "JobPrep_accountId_jobRef_idx" ON "JobPrep"("accountId", "jobRef");

-- CreateIndex
CREATE INDEX "JobPrep_status_createdAt_idx" ON "JobPrep"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "JobPrep" ADD CONSTRAINT "JobPrep_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Only the server (service role) reads and writes it.
ALTER TABLE "JobPrep" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "JobPrep" FROM anon, authenticated;
