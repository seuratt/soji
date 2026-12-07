-- Invites spec 2026-12-07 (mirror of prisma/migrations/20261207120000_app_invites). Additive.
ALTER TABLE "ProReferral" ADD COLUMN IF NOT EXISTS "months" INTEGER;
ALTER TABLE "ProReferral" ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMPTZ(3);
ALTER TABLE "ProReferral" ADD COLUMN IF NOT EXISTS "invoiceRef" VARCHAR(191);
ALTER TABLE "ProReferral" ADD COLUMN IF NOT EXISTS "appliedAt" TIMESTAMPTZ(3);
ALTER TABLE "ProReferral" ADD COLUMN IF NOT EXISTS "voidedAt" TIMESTAMPTZ(3);
CREATE INDEX IF NOT EXISTS "ProReferral_invoiceRef_idx" ON "ProReferral"("invoiceRef");
