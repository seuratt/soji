CREATE TABLE "AppAuthSession" (
  "id" UUID PRIMARY KEY,
  "accountId" TEXT NOT NULL REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "recovery" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "AppAuthSession_accountId_recovery_createdAt_idx" ON "AppAuthSession"("accountId", "recovery", "createdAt");

CREATE TABLE "AppDataCleanup" (
  "id" TEXT PRIMARY KEY,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('cv', 'auth')),
  "value" TEXT NOT NULL,
  "readyAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "AppDataCleanup_readyAt_idx" ON "AppDataCleanup"("readyAt");

ALTER TABLE "AppAuthSession" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AppDataCleanup" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "AppAuthSession", "AppDataCleanup" FROM anon, authenticated;

-- Stop new database blobs. A pre-existing pilot row can be converted by the local CV import.
ALTER TABLE "ProCvFile" ADD CONSTRAINT "ProCvFile_encrypted_storage_only"
  CHECK ("fileData" IS NULL) NOT VALID;
