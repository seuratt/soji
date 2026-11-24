-- AlterTable
ALTER TABLE "AcademyLearner" ADD COLUMN     "proGrantEndsAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "AppInvitation" ADD COLUMN     "grantBy" VARCHAR(191),
ADD COLUMN     "grantDays" INTEGER,
ADD COLUMN     "grantReason" VARCHAR(200),
ADD COLUMN     "grantState" VARCHAR(12),
ADD COLUMN     "grantTicket" VARCHAR(191),
ADD COLUMN     "grantUntil" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "ProGrant" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "origin" VARCHAR(8) NOT NULL,
    "invitationId" VARCHAR(191),
    "reason" VARCHAR(200) NOT NULL,
    "ticketRef" VARCHAR(191),
    "grantedBy" VARCHAR(191) NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),
    "revokedBy" VARCHAR(191),
    "revokeReason" VARCHAR(200),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProGrant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProGrant_accountId_startsAt_idx" ON "ProGrant"("accountId", "startsAt");

-- CreateIndex
CREATE INDEX "ProGrant_endsAt_idx" ON "ProGrant"("endsAt");

-- AddForeignKey
ALTER TABLE "ProGrant" ADD CONSTRAINT "ProGrant_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;



ALTER TABLE "ProGrant" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ProGrant" FROM anon, authenticated;
