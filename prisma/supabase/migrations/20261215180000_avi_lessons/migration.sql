-- Avi fase 4 (2026-12-15), mirror of prisma/migrations/20261215180000_avi_lessons. Additive.
ALTER TABLE "ProGameDaily" ADD COLUMN IF NOT EXISTS "lessons" INTEGER NOT NULL DEFAULT 0;
