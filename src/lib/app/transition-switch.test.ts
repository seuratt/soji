import { afterEach, describe, expect, it, vi } from "vitest";
import { usingAppPostgres } from "./db";
import { requireAppOrigin, requireSupabaseOrigin } from "@/lib/supabase/env";

/** Cutover switch: production uses Supabase only with APP_DB_PROD_ALLOWED=1, and only the project's own hosts. */
const POOLER = "postgresql://postgres.abcdefghijklmnopqrst:x@aws-0-eu-west-1.pooler.supabase.com:5432/postgres";
const env = (o: Record<string, string | undefined>) => {
  for (const [k, v] of Object.entries({ APP_DB: "supabase", DATABASE_URL: "mysql://u:p@127.0.0.1:3306/soji", ...o })) vi.stubEnv(k, v);
};
afterEach(() => vi.unstubAllEnvs());

describe("cutover switch", () => {
  it("keeps production on MySQL without the switch, whatever APP_DB says", () => {
    env({ NODE_ENV: "production", SUPABASE_DB_URL: POOLER, APP_DB_PROD_ALLOWED: undefined });
    expect(usingAppPostgres()).toBe(false);
  });

  it("uses the Supabase pooler in production only with the switch", () => {
    env({ NODE_ENV: "production", SUPABASE_DB_URL: POOLER, APP_DB_PROD_ALLOWED: "1" });
    expect(usingAppPostgres()).toBe(true);
    env({ NODE_ENV: "production", SUPABASE_DB_URL: "postgresql://x:y@db.evil.example.com:5432/postgres", APP_DB_PROD_ALLOWED: "1" });
    expect(() => usingAppPostgres()).toThrow();
    env({ NODE_ENV: "production", SUPABASE_DB_URL: POOLER, APP_DB_PROD_ALLOWED: "1", DATABASE_URL: "mysql://u:p@srv123.hstgr.io:3306/soji" });
    expect(() => usingAppPostgres()).toThrow();
  });

  it("refuses a remote database outside the switch, also in development", () => {
    env({ NODE_ENV: "development", SUPABASE_DB_URL: POOLER, APP_DB_PROD_ALLOWED: undefined });
    expect(() => usingAppPostgres()).toThrow();
    env({ NODE_ENV: "development", SUPABASE_DB_URL: "postgresql://postgres:postgres@127.0.0.1:55479/postgres", APP_DB_PROD_ALLOWED: undefined });
    expect(usingAppPostgres()).toBe(true);
  });

  it("accepts the Supabase project and the site as origins only with the switch", () => {
    vi.stubEnv("APP_DB_PROD_ALLOWED", "");
    expect(requireSupabaseOrigin("http://127.0.0.1:55471")).toBe("http://127.0.0.1:55471");
    expect(() => requireSupabaseOrigin("https://abcdefghijklmnopqrst.supabase.co")).toThrow();
    expect(() => requireAppOrigin("https://hiring.sojistudio.com", "https://hiring.sojistudio.com")).toThrow();
    vi.stubEnv("APP_DB_PROD_ALLOWED", "1");
    expect(requireSupabaseOrigin("https://abcdefghijklmnopqrst.supabase.co")).toBe("https://abcdefghijklmnopqrst.supabase.co");
    expect(requireAppOrigin("https://hiring.sojistudio.com", "https://hiring.sojistudio.com")).toBe("https://hiring.sojistudio.com");
    for (const bad of ["http://abcdefghijklmnopqrst.supabase.co", "https://abcdefghijklmnopqrst.supabase.co/path", "https://evil.example.com", "https://user@abcdefghijklmnopqrst.supabase.co"]) {
      expect(() => requireSupabaseOrigin(bad)).toThrow();
    }
    expect(() => requireAppOrigin("https://evil.example.com", "https://hiring.sojistudio.com")).toThrow();
  });
});
