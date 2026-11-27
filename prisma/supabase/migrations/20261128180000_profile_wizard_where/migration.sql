-- APP-546 B · wizard "Onde e como": workplaces, remote scope, time zone, cities and distance, nationalities, where the person may work, relocation, visa, remote abroad.
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "workplaces" JSONB;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "remoteScope" JSONB;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "tzRange" VARCHAR(8);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "cities" JSONB;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "maxDistanceKm" INTEGER;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "nationalities" JSONB;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "workCountries" JSONB;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "relocate" VARCHAR(12);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "relocateCountries" JSONB;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "relocateWhen" VARCHAR(8);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "visaNeed" VARCHAR(8);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "remoteAbroad" BOOLEAN;
