-- CV-first wizard with a confirmation link (Pedro 2026-12-17), mirror of prisma/migrations/20261217110000_cv_first_draft. Additive.
CREATE TABLE IF NOT EXISTS "CvFirstDraft" (
  "id" TEXT NOT NULL,
  "email" VARCHAR(190) NOT NULL,
  "draft" JSONB NOT NULL,
  "deviceHash" VARCHAR(64),
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CvFirstDraft_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CvFirstDraft_email_key" ON "CvFirstDraft"("email");
CREATE INDEX IF NOT EXISTS "CvFirstDraft_expiresAt_idx" ON "CvFirstDraft"("expiresAt");
ALTER TABLE "CvFirstDraft" ENABLE ROW LEVEL SECURITY;
