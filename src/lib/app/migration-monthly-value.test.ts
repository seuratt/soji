import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";

/**
 * The monthly-value migration groups several ADD COLUMNs per ALTER, while APP_STEPS adds one column per step. Check that every
 * column and table of the migration file has a step (see migration-launch.test.ts for why this matters in production).
 */
describe("monthly value migration is mirrored in APP_STEPS", () => {
  const sql = readFileSync(join(__dirname, "../../../prisma/migrations/20261120090000_monthly_value/migration.sql"), "utf8");
  it("has a step for every added column and created table", () => {
    const columns = [...sql.matchAll(/ALTER TABLE `(\w+)`([^;]+);/g)].flatMap(([, table, body]) =>
      [...body.matchAll(/ADD COLUMN `(\w+)`/g)].map(([, column]) => `${table}.${column}`),
    );
    const tables = [...sql.matchAll(/CREATE TABLE `(\w+)`/g)].map(([, table]) => table);
    expect(columns).toHaveLength(9);
    expect(tables).toEqual(["FinStatement", "MatchFeedback"]);
    const steps = new Set(APP_STEPS.map((s) => (s.kind === "column" ? `${s.table}.${s.column}` : s.kind === "table" ? s.table : "")));
    for (const name of [...columns, ...tables]) expect(steps.has(name), name).toBe(true);
  });
});
