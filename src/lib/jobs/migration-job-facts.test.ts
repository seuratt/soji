import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "@/lib/app/migration-sql";

/** APP-547: the job facts migration must be mirrored in the production runner (lesson of 2026-11-18). */
describe("job facts migration is mirrored in the production runner", () => {
  const read = (p: string) => readFileSync(join(__dirname, "../../../", p), "utf8");
  const statements = (sql: string) =>
    sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  const mysql = statements(read("prisma/migrations/20261128120000_job_facts/migration.sql"));

  it("MySQL adds two nullable JSON columns (MariaDB-safe, no CAST)", () => {
    expect(mysql).toEqual(["ALTER TABLE `Job` ADD COLUMN `facts` JSON NULL", "ALTER TABLE `TechJob` ADD COLUMN `facts` JSON NULL"]);
  });
  it("Job.facts is a guarded step in src/lib/migrate.ts", () => {
    const src = read("src/lib/migrate.ts");
    expect(src).toContain('step("Job.facts", () => columnExists("Job", "facts"), "ALTER TABLE `Job` ADD COLUMN `facts` JSON NULL")');
  });
  it("TechJob.facts is a column step in APP_STEPS (skipped when it exists)", () => {
    const s = APP_STEPS.find((x) => x.kind === "column" && x.table === "TechJob" && x.column === "facts");
    expect(s?.sql).toBe(mysql[1]);
  });
  it("the Supabase jobs mirror gets the same column, idempotently", () => {
    expect(statements(read("prisma/supabase/migrations/20261128120000_job_facts/migration.sql"))).toEqual(['ALTER TABLE "JobMirror" ADD COLUMN IF NOT EXISTS "facts" JSONB']);
  });
});
