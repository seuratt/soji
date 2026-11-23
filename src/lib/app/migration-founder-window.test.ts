import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";

/** Every statement of the founder-window migration must also be in APP_STEPS (see migration-launch.test.ts for why). */
describe("founder window migration is mirrored in APP_STEPS", () => {
  const sql = readFileSync(join(__dirname, "../../../prisma/migrations/20261119120000_founder_window/migration.sql"), "utf8");
  const statements = sql
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n")
    .split(";")
    .map((x) => x.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const steps = new Set(APP_STEPS.map((s) => s.sql.replace(/\s+/g, " ").trim()));
  it("has every statement", () => {
    expect(statements.length).toBe(8);
    for (const st of statements) expect(steps.has(st), st.slice(0, 80)).toBe(true);
  });
});
