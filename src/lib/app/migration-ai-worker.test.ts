import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";

/** APP-556/559: the AI worker migration is additive (one column, one table), mirrored in APP_STEPS and in Supabase. */
describe("AI worker migration", () => {
  const read = (p: string) => readFileSync(join(__dirname, "../../../", p), "utf8");
  const statements = (sql: string) => sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  it("MySQL: ADD COLUMN + CREATE TABLE, both in APP_STEPS, nothing destructive", () => {
    const st = statements(read("prisma/migrations/20261202150000_ai_worker/migration.sql"));
    expect(st).toHaveLength(2);
    const steps = new Set(APP_STEPS.map((s) => s.sql.replace(/\s+/g, " ").trim()));
    for (const x of st) {
      expect(steps.has(x), x).toBe(true);
      expect(x).not.toMatch(/DROP|RENAME|MODIFY/i);
    }
  });
  it("Supabase mirror: IF NOT EXISTS, RLS on, no client grants", () => {
    const sql = read("prisma/supabase/migrations/20261202150000_ai_worker/migration.sql");
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS "input" JSONB/);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS "AiUsage"/);
    expect(sql).toMatch(/ALTER TABLE "AiUsage" ENABLE ROW LEVEL SECURITY/);
    expect(sql).not.toMatch(/DROP|RENAME/i);
  });
  it("fix round 1: JobPrep.messageLocale, additive, in APP_STEPS and mirrored", () => {
    const st = statements(read("prisma/migrations/20261202180000_ai_worker_r1/migration.sql"));
    expect(st).toEqual(["ALTER TABLE `JobPrep` ADD COLUMN `messageLocale` VARCHAR(5) NULL"]);
    expect(APP_STEPS.some((s) => s.sql === st[0])).toBe(true);
    expect(read("prisma/supabase/migrations/20261202180000_ai_worker_r1/migration.sql")).toMatch(/ADD COLUMN IF NOT EXISTS "messageLocale" VARCHAR\(5\)/);
  });
  it("fix round 2: AiUsage.callKey + unique index, additive, in APP_STEPS and mirrored", () => {
    const st = statements(read("prisma/migrations/20261202190000_ai_worker_r2/migration.sql"));
    expect(st).toHaveLength(2);
    for (const x of st) expect(APP_STEPS.some((s) => s.sql === x), x).toBe(true);
    const pg = read("prisma/supabase/migrations/20261202190000_ai_worker_r2/migration.sql");
    expect(pg).toMatch(/ADD COLUMN IF NOT EXISTS "callKey"/);
    expect(pg).toMatch(/CREATE UNIQUE INDEX IF NOT EXISTS "AiUsage_callKey_key"/);
  });
  it("fix round 3: redaction counts, additive, in APP_STEPS and mirrored", () => {
    const st = statements(read("prisma/migrations/20261202200500_ai_worker_r3/migration.sql"));
    expect(st).toHaveLength(2);
    for (const x of st) expect(APP_STEPS.some((s) => s.sql === x), x).toBe(true);
    expect(read("prisma/supabase/migrations/20261202200500_ai_worker_r3/migration.sql")).toMatch(/"AiCvRequest" ADD COLUMN IF NOT EXISTS "redactions" INTEGER/);
  });
  it("Codex provider: freeRetries on JobPrep and AiCvRequest, additive, in APP_STEPS and mirrored", () => {
    const st = statements(read("prisma/migrations/20261208090000_ai_codex_free_retries/migration.sql"));
    expect(st).toEqual(["ALTER TABLE `JobPrep` ADD COLUMN `freeRetries` INTEGER NOT NULL DEFAULT 0", "ALTER TABLE `AiCvRequest` ADD COLUMN `freeRetries` INTEGER NOT NULL DEFAULT 0"]);
    for (const x of st) expect(APP_STEPS.some((s) => s.sql === x), x).toBe(true);
    const pg = read("prisma/supabase/migrations/20261208090000_ai_codex_free_retries/migration.sql");
    expect(pg).toMatch(/"JobPrep" ADD COLUMN IF NOT EXISTS "freeRetries" INTEGER NOT NULL DEFAULT 0/);
    expect(pg).toMatch(/"AiCvRequest" ADD COLUMN IF NOT EXISTS "freeRetries" INTEGER NOT NULL DEFAULT 0/);
    expect(pg).not.toMatch(/DROP|RENAME/i);
  });
});
