-- APP-550 · detailed profile: main profession (ESCO occupation or free text) and up to 5 secondary areas with a level.
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "profession" VARCHAR(120);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "professionEsco" VARCHAR(40);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "secondaryAreas" JSONB;
