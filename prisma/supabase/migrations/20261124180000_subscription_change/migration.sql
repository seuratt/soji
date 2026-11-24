-- CreateTable
CREATE TABLE "SubscriptionChange" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" VARCHAR(16) NOT NULL,
    "subscriptionId" VARCHAR(191) NOT NULL,
    "fromPriceId" VARCHAR(191),
    "toPriceId" VARCHAR(191),
    "expectedState" VARCHAR(400) NOT NULL,
    "idempotencyKey" VARCHAR(80) NOT NULL,
    "reason" VARCHAR(200) NOT NULL,
    "ticketRef" VARCHAR(191),
    "operatorEmail" VARCHAR(191) NOT NULL,
    "state" VARCHAR(12) NOT NULL,
    "amountDueCents" INTEGER,
    "currency" VARCHAR(3),
    "effectiveAt" TIMESTAMPTZ(3),
    "stripeRef" VARCHAR(191),
    "error" VARCHAR(160),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMPTZ(3),

    CONSTRAINT "SubscriptionChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionChange_idempotencyKey_key" ON "SubscriptionChange"("idempotencyKey");

-- CreateIndex
CREATE INDEX "SubscriptionChange_accountId_createdAt_idx" ON "SubscriptionChange"("accountId", "createdAt");

-- AddForeignKey
ALTER TABLE "SubscriptionChange" ADD CONSTRAINT "SubscriptionChange_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;



ALTER TABLE "SubscriptionChange" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "SubscriptionChange" FROM anon, authenticated;
