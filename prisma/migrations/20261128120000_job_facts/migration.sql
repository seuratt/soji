-- APP-547 · structured job facts for matching (JobFacts in src/lib/jobs/facts.ts). Mirrored in src/lib/migrate.ts (Job) and APP_STEPS (TechJob).
ALTER TABLE `Job` ADD COLUMN `facts` JSON NULL;
ALTER TABLE `TechJob` ADD COLUMN `facts` JSON NULL;
