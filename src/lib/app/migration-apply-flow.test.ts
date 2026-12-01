import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";

/** APP-552: the "Candidatar" flow migration is additive, mirrored in APP_STEPS (MySQL/MariaDB) and in Supabase. */
describe("Apply flow migration is mirrored in APP_STEPS", () => {
  const read = (p: string) => readFileSync(join(__dirname, "../../../", p), "utf8");
  const statements = (sql: string) =>
    sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  it("every MySQL statement is an idempotent, nullable column APP_STEP, MariaDB-safe", () => {
    const st = statements(read("prisma/migrations/20261130180000_apply_flow/migration.sql"));
    expect(st).toHaveLength(8);
    const steps = new Map(APP_STEPS.map((s) => [s.sql.replace(/\s+/g, " ").trim(), s.kind]));
    for (const x of st) {
      expect(steps.get(x)).toBe("column");
      expect(x).toMatch(/ ADD COLUMN .* NULL$/);
      expect(x).not.toMatch(/DROP|MODIFY|RENAME|NOT NULL/i);
    }
    expect(st.join(" ")).not.toMatch(/CAST\(|DEFAULT \(/i);
  });
  it("Supabase adds the same columns with IF NOT EXISTS", () => {
    const st = statements(read("prisma/supabase/migrations/20261130180000_apply_flow/migration.sql"));
    expect(st).toHaveLength(8);
    for (const x of st) expect(x).toMatch(/ADD COLUMN IF NOT EXISTS/);
    for (const c of ["listingOpenedAt", "applyAskedAt", "applyLaterAt", "applyReminderDoneAt", "kind", "cvChoice", "jobPrepConsentAt", "jobPrepConsentVersion"]) expect(st.join(" ")).toContain(`"${c}"`);
  });
  it("the Prisma schemas carry the new columns", () => {
    for (const f of ["prisma/schema.prisma", "prisma/supabase/schema.prisma"]) {
      const s = read(f);
      for (const c of ["listingOpenedAt", "applyAskedAt", "applyLaterAt", "applyReminderDoneAt"]) expect(s, `${f} ${c}`).toMatch(new RegExp(`\\n  ${c}\\s+DateTime\\?`));
      expect(s).toMatch(/\n  kind\s+String\?\s+@db\.VarChar\(8\)/);
      expect(s).toMatch(/\n  cvChoice\s+String\?\s+@db\.VarChar\(8\)/);
      expect(s).toMatch(/\n  jobPrepConsentAt\s+DateTime\?/);
      expect(s).toMatch(/\n  jobPrepConsentVersion\s+String\?\s+@db\.VarChar\(16\)/);
    }
  });
});
