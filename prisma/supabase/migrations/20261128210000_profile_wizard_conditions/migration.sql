-- APP-546 C · wizard "Experiência" and "Condições": level, education, situation and search time, minimum pay per kind of work, notice period, schedules, company size, accessibility notes.
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "seniority" VARCHAR(12);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "educationLevel" VARCHAR(12);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "situation" VARCHAR(12);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "searchingFor" VARCHAR(8);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "minPay" JSONB;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "noticePeriod" VARCHAR(8);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "schedules" JSONB;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "companySizes" JSONB;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "inclusiveHints" BOOLEAN;
