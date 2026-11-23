-- CreateTable
CREATE TABLE "SupportTicket" (
    "id" TEXT NOT NULL,
    "accountId" TEXT,
    "externalRequestId" VARCHAR(36),
    "requestKey" VARCHAR(36) NOT NULL,
    "category" VARCHAR(24) NOT NULL,
    "subject" VARCHAR(160) NOT NULL,
    "contextKind" VARCHAR(24),
    "contextId" TEXT,
    "previousTicketId" TEXT,
    "status" VARCHAR(24) NOT NULL DEFAULT 'NEW',
    "priority" VARCHAR(12) NOT NULL DEFAULT 'NORMAL',
    "assigneeId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastPublicAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "firstUnansweredAt" TIMESTAMPTZ(3),
    "resolvedAt" TIMESTAMPTZ(3),

    CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportEvent" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "kind" VARCHAR(24) NOT NULL,
    "actorKind" VARCHAR(12) NOT NULL,
    "operatorId" TEXT,
    "requestKey" VARCHAR(64) NOT NULL,
    "requestHash" VARCHAR(64) NOT NULL,
    "fromStatus" VARCHAR(24),
    "toStatus" VARCHAR(24) NOT NULL,
    "assigneeId" TEXT,
    "priority" VARCHAR(12),
    "reason" VARCHAR(32),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportMessage" (
    "eventId" TEXT NOT NULL,
    "visibility" VARCHAR(8) NOT NULL,
    "body" TEXT NOT NULL,

    CONSTRAINT "SupportMessage_pkey" PRIMARY KEY ("eventId")
);

-- CreateIndex
CREATE UNIQUE INDEX "SupportTicket_externalRequestId_key" ON "SupportTicket"("externalRequestId");

-- CreateIndex
CREATE INDEX "SupportTicket_accountId_lastPublicAt_idx" ON "SupportTicket"("accountId", "lastPublicAt");

-- CreateIndex
CREATE INDEX "SupportTicket_status_firstUnansweredAt_idx" ON "SupportTicket"("status", "firstUnansweredAt");

-- CreateIndex
CREATE INDEX "SupportTicket_assigneeId_status_idx" ON "SupportTicket"("assigneeId", "status");

-- CreateIndex
CREATE INDEX "SupportTicket_status_resolvedAt_idx" ON "SupportTicket"("status", "resolvedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SupportTicket_accountId_requestKey_key" ON "SupportTicket"("accountId", "requestKey");

-- CreateIndex
CREATE UNIQUE INDEX "SupportEvent_ticketId_sequence_key" ON "SupportEvent"("ticketId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "SupportEvent_ticketId_requestKey_key" ON "SupportEvent"("ticketId", "requestKey");

-- AddForeignKey
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportEvent" ADD CONSTRAINT "SupportEvent_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "SupportTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportMessage" ADD CONSTRAINT "SupportMessage_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "SupportEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "SupportTicket" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SupportEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SupportMessage" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "SupportTicket", "SupportEvent", "SupportMessage" FROM anon, authenticated;
