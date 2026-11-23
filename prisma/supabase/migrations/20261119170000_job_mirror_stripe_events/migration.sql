-- CreateEnum
CREATE TYPE "ContractType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'FREELANCE');

-- CreateTable
CREATE TABLE "JobMirror" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "companyLogo" TEXT,
    "location" TEXT NOT NULL,
    "remote" BOOLEAN NOT NULL DEFAULT true,
    "contractType" "ContractType" NOT NULL DEFAULT 'CONTRACT',
    "salaryMin" INTEGER,
    "salaryMax" INTEGER,
    "salaryCurrency" TEXT NOT NULL DEFAULT 'USD',
    "referralUrl" TEXT NOT NULL,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "expiresAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "verifiedAt" TIMESTAMPTZ(3),
    "publicAt" TIMESTAMPTZ(3),
    "meta" JSONB,
    "humanVerifiedAt" TIMESTAMPTZ(3),

    CONSTRAINT "JobMirror_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobTranslationMirror" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "summary" TEXT NOT NULL,

    CONSTRAINT "JobTranslationMirror_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stripe_events" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stripe_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "JobMirror_slug_key" ON "JobMirror"("slug");

-- CreateIndex
CREATE INDEX "JobMirror_publicAt_idx" ON "JobMirror"("publicAt");

-- CreateIndex
CREATE UNIQUE INDEX "JobTranslationMirror_jobId_locale_key" ON "JobTranslationMirror"("jobId", "locale");

-- AddForeignKey
ALTER TABLE "JobTranslationMirror" ADD CONSTRAINT "JobTranslationMirror_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "JobMirror"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "JobMirror" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "JobTranslationMirror" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "stripe_events" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "JobMirror", "JobTranslationMirror", "stripe_events" FROM anon, authenticated;
