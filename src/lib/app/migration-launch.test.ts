import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";

/**
 * Every statement of the launch-features migration must also be in APP_STEPS (the steps the server runs on start).
 * 2026-11-18: the first ALTER was left out and the app login failed in production until it was added.
 */
describe("launch features migration is mirrored in APP_STEPS", () => {
  const sql = readFileSync(join(__dirname, "../../../prisma/migrations/20261118120000_launch_features/migration.sql"), "utf8");
  const statements = sql
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n")
    .split(";")
    .map((x) => x.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const steps = new Set(APP_STEPS.map((s) => s.sql.replace(/\s+/g, " ").trim()));
  it("has every statement", () => {
    expect(statements.length).toBe(13);
    for (const st of statements) expect(steps.has(st), st.slice(0, 80)).toBe(true);
  });
});
