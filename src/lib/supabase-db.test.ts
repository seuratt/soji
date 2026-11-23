import { describe, expect, it } from "vitest";
import { appDbTarget, supabaseDbUrl } from "./supabase-db";

describe("supabaseDbUrl", () => {
  it("adds pgbouncer and a small pool to the pooler URL", () => {
    expect(supabaseDbUrl("postgresql://u:p@host:6543/postgres")).toBe("postgresql://u:p@host:6543/postgres?pgbouncer=true&connection_limit=5&pool_timeout=20");
  });
  it("session-mode URL (5432) gets the pool settings but no pgbouncer flag", () => {
    expect(supabaseDbUrl("postgresql://u:p@host:5432/postgres")).toBe("postgresql://u:p@host:5432/postgres?connection_limit=5&pool_timeout=20");
  });
  it("keeps what is already set", () => {
    expect(supabaseDbUrl("postgresql://h/db?pgbouncer=true&connection_limit=2&pool_timeout=5")).toBe("postgresql://h/db?pgbouncer=true&connection_limit=2&pool_timeout=5");
    expect(supabaseDbUrl("postgresql://h:6543/db?sslmode=require")).toBe("postgresql://h:6543/db?sslmode=require&pgbouncer=true&connection_limit=5&pool_timeout=20");
  });
  it("is undefined without a URL", () => expect(supabaseDbUrl("")).toBeUndefined());
});

describe("appDbTarget", () => {
  it("is mysql unless APP_DB=supabase", () => {
    expect(appDbTarget({} as unknown as NodeJS.ProcessEnv)).toBe("mysql");
    expect(appDbTarget({ APP_DB: "SUPABASE" } as unknown as NodeJS.ProcessEnv)).toBe("mysql");
    expect(appDbTarget({ APP_DB: "supabase" } as unknown as NodeJS.ProcessEnv)).toBe("supabase");
  });
});
