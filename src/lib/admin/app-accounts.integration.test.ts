import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { readAppAccounts } from "./app-accounts";
import { accountDetailHref, accountsHref, parseAccountsParams } from "./app-accounts-config";

let operator: { id: string; email: string } | null;
vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));

describe.skipIf(process.env.SOJI_APP133_MYSQL_TEST !== "1")("APP-133 accounts against isolated MySQL", () => {
  const prefix = `app133-${randomUUID().slice(0, 8)}`;
  const users: NonNullable<typeof operator>[] = [];
  const now = Date.now();
  const at = (days: number) => new Date(now + days * 86_400_000);
  let connected = false;
  const email = (local: string) => `${prefix}-${local}@example.test`;
  const expectedApp = 132;

  const special: Prisma.AcademyLearnerCreateManyInput[] = [
    { name: "Ágata Antiga", email: email("historic"), src: "app", createdAt: at(-100) },
    { name: "Legado App", email: email("legacy"), src: "academy", onboardingStep: 1 },
    { name: "Origem ausente", email: email("unknown"), src: null, onboardingStep: 2 },
    { name: "Trial expirado", email: email("used"), src: "academy", plan: "TRIAL", trialUsedAt: at(-10), trialEndsAt: at(-3) },
    { name: "PRO expirado", email: email("expired"), src: "app", plan: "PAST_DUE", trialUsedAt: at(-10), currentPeriodEnd: at(-3), stripeSubId: `sub-${prefix}-expired` },
    { name: "PRO em tolerância", email: email("grace"), src: "app", plan: "PAST_DUE", currentPeriodEnd: at(-1), stripeSubId: `sub-${prefix}-grace` },
    { name: "Em lista de espera", email: email("waiting"), src: "academy", waitlistAt: at(-5) },
    { name: "Verificação pendente 100% _real", email: email("pending"), src: "app", checkoutRef: prefix },
    { name: "Verificação pendente 100x areal", email: email("wildcard"), src: "app" },
    { name: "Academy puro", email: email("academy"), src: "academy", paidAt: at(-10) },
    { name: "Legado sem origem", email: email("unknown-academy"), src: null },
    // APP-136: offered PRO is its own state; an ended offer reads as read-only; Stripe still wins over a running offer.
    { name: "PRO oferecido", email: email("offered"), src: "academy", proGrantEndsAt: at(10) },
    { name: "Oferta terminada", email: email("offer-ended"), src: "academy", proGrantEndsAt: at(-1) },
    { name: "Paga com oferta", email: email("offer-paid"), src: "app", plan: "ACTIVE", currentPeriodEnd: at(20), stripeSubId: `sub-${prefix}-paid`, proGrantEndsAt: at(10) },
    { name: "Conta desativada com dados antigos", email: email("removed"), src: "app", deletedAt: at(-1), plan: "ACTIVE" },
  ];

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.protocol !== "mysql:" || url.hostname !== "127.0.0.1" || url.pathname !== "/soji_app133_integration" ||
        url.searchParams.has("socket") || process.env.APP_DB !== "mysql") throw new Error("Use only the isolated local APP-133 MySQL database");
    connected = true;
    for (const [name, grants] of [["manager", ["accounts:manage"]], ["pilot", ["accounts:manage", "pilot:admin"]], ["support", ["support:operate"]], ["billing", ["billing:read"]]] as const) {
      users.push(await prisma.user.create({
        data: { email: email(name), password: "synthetic", appAdminCapabilities: [...grants] },
        select: { id: true, email: true },
      }));
    }
    const accounts: Prisma.AcademyLearnerCreateManyInput[] = Array.from({ length: 120 }, (_, i) => ({
      name: `Conta ${String(i).padStart(3, "0")}`, email: email(String(i).padStart(3, "0")), src: "app",
      createdAt: new Date(now - (i % 3) * 3600_000), emailVerifiedAt: i % 2 ? at(-1) : null,
    }));
    await prisma.academyLearner.createMany({ data: [...accounts, ...special] });
  });

  afterAll(async () => {
    if (!connected) return;
    await prisma.academyLearner.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.user.deleteMany({ where: { id: { in: users.map(u => u.id) } } });
    await prisma.$disconnect();
  });

  it("searches the full App population, paginates and sorts with stable tie breaks", async () => {
    operator = users[0];
    const baseline = await readAppAccounts({});
    expect(baseline).toMatchObject({ total: expectedApp, pages: 7, filters: { page: 1 } });
    expect(baseline.rows).toHaveLength(20);
    expect(baseline.rows.some(row => row.email === email("historic"))).toBe(false);
    expect((await readAppAccounts({ q: "  ÁGATA ANTIGA " })).rows.map(row => row.email)).toEqual([email("historic")]);
    expect((await readAppAccounts({ q: "100% _real" })).rows.map(row => row.email)).toEqual([email("pending")]);
    const first = await readAppAccounts({ sort: "email", size: "50", q: prefix });
    const next = await readAppAccounts({ sort: "email", size: "50", q: prefix, page: "2" });
    const last = await readAppAccounts({ sort: "email", size: "50", q: prefix, page: "999" });
    expect([first.rows.length, next.rows.length, last.rows.length, last.filters.page]).toEqual([50, 50, 32, 3]);
    const sorted = [...first.rows, ...next.rows, ...last.rows].map(row => row.email);
    expect(new Set(sorted).size).toBe(expectedApp);
    expect(sorted).toEqual([...sorted].sort());
    expect((await readAppAccounts({ size: "100", sort: "email_desc" })).rows[0].email).toBe(sorted.at(-1));
  });

  it("filters on effective access, verified email and the recorded origin", async () => {
    operator = users[0];
    const readOnly = await readAppAccounts({ state: "readonly" });
    expect(readOnly.rows.map(row => row.email).sort()).toEqual([email("expired"), email("offer-ended"), email("used")]);
    const offered = await readAppAccounts({ state: "offered" });
    expect(offered.rows).toEqual([expect.objectContaining({ email: email("offered"), state: "offered", hasStripeSubscription: false })]);
    expect((await readAppAccounts({ state: "active" })).rows.map(row => row.email)).toContain(email("offer-paid"));
    expect((await readAppAccounts({ state: "free" })).rows.map(row => row.email)).not.toContain(email("offered"));
    const late = await readAppAccounts({ state: "late" });
    expect(late.rows).toEqual([expect.objectContaining({ email: email("grace"), state: "late", hasStripeSubscription: true })]);
    expect(JSON.stringify(late)).not.toContain(`sub-${prefix}`);
    const legacy = await readAppAccounts({ origin: "academy", verification: "pending" });
    expect(legacy.rows.map(row => row.email).sort()).toEqual([email("legacy"), email("offer-ended"), email("offered"), email("used"), email("waiting")]);
    expect((await readAppAccounts({ origin: "unknown" })).rows).toEqual([expect.objectContaining({ email: email("unknown"), origin: "unknown" })]);
    expect((await readAppAccounts({ verification: "confirmed" })).total).toBe(60);
    expect((await readAppAccounts({ scope: "academy" })).rows.map(row => row.email).sort()).toEqual([email("academy"), email("unknown-academy")]);
  });

  it("checks grants before listing or exposing a deactivated record", async () => {
    operator = null;
    await expect(readAppAccounts({})).rejects.toThrow("NEXT_REDIRECT");
    for (const user of users.slice(2)) {
      operator = user;
      await expect(readAppAccounts({})).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    }
    operator = users[0];
    await expect(readAppAccounts({ scope: "disabled" })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    operator = users[1];
    const disabled = await readAppAccounts({ scope: "disabled", q: "dados antigos", origin: "app" });
    expect(disabled).toMatchObject({ total: 1, rows: [], disabledRows: [{ key: "0", disabledAt: expect.any(Date) }] });
    expect(JSON.stringify(disabled)).not.toMatch(/dados antigos|example\.test/);
  });
});

it("preserves approved filter state in the existing account detail link", () => {
  const filters = parseAccountsParams({ q: "Rita & João", origin: "academy", sort: "name", size: "50", page: "2" });
  const detail = new URL(accountDetailHref("safe-account", filters), "https://example.test");
  expect(detail.pathname).toBe("/admin/app/safe-account");
  expect(detail.searchParams.get("from")).toBe("accounts");
  expect(accountsHref(parseAccountsParams(Object.fromEntries(detail.searchParams)))).toBe(accountsHref(filters));
  expect(accountsHref(parseAccountsParams({ scope: ["disabled", "app"], page: "-2", sort: "constructor", size: "999" }))).toBe(accountsHref());
});
