-- CreateTable
CREATE TABLE "SupportDelivery" (
    "eventId" TEXT NOT NULL,
    "bellAt" TIMESTAMPTZ(3),
    "emailState" VARCHAR(12) NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "attemptedAt" TIMESTAMPTZ(3),
    "provider" VARCHAR(16),
    "providerId" VARCHAR(191),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportDelivery_pkey" PRIMARY KEY ("eventId")
);

-- CreateIndex
CREATE INDEX "SupportDelivery_emailState_createdAt_idx" ON "SupportDelivery"("emailState", "createdAt");

-- AddForeignKey
ALTER TABLE "SupportDelivery" ADD CONSTRAINT "SupportDelivery_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "SupportEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Application role only. Delivery metadata is private.
ALTER TABLE "SupportDelivery" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "SupportDelivery" FROM anon, authenticated;
