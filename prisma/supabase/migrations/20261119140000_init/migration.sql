-- citext for case-insensitive e-mails (like MySQL utf8mb4_unicode_ci). Supabase keeps extensions in the "extensions" schema.
CREATE EXTENSION IF NOT EXISTS citext WITH SCHEMA extensions;

-- CreateTable
CREATE TABLE "AcademyLearner" (
    "id" TEXT NOT NULL,
    "email" CITEXT NOT NULL,
    "name" TEXT NOT NULL,
    "locale" VARCHAR(8) NOT NULL DEFAULT 'en',
    "passwordHash" TEXT,
    "emailVerifiedAt" TIMESTAMPTZ(3),
    "failedLogins" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMPTZ(3),
    "paidAt" TIMESTAMPTZ(3),
    "stripeSessionId" TEXT,
    "amountCents" INTEGER,
    "refundedAt" TIMESTAMPTZ(3),
    "showFullName" BOOLEAN NOT NULL DEFAULT false,
    "newsletterOptIn" BOOLEAN NOT NULL DEFAULT false,
    "src" VARCHAR(80),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMPTZ(3),
    "reminderSentAt" TIMESTAMPTZ(3),
    "plan" VARCHAR(20) NOT NULL DEFAULT 'FREE',
    "stripeCustomerId" TEXT,
    "stripeSubId" TEXT,
    "currentPeriodEnd" TIMESTAMPTZ(3),
    "trialEndsAt" TIMESTAMPTZ(3),
    "trialUsedAt" TIMESTAMPTZ(3),
    "cvChecksMonth" VARCHAR(7),
    "cvChecksUsed" INTEGER NOT NULL DEFAULT 0,
    "tier" VARCHAR(10) NOT NULL DEFAULT 'PRO',
    "publicSlug" VARCHAR(60),
    "publicOn" BOOLEAN NOT NULL DEFAULT false,
    "publicIndex" BOOLEAN NOT NULL DEFAULT false,
    "publicName" VARCHAR(8) NOT NULL DEFAULT 'INITIALS',
    "onboardingStep" INTEGER NOT NULL DEFAULT 0,
    "timezone" VARCHAR(40) NOT NULL DEFAULT 'Europe/Lisbon',
    "creditMonths" INTEGER NOT NULL DEFAULT 0,
    "waitlistAt" TIMESTAMPTZ(3),
    "emailPrefs" JSONB,
    "financeCurrency" VARCHAR(3) NOT NULL DEFAULT 'EUR',
    "cvAiConsentAt" TIMESTAMPTZ(3),
    "calendarToken" VARCHAR(64),
    "authUserId" UUID,

    CONSTRAINT "AcademyLearner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademyModule" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "free" BOOLEAN NOT NULL DEFAULT false,
    "minutes" INTEGER NOT NULL DEFAULT 30,
    "published" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "AcademyModule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademyModuleTranslation" (
    "id" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "locale" VARCHAR(8) NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "goals" TEXT NOT NULL,

    CONSTRAINT "AcademyModuleTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademyStep" (
    "id" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "kind" VARCHAR(16) NOT NULL,
    "free" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "AcademyStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademyStepTranslation" (
    "id" TEXT NOT NULL,
    "stepId" TEXT NOT NULL,
    "locale" VARCHAR(8) NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,

    CONSTRAINT "AcademyStepTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademyQuestion" (
    "id" TEXT NOT NULL,
    "moduleId" TEXT,
    "type" VARCHAR(16) NOT NULL,
    "correct" TEXT NOT NULL,
    "inExam" BOOLEAN NOT NULL DEFAULT true,
    "published" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "AcademyQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademyQuestionTranslation" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "locale" VARCHAR(8) NOT NULL,
    "prompt" TEXT NOT NULL,
    "options" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "topic" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "AcademyQuestionTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademyStepProgress" (
    "id" TEXT NOT NULL,
    "learnerId" TEXT NOT NULL,
    "stepId" TEXT NOT NULL,
    "completedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AcademyStepProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademyProgress" (
    "id" TEXT NOT NULL,
    "learnerId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "completedAt" TIMESTAMPTZ(3),
    "bestScore" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AcademyProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademyAttempt" (
    "id" TEXT NOT NULL,
    "learnerId" TEXT NOT NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "submittedAt" TIMESTAMPTZ(3),
    "questionIds" TEXT NOT NULL,
    "answers" TEXT,
    "score" INTEGER,
    "passed" BOOLEAN,
    "locale" VARCHAR(8) NOT NULL DEFAULT 'en',

    CONSTRAINT "AcademyAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademyCertificate" (
    "id" TEXT NOT NULL,
    "learnerId" TEXT NOT NULL,
    "code" VARCHAR(16) NOT NULL,
    "displayName" TEXT,
    "issuedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "courseVersion" VARCHAR(16) NOT NULL DEFAULT '1',
    "revokedAt" TIMESTAMPTZ(3),
    "revokedReason" VARCHAR(24),
    "replacedById" TEXT,
    "locale" VARCHAR(8) NOT NULL DEFAULT 'en',

    CONSTRAINT "AcademyCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProProfile" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "headline" VARCHAR(160),
    "summary" TEXT,
    "country" VARCHAR(2),
    "workAuth" JSONB,
    "languages" JSONB,
    "paymentMethods" JSONB,
    "targetRoles" JSONB,
    "targetField" VARCHAR(40),
    "minHourlyUsd" INTEGER,
    "hoursPerWeek" INTEGER,
    "timezones" JSONB,
    "excludedPlatforms" JSONB,
    "links" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ProProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProCvFile" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "fileName" VARCHAR(191) NOT NULL,
    "fileType" VARCHAR(100) NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "fileData" BYTEA,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "storagePath" VARCHAR(300),
    "sha256" VARCHAR(64),
    "encVersion" INTEGER,

    CONSTRAINT "ProCvFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProExperience" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "company" VARCHAR(160),
    "startDate" VARCHAR(7),
    "endDate" VARCHAR(7),
    "current" BOOLEAN NOT NULL DEFAULT false,
    "bullets" JSONB,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProExperience_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProEducation" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "school" VARCHAR(160) NOT NULL,
    "degree" VARCHAR(160),
    "field" VARCHAR(160),
    "startDate" VARCHAR(7),
    "endDate" VARCHAR(7),
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProEducation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProSkill" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "level" INTEGER,
    "years" INTEGER,

    CONSTRAINT "ProSkill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProCertificate" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "issuer" VARCHAR(160),
    "date" VARCHAR(10),
    "url" VARCHAR(500),
    "academyCertId" TEXT,

    CONSTRAINT "ProCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CvVersion" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "source" VARCHAR(16) NOT NULL,
    "jobId" TEXT,
    "locale" VARCHAR(8) NOT NULL,
    "doc" JSONB NOT NULL,
    "template" VARCHAR(16) NOT NULL DEFAULT 'classic',
    "score" INTEGER,
    "scoreAt" TIMESTAMPTZ(3),
    "parentId" TEXT,
    "aiRequestId" VARCHAR(30),
    "sectionOrder" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "CvVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiCvRequest" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "kind" VARCHAR(12) NOT NULL,
    "targetLocale" VARCHAR(8),
    "status" VARCHAR(10) NOT NULL,
    "weekOf" DATE NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "claimedAt" TIMESTAMPTZ(3),
    "leaseUntil" TIMESTAMPTZ(3),
    "resultVersionId" TEXT,
    "report" JSONB,
    "error" VARCHAR(500),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMPTZ(3),

    CONSTRAINT "AiCvRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HumanReview" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" VARCHAR(12) NOT NULL,
    "via" VARCHAR(8) NOT NULL,
    "cvVersionId" VARCHAR(191),
    "jobUrl" VARCHAR(500),
    "note" VARCHAR(2000),
    "status" VARCHAR(12) NOT NULL DEFAULT 'REQUESTED',
    "response" TEXT,
    "month" VARCHAR(7) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "doneAt" TIMESTAMPTZ(3),

    CONSTRAINT "HumanReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProApplication" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "jobSlug" TEXT,
    "externalUrl" VARCHAR(500),
    "title" VARCHAR(200) NOT NULL,
    "company" VARCHAR(120),
    "status" VARCHAR(16) NOT NULL,
    "appliedAt" TIMESTAMPTZ(3),
    "lastChangeAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "remindAt" TIMESTAMPTZ(3),
    "remindSentAt" TIMESTAMPTZ(3),
    "eventAt" TIMESTAMPTZ(3),
    "eventKind" VARCHAR(16),
    "cvVersionId" TEXT,
    "notes" TEXT,
    "source" VARCHAR(16) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProApplicationEvent" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "from" VARCHAR(16),
    "to" VARCHAR(16) NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProApplicationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobAlertPref" (
    "accountId" TEXT NOT NULL,
    "frequency" VARCHAR(8) NOT NULL DEFAULT 'WEEKLY',
    "lastSentAt" TIMESTAMPTZ(3),
    "filters" JSONB,

    CONSTRAINT "JobAlertPref_pkey" PRIMARY KEY ("accountId")
);

-- CreateTable
CREATE TABLE "JobReport" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "jobRef" VARCHAR(191) NOT NULL,
    "reason" VARCHAR(40) NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyMatch" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "weekOf" DATE NOT NULL,
    "status" VARCHAR(16) NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "candidates" JSONB,
    "claimedAt" TIMESTAMPTZ(3),
    "leaseUntil" TIMESTAMPTZ(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "jobs" JSONB,
    "gaps" JSONB,
    "error" TEXT,
    "deliveredAt" TIMESTAMPTZ(3),
    "emailedAt" TIMESTAMPTZ(3),
    "lateNotifiedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeeklyMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyMatchItem" (
    "id" TEXT NOT NULL,
    "weeklyMatchId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "jobRef" VARCHAR(191) NOT NULL,
    "cvVersionId" TEXT,
    "message" TEXT,
    "messageLocale" VARCHAR(8),
    "reportedAt" TIMESTAMPTZ(3),

    CONSTRAINT "WeeklyMatchItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProWork" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "applicationId" TEXT,
    "title" VARCHAR(200) NOT NULL,
    "company" VARCHAR(120),
    "payType" VARCHAR(8) NOT NULL DEFAULT 'HOURLY',
    "fixedPeriod" VARCHAR(8),
    "rateCents" INTEGER,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
    "startDate" DATE,
    "endDate" DATE,
    "status" VARCHAR(8) NOT NULL DEFAULT 'ACTIVE',
    "notes" VARCHAR(1000),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ProWork_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProPlatform" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "stage" VARCHAR(12),
    "rateCents" INTEGER,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
    "payCadence" VARCHAR(10),
    "payDay" VARCHAR(40),
    "notes" VARCHAR(1000),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ProPlatform_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProSession" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "platform" VARCHAR(80) NOT NULL,
    "workId" TEXT,
    "date" DATE NOT NULL,
    "minutes" INTEGER NOT NULL,
    "note" VARCHAR(300),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinEntry" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" VARCHAR(8) NOT NULL,
    "date" DATE NOT NULL,
    "platform" VARCHAR(80),
    "project" VARCHAR(120),
    "category" VARCHAR(40),
    "amountCents" INTEGER NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "fxRate" DECIMAL(14,6),
    "baseCurrency" VARCHAR(3) NOT NULL,
    "amountBaseCents" INTEGER,
    "hours" DECIMAL(6,2),
    "status" VARCHAR(8) NOT NULL DEFAULT 'PAID',
    "noteEnc" TEXT,
    "workId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinGoal" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "month" VARCHAR(7) NOT NULL,
    "targetCents" INTEGER NOT NULL,
    "currency" VARCHAR(3) NOT NULL,

    CONSTRAINT "FinGoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalcSim" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" VARCHAR(16) NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "input" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CalcSim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaxProfile" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "country" VARCHAR(2),
    "lines" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TaxProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformPulse" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "platform" VARCHAR(20) NOT NULL,
    "week" DATE NOT NULL,
    "hadTasks" VARCHAR(4) NOT NULL,
    "paidOnTime" VARCHAR(4) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformPulse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProReminderCategory" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "color" VARCHAR(12) NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProReminderCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProReminder" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "categoryId" TEXT,
    "title" VARCHAR(140) NOT NULL,
    "notes" VARCHAR(1000),
    "startDate" DATE NOT NULL,
    "time" VARCHAR(5),
    "unit" VARCHAR(5) NOT NULL DEFAULT 'NONE',
    "interval" INTEGER NOT NULL DEFAULT 1,
    "byMonths" JSONB,
    "monthDay" INTEGER,
    "endDate" DATE,
    "count" INTEGER,
    "leadDays" INTEGER NOT NULL DEFAULT 0,
    "email" BOOLEAN NOT NULL DEFAULT true,
    "templateKey" VARCHAR(60),
    "sourceUrl" VARCHAR(300),
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ProReminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProReminderOccurrence" (
    "id" TEXT NOT NULL,
    "reminderId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "status" VARCHAR(8),
    "doneAt" TIMESTAMPTZ(3),
    "snoozeUntil" TIMESTAMPTZ(3),
    "moveTo" DATE,
    "timeOverride" VARCHAR(5),
    "titleOverride" VARCHAR(140),
    "leadSentAt" TIMESTAMPTZ(3),
    "dueSentAt" TIMESTAMPTZ(3),

    CONSTRAINT "ProReminderOccurrence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewSim" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "jobRef" VARCHAR(191),
    "jobTitle" VARCHAR(200) NOT NULL,
    "company" VARCHAR(120),
    "locale" VARCHAR(8) NOT NULL,
    "jobText" TEXT,
    "questions" JSONB NOT NULL,
    "answers" JSONB,
    "status" VARCHAR(8) NOT NULL DEFAULT 'DRAFT',
    "feedback" JSONB,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "claimedAt" TIMESTAMPTZ(3),
    "leaseUntil" TIMESTAMPTZ(3),
    "error" VARCHAR(500),
    "submittedAt" TIMESTAMPTZ(3),
    "doneAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewSim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProCredit" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" VARCHAR(14) NOT NULL,
    "qty" INTEGER NOT NULL,
    "ref" VARCHAR(191),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProCredit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppNotification" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" VARCHAR(24) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" VARCHAR(500),
    "href" VARCHAR(300),
    "readAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubEvent" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "type" VARCHAR(24) NOT NULL,
    "amountCents" INTEGER,
    "stripeRef" VARCHAR(191),
    "meta" JSONB,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CancelReason" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "reason" VARCHAR(20) NOT NULL,
    "text" VARCHAR(1000),
    "testimonialOk" BOOLEAN NOT NULL DEFAULT false,
    "testimonial" TEXT,
    "anonymous" BOOLEAN NOT NULL DEFAULT true,
    "approvedAt" TIMESTAMPTZ(3),
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CancelReason_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProWaitlist" (
    "id" TEXT NOT NULL,
    "email" CITEXT NOT NULL,
    "locale" VARCHAR(8) NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "tokenAt" TIMESTAMPTZ(3) NOT NULL,
    "consentAt" TIMESTAMPTZ(3) NOT NULL,
    "confirmedAt" TIMESTAMPTZ(3),
    "wave" INTEGER,
    "seat" INTEGER,
    "source" VARCHAR(40),
    "mailedAt" TIMESTAMPTZ(3),
    "mailError" VARCHAR(300),
    "convertedAt" TIMESTAMPTZ(3),
    "forfeitedAt" TIMESTAMPTZ(3),
    "accountId" VARCHAR(191),
    "linkTokenHash" VARCHAR(64),
    "linkTokenAt" TIMESTAMPTZ(3),
    "linkAccountId" VARCHAR(191),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProWaitlist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrialNotice" (
    "id" TEXT NOT NULL,
    "accountId" VARCHAR(191) NOT NULL,
    "kind" VARCHAR(24) NOT NULL,
    "dueAt" TIMESTAMPTZ(3) NOT NULL,
    "sentAt" TIMESTAMPTZ(3),
    "skippedAt" TIMESTAMPTZ(3),
    "error" VARCHAR(300),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrialNotice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AcademyLearner_email_key" ON "AcademyLearner"("email");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyLearner_stripeSessionId_key" ON "AcademyLearner"("stripeSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyLearner_stripeCustomerId_key" ON "AcademyLearner"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyLearner_stripeSubId_key" ON "AcademyLearner"("stripeSubId");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyLearner_publicSlug_key" ON "AcademyLearner"("publicSlug");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyLearner_calendarToken_key" ON "AcademyLearner"("calendarToken");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyLearner_authUserId_key" ON "AcademyLearner"("authUserId");

-- CreateIndex
CREATE INDEX "AcademyLearner_plan_idx" ON "AcademyLearner"("plan");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyModule_slug_key" ON "AcademyModule"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyModuleTranslation_moduleId_locale_key" ON "AcademyModuleTranslation"("moduleId", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyStep_moduleId_order_key" ON "AcademyStep"("moduleId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyStepTranslation_stepId_locale_key" ON "AcademyStepTranslation"("stepId", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyQuestionTranslation_questionId_locale_key" ON "AcademyQuestionTranslation"("questionId", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyStepProgress_learnerId_stepId_key" ON "AcademyStepProgress"("learnerId", "stepId");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyProgress_learnerId_moduleId_key" ON "AcademyProgress"("learnerId", "moduleId");

-- CreateIndex
CREATE INDEX "AcademyAttempt_learnerId_idx" ON "AcademyAttempt"("learnerId");

-- CreateIndex
CREATE UNIQUE INDEX "AcademyCertificate_code_key" ON "AcademyCertificate"("code");

-- CreateIndex
CREATE INDEX "AcademyCertificate_learnerId_idx" ON "AcademyCertificate"("learnerId");

-- CreateIndex
CREATE UNIQUE INDEX "ProProfile_accountId_key" ON "ProProfile"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "ProCvFile_accountId_key" ON "ProCvFile"("accountId");

-- CreateIndex
CREATE INDEX "ProExperience_accountId_idx" ON "ProExperience"("accountId");

-- CreateIndex
CREATE INDEX "ProEducation_accountId_idx" ON "ProEducation"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "ProSkill_accountId_name_key" ON "ProSkill"("accountId", "name");

-- CreateIndex
CREATE INDEX "ProCertificate_accountId_idx" ON "ProCertificate"("accountId");

-- CreateIndex
CREATE INDEX "CvVersion_accountId_idx" ON "CvVersion"("accountId");

-- CreateIndex
CREATE INDEX "CvVersion_parentId_idx" ON "CvVersion"("parentId");

-- CreateIndex
CREATE INDEX "AiCvRequest_accountId_weekOf_idx" ON "AiCvRequest"("accountId", "weekOf");

-- CreateIndex
CREATE INDEX "AiCvRequest_status_createdAt_idx" ON "AiCvRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "HumanReview_accountId_month_idx" ON "HumanReview"("accountId", "month");

-- CreateIndex
CREATE INDEX "HumanReview_status_createdAt_idx" ON "HumanReview"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ProApplication_accountId_status_idx" ON "ProApplication"("accountId", "status");

-- CreateIndex
CREATE INDEX "ProApplication_remindAt_idx" ON "ProApplication"("remindAt");

-- CreateIndex
CREATE INDEX "ProApplicationEvent_applicationId_idx" ON "ProApplicationEvent"("applicationId");

-- CreateIndex
CREATE INDEX "JobReport_jobRef_idx" ON "JobReport"("jobRef");

-- CreateIndex
CREATE UNIQUE INDEX "JobReport_accountId_jobRef_key" ON "JobReport"("accountId", "jobRef");

-- CreateIndex
CREATE INDEX "WeeklyMatch_status_weekOf_idx" ON "WeeklyMatch"("status", "weekOf");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyMatch_accountId_weekOf_key" ON "WeeklyMatch"("accountId", "weekOf");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyMatchItem_weeklyMatchId_rank_key" ON "WeeklyMatchItem"("weeklyMatchId", "rank");

-- CreateIndex
CREATE INDEX "ProWork_accountId_status_idx" ON "ProWork"("accountId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ProPlatform_accountId_name_key" ON "ProPlatform"("accountId", "name");

-- CreateIndex
CREATE INDEX "ProSession_accountId_date_idx" ON "ProSession"("accountId", "date");

-- CreateIndex
CREATE INDEX "FinEntry_accountId_date_idx" ON "FinEntry"("accountId", "date");

-- CreateIndex
CREATE INDEX "FinEntry_workId_idx" ON "FinEntry"("workId");

-- CreateIndex
CREATE UNIQUE INDEX "FinGoal_accountId_month_key" ON "FinGoal"("accountId", "month");

-- CreateIndex
CREATE INDEX "CalcSim_accountId_idx" ON "CalcSim"("accountId");

-- CreateIndex
CREATE INDEX "TaxProfile_accountId_idx" ON "TaxProfile"("accountId");

-- CreateIndex
CREATE INDEX "PlatformPulse_platform_week_idx" ON "PlatformPulse"("platform", "week");

-- CreateIndex
CREATE UNIQUE INDEX "PlatformPulse_accountId_platform_week_key" ON "PlatformPulse"("accountId", "platform", "week");

-- CreateIndex
CREATE INDEX "ProReminderCategory_accountId_idx" ON "ProReminderCategory"("accountId");

-- CreateIndex
CREATE INDEX "ProReminder_accountId_idx" ON "ProReminder"("accountId");

-- CreateIndex
CREATE INDEX "ProReminderOccurrence_accountId_idx" ON "ProReminderOccurrence"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "ProReminderOccurrence_reminderId_date_key" ON "ProReminderOccurrence"("reminderId", "date");

-- CreateIndex
CREATE INDEX "InterviewSim_accountId_createdAt_idx" ON "InterviewSim"("accountId", "createdAt");

-- CreateIndex
CREATE INDEX "InterviewSim_status_submittedAt_idx" ON "InterviewSim"("status", "submittedAt");

-- CreateIndex
CREATE INDEX "ProCredit_accountId_kind_idx" ON "ProCredit"("accountId", "kind");

-- CreateIndex
CREATE INDEX "AppNotification_accountId_readAt_idx" ON "AppNotification"("accountId", "readAt");

-- CreateIndex
CREATE INDEX "SubEvent_accountId_idx" ON "SubEvent"("accountId");

-- CreateIndex
CREATE INDEX "SubEvent_type_at_idx" ON "SubEvent"("type", "at");

-- CreateIndex
CREATE INDEX "CancelReason_accountId_idx" ON "CancelReason"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "ProWaitlist_email_key" ON "ProWaitlist"("email");

-- CreateIndex
CREATE UNIQUE INDEX "ProWaitlist_tokenHash_key" ON "ProWaitlist"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "ProWaitlist_accountId_key" ON "ProWaitlist"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "ProWaitlist_linkTokenHash_key" ON "ProWaitlist"("linkTokenHash");

-- CreateIndex
CREATE INDEX "ProWaitlist_confirmedAt_idx" ON "ProWaitlist"("confirmedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProWaitlist_wave_seat_key" ON "ProWaitlist"("wave", "seat");

-- CreateIndex
CREATE INDEX "TrialNotice_dueAt_idx" ON "TrialNotice"("dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "TrialNotice_accountId_kind_key" ON "TrialNotice"("accountId", "kind");

-- AddForeignKey
ALTER TABLE "AcademyModuleTranslation" ADD CONSTRAINT "AcademyModuleTranslation_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "AcademyModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcademyStep" ADD CONSTRAINT "AcademyStep_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "AcademyModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcademyStepTranslation" ADD CONSTRAINT "AcademyStepTranslation_stepId_fkey" FOREIGN KEY ("stepId") REFERENCES "AcademyStep"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcademyQuestion" ADD CONSTRAINT "AcademyQuestion_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "AcademyModule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcademyQuestionTranslation" ADD CONSTRAINT "AcademyQuestionTranslation_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "AcademyQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcademyStepProgress" ADD CONSTRAINT "AcademyStepProgress_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcademyStepProgress" ADD CONSTRAINT "AcademyStepProgress_stepId_fkey" FOREIGN KEY ("stepId") REFERENCES "AcademyStep"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcademyProgress" ADD CONSTRAINT "AcademyProgress_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcademyProgress" ADD CONSTRAINT "AcademyProgress_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "AcademyModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcademyAttempt" ADD CONSTRAINT "AcademyAttempt_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcademyCertificate" ADD CONSTRAINT "AcademyCertificate_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "AcademyLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

