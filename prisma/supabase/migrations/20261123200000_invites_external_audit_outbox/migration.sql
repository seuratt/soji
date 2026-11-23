-- CreateTable
CREATE TABLE "SupportExternalRequest" (
    "id" VARCHAR(36) NOT NULL,
    "email" CITEXT NOT NULL,
    "locale" VARCHAR(8) NOT NULL,
    "subject" VARCHAR(160),
    "body" TEXT,
    "ticketId" TEXT,
    "verifiedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLinkAt" TIMESTAMPTZ(3),
    "linkHash" VARCHAR(64),
    "linkExpiresAt" TIMESTAMPTZ(3),
    "sessionHash" VARCHAR(64),
    "sessionExpiresAt" TIMESTAMPTZ(3),

    CONSTRAINT "SupportExternalRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppInvitation" (
    "id" TEXT NOT NULL,
    "email" CITEXT NOT NULL,
    "name" VARCHAR(120),
    "locale" VARCHAR(8) NOT NULL,
    "kind" VARCHAR(12) NOT NULL,
    "accountId" TEXT,
    "tokenHash" VARCHAR(64),
    "revision" INTEGER NOT NULL DEFAULT 1,
    "delivery" VARCHAR(12) NOT NULL,
    "attemptedAt" TIMESTAMPTZ(3) NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "acceptedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminAuditOutbox" (
    "id" TEXT NOT NULL,
    "adminEmail" VARCHAR(191) NOT NULL,
    "adminId" VARCHAR(191),
    "accountId" TEXT NOT NULL,
    "targetType" VARCHAR(24) NOT NULL,
    "capability" VARCHAR(32),
    "reason" VARCHAR(80),
    "outcome" VARCHAR(16),
    "action" VARCHAR(16) NOT NULL,
    "field" VARCHAR(80),
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAuditOutbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SupportExternalRequest_ticketId_key" ON "SupportExternalRequest"("ticketId");

-- CreateIndex
CREATE UNIQUE INDEX "SupportExternalRequest_linkHash_key" ON "SupportExternalRequest"("linkHash");

-- CreateIndex
CREATE UNIQUE INDEX "SupportExternalRequest_sessionHash_key" ON "SupportExternalRequest"("sessionHash");

-- CreateIndex
CREATE INDEX "SupportExternalRequest_email_verifiedAt_idx" ON "SupportExternalRequest"("email", "verifiedAt");

-- CreateIndex
CREATE INDEX "SupportExternalRequest_verifiedAt_createdAt_idx" ON "SupportExternalRequest"("verifiedAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AppInvitation_email_key" ON "AppInvitation"("email");

-- CreateIndex
CREATE UNIQUE INDEX "AppInvitation_tokenHash_key" ON "AppInvitation"("tokenHash");

-- CreateIndex
CREATE INDEX "AppInvitation_accountId_createdAt_idx" ON "AppInvitation"("accountId", "createdAt");

-- CreateIndex
CREATE INDEX "AppInvitation_createdAt_idx" ON "AppInvitation"("createdAt");

-- CreateIndex
CREATE INDEX "AdminAuditOutbox_at_idx" ON "AdminAuditOutbox"("at");

-- CreateIndex
CREATE INDEX "AdminAuditOutbox_targetType_accountId_idx" ON "AdminAuditOutbox"("targetType", "accountId");

-- AddForeignKey
ALTER TABLE "AppInvitation" ADD CONSTRAINT "AppInvitation_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Server role only, like every other App table (anon/authenticated never reach these rows).
ALTER TABLE "SupportExternalRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AppInvitation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdminAuditOutbox" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "SupportExternalRequest", "AppInvitation", "AdminAuditOutbox" FROM anon, authenticated;
