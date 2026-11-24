-- CreateTable
CREATE TABLE "SupportIncident" (
    "id" TEXT NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "status" VARCHAR(12) NOT NULL DEFAULT 'OPEN',
    "ownerEmail" VARCHAR(191) NOT NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 0,
    "publicPt" VARCHAR(300),
    "publicEn" VARCHAR(300),
    "publicEs" VARCHAR(300),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SupportIncident_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportIncidentTicket" (
    "ticketId" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "linkedBy" VARCHAR(191) NOT NULL,
    "linkedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportIncidentTicket_pkey" PRIMARY KEY ("ticketId")
);

-- CreateTable
CREATE TABLE "SupportIncidentUpdate" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "status" VARCHAR(12) NOT NULL,
    "note" VARCHAR(500),
    "published" BOOLEAN NOT NULL DEFAULT false,
    "notified" INTEGER NOT NULL DEFAULT 0,
    "byEmail" VARCHAR(191) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportIncidentUpdate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportIncidentNotice" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportIncidentNotice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SupportIncident_status_startedAt_idx" ON "SupportIncident"("status", "startedAt");

-- CreateIndex
CREATE INDEX "SupportIncidentTicket_incidentId_idx" ON "SupportIncidentTicket"("incidentId");

-- CreateIndex
CREATE INDEX "SupportIncidentUpdate_incidentId_createdAt_idx" ON "SupportIncidentUpdate"("incidentId", "createdAt");

-- CreateIndex
CREATE INDEX "SupportIncidentNotice_accountId_idx" ON "SupportIncidentNotice"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "SupportIncidentNotice_incidentId_accountId_version_key" ON "SupportIncidentNotice"("incidentId", "accountId", "version");

-- AddForeignKey
ALTER TABLE "SupportIncidentTicket" ADD CONSTRAINT "SupportIncidentTicket_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "SupportIncident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportIncidentTicket" ADD CONSTRAINT "SupportIncidentTicket_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "SupportTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportIncidentUpdate" ADD CONSTRAINT "SupportIncidentUpdate_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "SupportIncident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportIncidentNotice" ADD CONSTRAINT "SupportIncidentNotice_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "SupportIncident" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "SupportIncident" FROM anon, authenticated;

ALTER TABLE "SupportIncidentTicket" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "SupportIncidentTicket" FROM anon, authenticated;

ALTER TABLE "SupportIncidentUpdate" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "SupportIncidentUpdate" FROM anon, authenticated;

ALTER TABLE "SupportIncidentNotice" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "SupportIncidentNotice" FROM anon, authenticated;
