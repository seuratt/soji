import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";

/** APP-555: two nullable columns on ProWaitlist, mirrored in APP_STEPS and in Supabase. Nothing destructive. */
describe("Founders launch migration (APP-555)", () => {
  const read = (p: string) => readFileSync(join(__dirname, "../../../", p), "utf8");
  const statements = (sql: string) =>
    sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  it("MySQL: two ADD COLUMN NULL, both in APP_STEPS", () => {
    const st = statements(read("prisma/migrations/20261202150000_founder_launch/migration.sql"));
    expect(st).toEqual([
      "ALTER TABLE `ProWaitlist` ADD COLUMN `confirmedBy` VARCHAR(16) NULL",
      "ALTER TABLE `ProWaitlist` ADD COLUMN `bonusAppliedAt` DATETIME(3) NULL",
    ]);
    const steps = new Set(APP_STEPS.map((s) => s.sql));
    for (const x of st) expect(steps.has(x), x).toBe(true);
  });
  it("Supabase mirrors with IF NOT EXISTS; both schemas carry the fields", () => {
    const sup = read("prisma/supabase/migrations/20261202150000_founder_launch/migration.sql");
    expect((sup.match(/ADD COLUMN IF NOT EXISTS/g) ?? []).length).toBe(2);
    expect(sup).not.toMatch(/DROP|RENAME|ALTER COLUMN/i);
    for (const f of ["prisma/schema.prisma", "prisma/supabase/schema.prisma"]) {
      const s = read(f);
      expect(s, f).toMatch(/confirmedBy String\? @db\.VarChar\(16\)/);
      expect(s, f).toMatch(/bonusAppliedAt DateTime\?/);
    }
  });
  it("fix round 1: two more nullable columns, mirrored", () => {
    const st = statements(read("prisma/migrations/20261202200000_founder_launch_r1/migration.sql"));
    expect(st).toEqual([
      "ALTER TABLE `ProWaitlist` ADD COLUMN `bonusPaidUntil` DATETIME(3) NULL",
      "ALTER TABLE `ProWaitlist` ADD COLUMN `listOptOutAt` DATETIME(3) NULL",
    ]);
    const steps = new Set(APP_STEPS.map((s) => s.sql));
    for (const x of st) expect(steps.has(x), x).toBe(true);
    const sup = read("prisma/supabase/migrations/20261202200000_founder_launch_r1/migration.sql");
    expect((sup.match(/ADD COLUMN IF NOT EXISTS/g) ?? []).length).toBe(2);
    for (const f of ["prisma/schema.prisma", "prisma/supabase/schema.prisma"]) expect(read(f), f).toMatch(/bonusPaidUntil DateTime\?[\s\S]*listOptOutAt DateTime\?/);
  });
  it("fix round 2: bonusRemovedAt, nullable, mirrored", () => {
    const st = statements(read("prisma/migrations/20261202230000_founder_launch_r2/migration.sql"));
    expect(st).toEqual(["ALTER TABLE `ProWaitlist` ADD COLUMN `bonusRemovedAt` DATETIME(3) NULL"]);
    expect(new Set(APP_STEPS.map((s) => s.sql)).has(st[0])).toBe(true);
    expect(read("prisma/supabase/migrations/20261202230000_founder_launch_r2/migration.sql")).toMatch(/ADD COLUMN IF NOT EXISTS "bonusRemovedAt"/);
    for (const f of ["prisma/schema.prisma", "prisma/supabase/schema.prisma"]) expect(read(f), f).toMatch(/bonusRemovedAt DateTime\?/);
  });
  it("r3: two new tables (extension ledger, per-subscription lock), in APP_STEPS; Supabase mirror with RLS", () => {
    const st = statements(read("prisma/migrations/20261203090000_founder_launch_r3/migration.sql"));
    expect(st).toHaveLength(2);
    const steps = new Map(APP_STEPS.map((s) => [s.sql.replace(/\s+/g, " ").trim(), s]));
    for (const x of st) {
      expect(steps.get(x)?.kind, x).toBe("table");
      expect(x).toMatch(/^CREATE TABLE `Subscription(Extension|Lock)`/);
    }
    expect(st[0]).toContain("UNIQUE INDEX `SubscriptionExtension_kind_ref_key`(`kind`, `ref`)");
    const sup = read("prisma/supabase/migrations/20261203090000_founder_launch_r3/migration.sql");
    expect(sup).toMatch(/ALTER TABLE "SubscriptionExtension" ENABLE ROW LEVEL SECURITY/);
    expect(sup).toMatch(/ALTER TABLE "SubscriptionLock" ENABLE ROW LEVEL SECURITY/);
    expect(sup).not.toMatch(/DROP|RENAME/i);
  });
  it("r4: SubscriptionExtension.status, additive with a default, mirrored", () => {
    const st = statements(read("prisma/migrations/20261203120000_founder_launch_r4/migration.sql"));
    expect(st).toEqual(["ALTER TABLE `SubscriptionExtension` ADD COLUMN `status` VARCHAR(8) NOT NULL DEFAULT 'APPLIED'"]);
    expect(new Set(APP_STEPS.map((s) => s.sql)).has(st[0])).toBe(true);
    expect(read("prisma/supabase/migrations/20261203120000_founder_launch_r4/migration.sql")).toMatch(/ADD COLUMN IF NOT EXISTS "status"/);
  });
});
