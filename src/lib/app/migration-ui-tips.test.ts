import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";

/** APP-536: the uiTips migration must also be in APP_STEPS (lesson of 2026-11-18), in MySQL and Supabase form. */
describe("uiTips migration is mirrored in APP_STEPS", () => {
  const read = (p: string) => readFileSync(join(__dirname, "../../../", p), "utf8");
  const statements = (sql: string) =>
    sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  it("MySQL statement is an APP_STEP", () => {
    const st = statements(read("prisma/migrations/20261127120000_ui_tips/migration.sql"));
    expect(st).toEqual(["ALTER TABLE `AcademyLearner` ADD COLUMN `uiTips` JSON NULL"]);
    const steps = new Set(APP_STEPS.map((s) => s.sql.replace(/\s+/g, " ").trim()));
    expect(steps.has(st[0])).toBe(true);
  });
  it("Supabase migration adds the same nullable column", () => {
    const st = statements(read("prisma/supabase/migrations/20261127120000_ui_tips/migration.sql"));
    expect(st).toEqual(['ALTER TABLE "AcademyLearner" ADD COLUMN IF NOT EXISTS "uiTips" JSONB']);
  });
  it("is a column step, so it is skipped when the column exists (idempotent)", () => {
    const s = APP_STEPS.find((x) => x.kind === "column" && x.column === "uiTips");
    expect(s?.kind).toBe("column");
  });
});
