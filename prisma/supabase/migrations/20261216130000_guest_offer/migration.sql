-- CV-first wizard (2026-12-16), mirror of prisma/migrations/20261216130000_guest_offer. Additive.
CREATE TABLE IF NOT EXISTS "GuestOffer" (
  "id" TEXT NOT NULL,
  "jobPrepId" VARCHAR(40),
  "jobRef" VARCHAR(200) NOT NULL,
  "deviceHash" VARCHAR(64) NOT NULL,
  "ipHash" VARCHAR(64) NOT NULL,
  "claimedBy" VARCHAR(40),
  "claimedAt" TIMESTAMPTZ(3),
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GuestOffer_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "GuestOffer_deviceHash_idx" ON "GuestOffer"("deviceHash");
CREATE INDEX IF NOT EXISTS "GuestOffer_ipHash_createdAt_idx" ON "GuestOffer"("ipHash", "createdAt");
CREATE INDEX IF NOT EXISTS "GuestOffer_createdAt_idx" ON "GuestOffer"("createdAt");
ALTER TABLE "GuestOffer" ENABLE ROW LEVEL SECURITY;
