-- APP-555 r3 (mirror of prisma/migrations/20261203090000_founder_launch_r3). Additive.
CREATE TABLE IF NOT EXISTS "SubscriptionExtension" (
    "id" TEXT NOT NULL,
    "subscriptionId" VARCHAR(191) NOT NULL,
    "accountId" VARCHAR(191) NOT NULL,
    "kind" VARCHAR(8) NOT NULL,
    "ref" VARCHAR(191) NOT NULL,
    "paidEnd" TIMESTAMPTZ(3) NOT NULL,
    "seconds" INTEGER NOT NULL,
    "appliedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedAt" TIMESTAMPTZ(3),
    CONSTRAINT "SubscriptionExtension_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "SubscriptionExtension_kind_ref_key" ON "SubscriptionExtension"("kind", "ref");
CREATE INDEX IF NOT EXISTS "SubscriptionExtension_subscriptionId_idx" ON "SubscriptionExtension"("subscriptionId");
CREATE TABLE IF NOT EXISTS "SubscriptionLock" (
    "subscriptionId" VARCHAR(191) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "SubscriptionLock_pkey" PRIMARY KEY ("subscriptionId")
);
ALTER TABLE "SubscriptionExtension" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SubscriptionLock" ENABLE ROW LEVEL SECURITY;
