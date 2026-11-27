import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";

/** APP-544: the wizard migration is mirrored in APP_STEPS (MySQL/MariaDB) and in the Supabase migration. */
describe("profile wizard migration is mirrored in APP_STEPS", () => {
  const read = (p: string) => readFileSync(join(__dirname, "../../../", p), "utf8");
  const statements = (sql: string) =>
    sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  it("every MySQL statement is an APP_STEP (column steps: idempotent)", () => {
    const st = statements(read("prisma/migrations/20261128090000_profile_wizard/migration.sql"));
    expect(st).toHaveLength(5);
    const steps = new Map(APP_STEPS.map((s) => [s.sql.replace(/\s+/g, " ").trim(), s.kind]));
    for (const x of st) expect(steps.get(x)).toBe("column");
    expect(st.join(" ")).not.toMatch(/CAST\(/i);
  });
  it("Supabase migration adds the same columns with IF NOT EXISTS", () => {
    const st = statements(read("prisma/supabase/migrations/20261128090000_profile_wizard/migration.sql"));
    expect(st).toHaveLength(5);
    for (const x of st) expect(x).toMatch(/ADD COLUMN IF NOT EXISTS/);
  });
});
