-- Part 2 of SPEC_WIZARD_CV_PRIMEIRO (2026-12-16), mirror of prisma/migrations/20261216120000_prep_letters. Additive.
ALTER TABLE "JobPrep" ADD COLUMN IF NOT EXISTS "pairOf" VARCHAR(40);
