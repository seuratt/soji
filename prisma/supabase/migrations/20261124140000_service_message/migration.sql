-- CreateTable
CREATE TABLE "ServiceMessage" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" VARCHAR(24) NOT NULL,
    "reference" VARCHAR(191),
    "ticketRef" VARCHAR(191),
    "reason" VARCHAR(200) NOT NULL,
    "locale" VARCHAR(8) NOT NULL,
    "template" VARCHAR(40) NOT NULL,
    "state" VARCHAR(12) NOT NULL,
    "provider" VARCHAR(16),
    "providerId" VARCHAR(191),
    "error" VARCHAR(160),
    "operatorEmail" VARCHAR(191) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMPTZ(3),

    CONSTRAINT "ServiceMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ServiceMessage_accountId_createdAt_idx" ON "ServiceMessage"("accountId", "createdAt");

-- CreateIndex
CREATE INDEX "ServiceMessage_kind_reference_idx" ON "ServiceMessage"("kind", "reference");

-- AddForeignKey
ALTER TABLE "ServiceMessage" ADD CONSTRAINT "ServiceMessage_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;



ALTER TABLE "ServiceMessage" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ServiceMessage" FROM anon, authenticated;
