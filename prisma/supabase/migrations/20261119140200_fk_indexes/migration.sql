-- Postgres does not index foreign keys by itself (MySQL does). Supabase advisor 0001_unindexed_foreign_keys.
CREATE INDEX "AcademyQuestion_moduleId_idx" ON "AcademyQuestion"("moduleId");
CREATE INDEX "AcademyStepProgress_stepId_idx" ON "AcademyStepProgress"("stepId");
CREATE INDEX "AcademyProgress_moduleId_idx" ON "AcademyProgress"("moduleId");
