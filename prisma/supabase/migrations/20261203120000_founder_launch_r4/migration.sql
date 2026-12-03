-- APP-555 r3 round 2 (mirror of prisma/migrations/20261203120000_founder_launch_r4). Additive.
ALTER TABLE "SubscriptionExtension" ADD COLUMN IF NOT EXISTS "status" VARCHAR(8) NOT NULL DEFAULT 'APPLIED';
