import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";

/** Invites spec 2026-12-07: 5 additive columns + 1 index on ProReferral, in APP_STEPS and mirrored in Supabase. */
describe("App invites migration", () => {
  const read = (p: string) => readFileSync(join(__dirname, "../../../", p), "utf8");
  const statements = (sql: string) => sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  const COLUMNS = ["months", "paidAt", "invoiceRef", "appliedAt", "voidedAt"];

  it("MySQL: only ADD COLUMN / CREATE INDEX, all in APP_STEPS", () => {
    const st = statements(read("prisma/migrations/20261207120000_app_invites/migration.sql"));
    expect(st).toHaveLength(6);
    const steps = new Set(APP_STEPS.map((s) => s.sql.replace(/\s+/g, " ").trim()));
    for (const x of st) {
      expect(steps.has(x), x).toBe(true);
      expect(x).toMatch(/^(ALTER TABLE `ProReferral` ADD COLUMN|CREATE INDEX `ProReferral_invoiceRef_idx`)/);
      expect(x).not.toMatch(/DROP|RENAME|MODIFY/i);
    }
  });

  it("Supabase: IF NOT EXISTS for every column and the index; both schemas carry the fields", () => {
    const sup = read("prisma/supabase/migrations/20261207120000_app_invites/migration.sql");
    for (const c of COLUMNS) {
      expect(sup).toContain(`ADD COLUMN IF NOT EXISTS "${c}"`);
      for (const f of ["prisma/schema.prisma", "prisma/supabase/schema.prisma"]) expect(read(f)).toMatch(new RegExp(`\\n  ${c}\\s+(Int|DateTime|String)\\?`));
    }
    expect(sup).toContain('CREATE INDEX IF NOT EXISTS "ProReferral_invoiceRef_idx"');
    expect(sup).not.toMatch(/DROP|RENAME/i);
  });

  it("round 2: the hashed payment columns, in APP_STEPS, mirrored in Supabase and in both schemas", () => {
    const st = statements(read("prisma/migrations/20261207180000_invites_payment_signals/migration.sql"));
    expect(st).toHaveLength(2);
    const steps = new Set(APP_STEPS.map((s) => s.sql.replace(/\s+/g, " ").trim()));
    for (const x of st) expect(steps.has(x), x).toBe(true);
    const sup = read("prisma/supabase/migrations/20261207180000_invites_payment_signals/migration.sql");
    for (const c of ["cardHash", "customerHash"]) {
      expect(sup).toContain(`ADD COLUMN IF NOT EXISTS "${c}" VARCHAR(64)`);
      for (const f of ["prisma/schema.prisma", "prisma/supabase/schema.prisma"]) expect(read(f)).toMatch(new RegExp(`\\n  ${c}\\s+String\\?`));
    }
  });

  it("round 3: the hashed normalised e-mail column, in APP_STEPS, mirrored in Supabase and in both schemas", () => {
    const st = statements(read("prisma/migrations/20261207200000_invites_email_hash/migration.sql"));
    expect(st).toEqual(["ALTER TABLE `ProReferral` ADD COLUMN `emailHash` VARCHAR(64) NULL"]);
    expect(APP_STEPS.some((s) => s.sql === st[0])).toBe(true);
    expect(read("prisma/supabase/migrations/20261207200000_invites_email_hash/migration.sql")).toContain('ADD COLUMN IF NOT EXISTS "emailHash" VARCHAR(64)');
    for (const f of ["prisma/schema.prisma", "prisma/supabase/schema.prisma"]) expect(read(f)).toMatch(/\n  emailHash\s+String\?/);
  });
});
