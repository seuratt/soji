import { NextRequest, NextResponse } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

/**
 * Cutover tooling against an isolated MySQL: App/Academy maintenance through the proxy (pages, actions, APIs, bypass cookie),
 * Stripe events deferred during maintenance, and the production rollback guard. Never touches real Stripe or Supabase.
 */
const MYSQL = process.env.DATABASE_URL ?? "";
// Locale routing is not under test here; only the maintenance branch of the proxy is.
vi.mock("next-intl/middleware", () => ({ default: () => () => NextResponse.next() }));

describe.skipIf(process.env.SOJI_TRANSITION_TEST !== "1")("cutover tooling (maintenance, webhook scope, rollback guard)", () => {
  let m: typeof import("./maintenance");
  let proxy: (req: NextRequest) => Promise<Response>;
  const set = async (value: string) => {
    await prisma.appSetting.upsert({ where: { key: "app_maintenance_until" }, create: { key: "app_maintenance_until", value }, update: { value } });
    m.resetMaintenanceCache();
  };
  const hit = (path: string, init: { method?: string; cookie?: string } = {}) =>
    proxy(new NextRequest(`http://localhost:3000${path}`, { method: init.method ?? "GET", headers: init.cookie ? { cookie: init.cookie } : {} }));

  beforeAll(async () => {
    const url = new URL(MYSQL);
    if (url.hostname !== "127.0.0.1" || url.pathname !== "/soji_transition_test" || process.env.APP_DB !== "mysql") throw new Error("Use the isolated soji_transition_test database");
    vi.stubEnv("AUTH_SECRET", "transition-test-secret");
    m = await import("./maintenance");
    proxy = (await import("@/proxy")).default as never;
  });
  beforeEach(() => set(""));
  afterAll(async () => {
    await prisma.appSetting.deleteMany({ where: { key: "app_maintenance_until" } });
    vi.unstubAllEnvs();
  });

  it("serves the App normally while maintenance is off", async () => {
    expect((await hit("/pt/app/help")).status).not.toBe(503);
    expect((await hit("/api/cron/app-weekly", { method: "POST" })).status).not.toBe(503);
  });

  it("answers 503 for App and Academy pages, actions and APIs, in the visitor's language, and leaves the site alone", async () => {
    const until = new Date(Date.now() + 45 * 60_000);
    await set(until.toISOString());
    const page = await hit("/pt/app/applications");
    expect(page.status).toBe(503);
    expect(Number(page.headers.get("retry-after"))).toBeGreaterThan(2000);
    const html = await page.text();
    expect(html).toContain('lang="pt"');
    expect(html).toContain("A SOJI App está a mudar de casa");
    expect(html).toContain('<meta name="robots" content="noindex">');
    expect((await (await hit("/es/academy")).text())).toContain("SOJI App se está mudando");
    expect((await hit("/app/settings", { method: "POST" })).status).toBe(503); // server actions
    expect((await hit("/pt/ajuda-soji-app")).status).toBe(503);
    expect((await hit("/auth/callback")).status).toBe(503);
    expect((await hit("/api/app/agent/claim", { method: "POST" })).status).toBe(503);
    expect((await hit("/api/cron/app-support", { method: "POST" })).status).toBe(503);
    // The public site and its APIs stay up.
    for (const path of ["/pt", "/pt/vagas", "/api/jobs", "/api/cron/jobs-mirror", "/api/webhooks/stripe"]) {
      expect([path, (await hit(path, { method: path.startsWith("/api") ? "POST" : "GET" })).status]).not.toEqual([path, 503]);
    }
  });

  it("lets the operator who opened this window check the App, and no one with an older cookie", async () => {
    const value = new Date(Date.now() + 30 * 60_000).toISOString();
    await set(value);
    expect((await hit("/pt/app", { cookie: `${m.BYPASS_COOKIE}=${m.bypassToken(value)}` })).status).not.toBe(503);
    expect((await hit("/pt/app", { cookie: `${m.BYPASS_COOKIE}=${m.bypassToken("2026-01-01T00:00:00.000Z")}` })).status).toBe(503);
    expect((await hit("/pt/app", { cookie: `${m.BYPASS_COOKIE}=nonsense` })).status).toBe(503);
  });

  it("defers only App and Academy Stripe events", async () => {
    const { appRelated } = await import("./stripe-event-scope");
    const stripe = { checkout: { sessions: { list: vi.fn(async () => ({ data: [{ metadata: { kind: "academy" } }] })) } } };
    const ev = (type: string, object: object) => ({ type, data: { object } }) as never;
    expect(await appRelated(ev("customer.subscription.updated", {}), stripe as never)).toBe(true);
    expect(await appRelated(ev("invoice.paid", {}), stripe as never)).toBe(true);
    expect(await appRelated(ev("checkout.session.completed", { metadata: { kind: "app" } }), stripe as never)).toBe(true);
    expect(await appRelated(ev("checkout.session.completed", { metadata: { kind: "cv" } }), stripe as never)).toBe(false);
    expect(await appRelated(ev("charge.refunded", { payment_intent: "pi_academy" }), stripe as never)).toBe(true);
    stripe.checkout.sessions.list.mockResolvedValueOnce({ data: [{ metadata: { kind: "cv" } }] });
    expect(await appRelated(ev("charge.refunded", { payment_intent: "pi_site" }), stripe as never)).toBe(false);
  });

  it("refuses a rollback outside the rehearsal unless the switch, the confirmation and (for a copy) maintenance are all there", async () => {
    const { requireRollbackTarget, PROD_ROLLBACK_CONFIRMATION } = await import("../../../scripts/lib/supabase-rollback");
    await expect(requireRollbackTarget(true, {} as NodeJS.ProcessEnv)).rejects.toThrow(/SOJI_ROLLBACK_PROD/);
    await expect(requireRollbackTarget(true, { SOJI_ROLLBACK_PROD: PROD_ROLLBACK_CONFIRMATION } as unknown as NodeJS.ProcessEnv)).rejects.toThrow(/APP_DB_PROD_ALLOWED/);
    await expect(requireRollbackTarget(true, { SOJI_ROLLBACK_PROD: "yes", APP_DB_PROD_ALLOWED: "1" } as unknown as NodeJS.ProcessEnv)).rejects.toThrow();
  });

  it("refuses the production copy unless the App is on Supabase, the confirmation is exact and maintenance is on", async () => {
    const { requireCopyTarget, PROD_COPY_CONFIRMATION } = await import("./cutover-copy");
    const POOLER = "postgresql://postgres.abcdefghijklmnopqrst:x@aws-0-eu-west-1.pooler.supabase.com:5432/postgres";
    const prod = (o: Record<string, string>) => ({ NODE_ENV: "production", ...o }) as unknown as NodeJS.ProcessEnv;
    // Still on MySQL (no switch): refused, whatever is typed.
    await expect(requireCopyTarget(PROD_COPY_CONFIRMATION, prod({}))).rejects.toThrow(/APP_DB=supabase/);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_DB", "supabase");
    vi.stubEnv("APP_DB_PROD_ALLOWED", "1");
    vi.stubEnv("SUPABASE_DB_URL", POOLER);
    const env = prod({ APP_DB: "supabase", APP_DB_PROD_ALLOWED: "1", SUPABASE_DB_URL: POOLER });
    await expect(requireCopyTarget("copiar", env)).rejects.toThrow(/Confirmação errada/);
    await set("");
    await expect(requireCopyTarget(PROD_COPY_CONFIRMATION, env)).rejects.toThrow(/manutenção/);
    await set(new Date(Date.now() + 30 * 60_000).toISOString());
    await expect(requireCopyTarget(PROD_COPY_CONFIRMATION, env)).resolves.toBe("production");
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_DB", "mysql");
    vi.stubEnv("APP_DB_PROD_ALLOWED", "");
  });

  // Last: restoring the spy leaves Prisma's appSetting delegate unusable for later tests in this file.
  it("treats a failed read as off, so the switch can never take pages down by itself", async () => {
    await set(new Date(Date.now() + 60_000).toISOString());
    const spy = vi.spyOn(prisma.appSetting, "findUnique").mockRejectedValueOnce(new Error("db down"));
    m.resetMaintenanceCache();
    expect((await m.readMaintenance()).on).toBe(false);
    spy.mockRestore();
  });
});
