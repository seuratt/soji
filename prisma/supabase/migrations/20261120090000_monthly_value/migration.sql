-- AlterTable
ALTER TABLE "AcademyLearner" ADD COLUMN     "entryJobSlug" VARCHAR(191),
ADD COLUMN     "trialCoverage" VARCHAR(12);

-- AlterTable
ALTER TABLE "ProApplication" ADD COLUMN     "preparedAt" TIMESTAMPTZ(3),
ADD COLUMN     "preparedMessage" TEXT,
ADD COLUMN     "preparedRate" JSONB;

-- AlterTable
ALTER TABLE "ProSession" ADD COLUMN     "importCurrency" VARCHAR(3),
ADD COLUMN     "timeKind" VARCHAR(16);

-- AlterTable
ALTER TABLE "FinEntry" ADD COLUMN     "earningPeriod" VARCHAR(7),
ADD COLUMN     "importOrigin" VARCHAR(12);

-- CreateTable
CREATE TABLE "MatchFeedback" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "jobRef" VARCHAR(191) NOT NULL,
    "matchId" TEXT NOT NULL,
    "reason" VARCHAR(16) NOT NULL,
    "issue" VARCHAR(16),
    "source" TEXT,
    "minRate" INTEGER,
    "currency" VARCHAR(3),
    "excludedArea" VARCHAR(80),
    "reviewedAt" TIMESTAMPTZ(3),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "MatchFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinStatement" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "period" VARCHAR(7) NOT NULL,
    "platform" VARCHAR(80) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "expectedCents" INTEGER NOT NULL,
    "explanation" VARCHAR(300),
    "closedAt" TIMESTAMPTZ(3),
    "firstClosedAt" TIMESTAMPTZ(3),
    "history" JSONB,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "FinStatement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MatchFeedback_accountId_jobRef_key" ON "MatchFeedback"("accountId", "jobRef");

-- CreateIndex
CREATE UNIQUE INDEX "FinStatement_accountId_period_platform_currency_key" ON "FinStatement"("accountId", "period", "platform", "currency");

-- AddForeignKey
ALTER TABLE "MatchFeedback" ADD CONSTRAINT "MatchFeedback_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinStatement" ADD CONSTRAINT "FinStatement_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "FinStatement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MatchFeedback" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "FinStatement", "MatchFeedback" FROM anon, authenticated;
