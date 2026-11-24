-- CreateTable
CREATE TABLE "BillingState" (
    "accountId" TEXT NOT NULL,
    "subscriptionId" VARCHAR(191),
    "status" VARCHAR(24),
    "cadence" VARCHAR(8),
    "priceId" VARCHAR(191),
    "amountCents" INTEGER,
    "currency" VARCHAR(3),
    "periodStart" TIMESTAMPTZ(3),
    "periodEnd" TIMESTAMPTZ(3),
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "canceledAt" TIMESTAMPTZ(3),
    "invoiceId" VARCHAR(191),
    "invoiceKind" VARCHAR(12),
    "invoiceStatus" VARCHAR(16),
    "invoiceAmountCents" INTEGER,
    "invoiceCurrency" VARCHAR(3),
    "invoiceAt" TIMESTAMPTZ(3),
    "invoiceAttempts" INTEGER,
    "nextAttemptAt" TIMESTAMPTZ(3),
    "subscriptionSourceAt" TIMESTAMPTZ(3),
    "invoiceSourceAt" TIMESTAMPTZ(3),
    "syncState" VARCHAR(12) NOT NULL DEFAULT 'CONFIRMED',
    "syncError" VARCHAR(120),
    "syncedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingState_pkey" PRIMARY KEY ("accountId")
);

-- AddForeignKey
ALTER TABLE "BillingState" ADD CONSTRAINT "BillingState_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;



ALTER TABLE "BillingState" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "BillingState" FROM anon, authenticated;
