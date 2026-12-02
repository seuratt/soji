-- APP-556/559 (mirror of prisma/migrations/20261202150000_ai_worker). Additive.
ALTER TABLE "AiCvRequest" ADD COLUMN IF NOT EXISTS "input" JSONB;
CREATE TABLE IF NOT EXISTS "AiUsage" (
    "id" TEXT NOT NULL,
    "kind" VARCHAR(12) NOT NULL,
    "queue" VARCHAR(8) NOT NULL,
    "itemId" VARCHAR(191) NOT NULL,
    "learnerId" VARCHAR(191),
    "model" VARCHAR(40) NOT NULL,
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "outcome" VARCHAR(12) NOT NULL,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "cacheReadTokens" INTEGER NOT NULL DEFAULT 0,
    "cacheWriteTokens" INTEGER NOT NULL DEFAULT 0,
    "costMicroUsd" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiUsage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AiUsage_createdAt_idx" ON "AiUsage"("createdAt");
CREATE INDEX IF NOT EXISTS "AiUsage_queue_itemId_idx" ON "AiUsage"("queue", "itemId");

-- Only the server (service role) reads and writes it.
ALTER TABLE "AiUsage" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "AiUsage" FROM anon, authenticated;
