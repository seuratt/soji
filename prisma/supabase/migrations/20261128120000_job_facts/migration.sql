-- APP-547 · the jobs mirror carries the structured job facts too (JobFacts in src/lib/jobs/facts.ts).
ALTER TABLE "JobMirror" ADD COLUMN IF NOT EXISTS "facts" JSONB;
