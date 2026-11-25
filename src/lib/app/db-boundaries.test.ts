import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /(?<!\.test)\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

describe("MySQL and PostgreSQL ownership", () => {
  it("routes app and Academy models through the app data layer", () => {
    const schema = readFileSync("prisma/supabase/schema.prisma", "utf8");
    const names = Array.from(schema.matchAll(/^model (\w+) \{/gm), ([, name]) => name[0].toLowerCase() + name.slice(1));
    const direct = new RegExp(`\\bprisma\\.(?:${names.join("|")})\\b`);
    // The cutover copy reads MySQL on purpose: it is the source it copies to Supabase.
    const exempt = new Set([path.join("src/lib/app", "cutover-copy.ts")]);
    const paths = ["src/lib/app", "src/lib/academy", "src/app/(app)"].flatMap(sourceFiles).filter((file) => !exempt.has(file));
    const bypasses = paths.filter((file) => direct.test(readFileSync(file, "utf8")));
    expect(bypasses).toEqual([]);
  });

  it("keeps the job mirror and Stripe event ledger private", () => {
    const migration = readFileSync("prisma/supabase/migrations/20261119170000_job_mirror_stripe_events/migration.sql", "utf8");
    for (const table of ["JobMirror", "JobTranslationMirror", "stripe_events"]) {
      expect(migration).toContain(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`);
    }
    expect(migration).toMatch(/REVOKE ALL ON TABLE[^\n]+FROM anon, authenticated/);
  });
});
