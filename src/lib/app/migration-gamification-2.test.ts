import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";

/** APP-554 phase 2: additive (2 columns, 5 tables), mirrored in APP_STEPS and Supabase (RLS on every new table). */
describe("Gamification phase 2 migration", () => {
  const read = (p: string) => readFileSync(join(__dirname, "../../../", p), "utf8");
  const statements = (sql: string) => sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  it("MySQL: only ADD COLUMN and CREATE TABLE, all in APP_STEPS", () => {
    const st = statements(read("prisma/migrations/20261202120000_gamification_phase2/migration.sql"));
    expect(st).toHaveLength(7);
    const steps = new Set(APP_STEPS.map((s) => s.sql.replace(/\s+/g, " ").trim()));
    for (const x of st) {
      expect(steps.has(x), x).toBe(true);
      expect(x).not.toMatch(/DROP|RENAME|MODIFY/i);
    }
  });
  it("Supabase: IF NOT EXISTS and RLS for the 5 tables; schemas carry the models", () => {
    const sup = read("prisma/supabase/migrations/20261202120000_gamification_phase2/migration.sql");
    for (const t of ["ProLeague", "ProLeagueMember", "ProPeerStat", "ProReferralCode", "ProReferral"]) {
      expect(sup).toContain(`CREATE TABLE IF NOT EXISTS "${t}"`);
      expect(sup).toContain(`ALTER TABLE "${t}" ENABLE ROW LEVEL SECURITY`);
      for (const f of ["prisma/schema.prisma", "prisma/supabase/schema.prisma"]) expect(read(f)).toMatch(new RegExp(`model ${t} \\{`));
    }
  });
  it("fix round 1: 3 additive columns, in APP_STEPS and mirrored in Supabase", () => {
    const st = statements(read("prisma/migrations/20261202180000_gamification_phase2_r1/migration.sql"));
    expect(st).toHaveLength(3);
    const steps = new Set(APP_STEPS.map((s) => s.sql.replace(/\s+/g, " ").trim()));
    for (const x of st) {
      expect(steps.has(x), x).toBe(true);
      expect(x).toMatch(/^ALTER TABLE `\w+` ADD COLUMN/);
    }
    const sup = read("prisma/supabase/migrations/20261202180000_gamification_phase2_r1/migration.sql");
    for (const c of ['"leagueXp"', '"leftAt"']) expect(sup).toContain(c);
    expect(sup).toMatch(/ADD COLUMN IF NOT EXISTS/);
    expect(sup).not.toMatch(/DROP|RENAME/i);
  });
  it("fix round 3: 2 additive columns, in APP_STEPS and mirrored in Supabase", () => {
    const st = statements(read("prisma/migrations/20261202200000_gamification_phase2_r3/migration.sql"));
    expect(st).toHaveLength(2);
    const steps = new Set(APP_STEPS.map((s) => s.sql.replace(/\s+/g, " ").trim()));
    for (const x of st) {
      expect(steps.has(x), x).toBe(true);
      expect(x).toMatch(/^ALTER TABLE `\w+` ADD COLUMN/);
    }
    const sup = read("prisma/supabase/migrations/20261202200000_gamification_phase2_r3/migration.sql");
    for (const c of ['"viaFlow"', '"renewalTargetAt"']) expect(sup).toContain(c);
    expect(sup).not.toMatch(/DROP|RENAME/i);
  });
});
