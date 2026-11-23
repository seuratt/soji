import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Spec B4/DEC-18: the secret key and the Postgres client never reach a browser bundle. */
function files(dir: string, out: string[] = []) {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (f === "generated" || f === "node_modules") continue;
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(ts|tsx)$/.test(f)) out.push(p);
  }
  return out;
}

describe("supabase server-only boundaries", () => {
  const src = path.join(process.cwd(), "src");
  const clientFiles = files(src).filter((f) => /^\s*["']use client["']/.test(readFileSync(f, "utf8")));
  it("no client component imports the admin client, the DB client or the secret key", () => {
    expect(clientFiles.length).toBeGreaterThan(10);
    for (const f of clientFiles) {
      const s = readFileSync(f, "utf8");
      expect(s, f).not.toMatch(/supabase\/(?:admin|server)|supabase-db|@\/lib\/app\/(?:db|cv-storage|data-cleanup|supabase-auth)|generated\/prisma-supabase|SUPABASE_SECRET_KEY|SUPABASE_DB_URL/);
    }
  });
});
