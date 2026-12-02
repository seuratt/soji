import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";

/** APP-557/558: the AI UI migration only adds columns (JobPrep language/gaps, CvVersion per-change decisions), mirrored everywhere. */
describe("AI CV UI migration", () => {
  const read = (p: string) => readFileSync(join(__dirname, "../../../", p), "utf8");
  const statements = (sql: string) => sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  it("MySQL: 5 ADD COLUMN, all in APP_STEPS, nothing destructive", () => {
    const st = statements(read("prisma/migrations/20261202210000_ai_cv_ui/migration.sql"));
    expect(st).toHaveLength(5);
    const steps = new Set(APP_STEPS.map((s) => s.sql.replace(/\s+/g, " ").trim()));
    for (const x of st) {
      expect(steps.has(x), x).toBe(true);
      expect(x).toMatch(/^ALTER TABLE `\w+` ADD COLUMN/);
    }
  });
  it("Supabase mirror: IF NOT EXISTS, JSONB, nothing destructive; both schemas carry the columns", () => {
    const sql = read("prisma/supabase/migrations/20261202210000_ai_cv_ui/migration.sql");
    for (const c of ["language", "gapAnswers", "confirmed", "aiDoc", "aiDeclined"]) expect(sql).toContain(`ADD COLUMN IF NOT EXISTS "${c}"`);
    expect(sql).not.toMatch(/DROP|RENAME/i);
    for (const f of ["prisma/schema.prisma", "prisma/supabase/schema.prisma"]) for (const c of ["gapAnswers", "aiDeclined"]) expect(read(f)).toContain(c);
  });
  it("names to confirm: 2 additive columns, in APP_STEPS and mirrored", () => {
    const st = statements(read("prisma/migrations/20261202230000_ai_flags/migration.sql"));
    expect(st).toHaveLength(2);
    const steps = new Set(APP_STEPS.map((s) => s.sql.replace(/\s+/g, " ").trim()));
    for (const x of st) expect(steps.has(x), x).toBe(true);
    const sql = read("prisma/supabase/migrations/20261202230000_ai_flags/migration.sql");
    expect(sql.match(/ADD COLUMN IF NOT EXISTS "confirmedFlags" JSONB/g)).toHaveLength(2);
    expect(sql).not.toMatch(/DROP|RENAME/i);
  });
});
