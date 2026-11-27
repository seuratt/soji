-- APP-536 · first-visit tips and celebrations already shown: { seen: string[], celebrated: string[] }
ALTER TABLE "AcademyLearner" ADD COLUMN IF NOT EXISTS "uiTips" JSONB;
