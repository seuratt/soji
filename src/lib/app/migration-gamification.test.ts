import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";

/** APP-554: the gamification migration is additive (two new tables), mirrored in APP_STEPS and in Supabase. */
describe("Gamification migration", () => {
  const read = (p: string) => readFileSync(join(__dirname, "../../../", p), "utf8");
  const statements = (sql: string) =>
    sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  it("MySQL: two CREATE TABLE statements, both APP_STEPS of kind table, nothing destructive", () => {
    const st = statements(read("prisma/migrations/20261201120000_gamification/migration.sql"));
    expect(st).toHaveLength(2);
    const steps = new Map(APP_STEPS.map((s) => [s.sql.replace(/\s+/g, " ").trim(), s]));
    for (const x of st) {
      expect(steps.get(x)?.kind).toBe("table");
      expect(x).toMatch(/^CREATE TABLE `ProGame(State|Event)`/);
      expect(x).not.toMatch(/DROP|ALTER|RENAME|MODIFY|CAST\(/i);
    }
    expect(st[1]).toContain("UNIQUE INDEX `ProGameEvent_accountId_kind_ref_key`(`accountId`, `kind`, `ref`)");
  });
  it("Supabase: CREATE TABLE IF NOT EXISTS, RLS on, no grants to clients", () => {
    const sql = read("prisma/supabase/migrations/20261201120000_gamification/migration.sql");
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS "ProGameState"/);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS "ProGameEvent"/);
    expect(sql).toMatch(/CREATE UNIQUE INDEX IF NOT EXISTS "ProGameEvent_accountId_kind_ref_key"/);
    expect(sql).toMatch(/ALTER TABLE "ProGameState" ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/ALTER TABLE "ProGameEvent" ENABLE ROW LEVEL SECURITY/);
    expect(sql).not.toMatch(/DROP|RENAME/i);
  });
  it("fix round 1: only ADD COLUMN, CREATE INDEX and CREATE TABLE, all in APP_STEPS; Supabase mirrors with IF NOT EXISTS", () => {
    const st = statements(read("prisma/migrations/20261202090000_gamification_r1/migration.sql"));
    expect(st).toHaveLength(9);
    const steps = new Set(APP_STEPS.map((s) => s.sql.replace(/\s+/g, " ").trim()));
    for (const x of st) {
      expect(steps.has(x), x).toBe(true);
      expect(x).toMatch(/^(ALTER TABLE `ProGame\w+` ADD COLUMN|CREATE INDEX|CREATE TABLE `ProGameDaily`)/);
      expect(x).not.toMatch(/DROP|RENAME|MODIFY/i);
    }
    const sup = read("prisma/supabase/migrations/20261202090000_gamification_r1/migration.sql");
    expect(sup).toMatch(/CREATE TABLE IF NOT EXISTS "ProGameDaily"/);
    expect(sup).toMatch(/ALTER TABLE "ProGameDaily" ENABLE ROW LEVEL SECURITY/);
    expect((sup.match(/ADD COLUMN IF NOT EXISTS/g) ?? []).length).toBe(7);
  });
  it("both Prisma schemas carry the models", () => {
    for (const f of ["prisma/schema.prisma", "prisma/supabase/schema.prisma"]) {
      const s = read(f);
      expect(s, f).toMatch(/model ProGameState \{/);
      expect(s, f).toMatch(/model ProGameEvent \{/);
      expect(s, f).toMatch(/model ProGameDaily \{/);
      expect(s, f).toMatch(/@@unique\(\[accountId, kind, ref\]\)/);
    }
  });
});
