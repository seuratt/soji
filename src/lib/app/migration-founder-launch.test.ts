import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";

describe("founder launch migration", () => {
  it("applies the same columns through deployment and the MySQL startup migrator", () => {
    const sql = readFileSync("prisma/migrations/20261119150000_founder_launch_reliability/migration.sql", "utf8");
    const statements = sql.split(";").map((statement) => statement.trim()).filter(Boolean);
    expect(statements).toHaveLength(5);
    expect(APP_STEPS.map((step) => step.sql)).toEqual(expect.arrayContaining(statements));
  });
});
