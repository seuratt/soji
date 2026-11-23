-- CreateTable
CREATE TABLE "LegacyCredential" (
    "accountId" TEXT NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "migratedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LegacyCredential_pkey" PRIMARY KEY ("accountId")
);

-- AddForeignKey
ALTER TABLE "LegacyCredential" ADD CONSTRAINT "LegacyCredential_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "LegacyCredential" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "LegacyCredential" FROM anon, authenticated;
