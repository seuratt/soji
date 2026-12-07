import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Row = { id: string; email: string; wave: number | null; seat: number | null; confirmedAt: Date | null; forfeitedAt: Date | null; accountId: string | null };
const rows: Row[] = [];

/** Tiny in-memory stand-in for the ProWaitlist queries the price code makes. */
vi.mock("@/lib/prisma", () => ({
  prisma: {
    proWaitlist: {
      // Every field of an OR clause must match (`{ accountId: null, email }` only matches rows not linked to any account).
      findMany: vi.fn(async ({ where }: { where: { OR: Partial<Row>[] } }) =>
        rows.filter((r) => r.confirmedAt && where.OR.some((o) => Object.entries(o).every(([k, v]) => r[k as keyof Row] === v))),
      ),
      count: vi.fn(async () => rows.filter((r) => r.confirmedAt && r.wave === null).length),
      findFirst: vi.fn(async () => [...rows].filter((r) => r.wave !== null).sort((a, b) => b.wave! - a.wave! || b.seat! - a.seat!)[0] ?? null),
      findUnique: vi.fn(async ({ where }: { where: { email: string } }) => rows.find((r) => r.email === where.email) ?? null),
    },
  },
}));
vi.mock("@/lib/mailer", () => ({ sendMailStrict: vi.fn() }));

import { groupPriceFor, priceForEmail, seatsGiven } from "./waitlist";

const END = new Date("2026-12-01T10:00:00Z");
const DAY = 86_400_000;
const at = (ms: number) => new Date(END.getTime() + ms);
const acc = { id: "acc1", email: "a@example.test", plan: "TRIAL", trialEndsAt: END, founderWindowEndsAt: at(3 * DAY) };
const seat = (n: number, extra: Partial<Row> = {}): Row => ({ id: `r${n}`, email: `p${n}@example.test`, wave: n <= 50 ? 1 : 2, seat: n <= 50 ? n : n - 50, confirmedAt: new Date("2026-11-20T00:00:00Z"), forfeitedAt: null, accountId: null, ...extra });

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.stubEnv("APP_DB", "mysql");
  rows.length = 0;
});

describe("groupPriceFor", () => {
  it("founder in the window keeps 19 €", async () => {
    rows.push(seat(1, { email: acc.email }));
    expect(await groupPriceFor(acc, at(2 * DAY), true)).toMatchObject({ wave: 1, forfeited: false, price: { month: 1900 } });
  });
  it("founder past the window pays the open group (after the Black Friday deadline group 1 is closed → 24 €)", async () => {
    rows.push(seat(1, { email: acc.email }));
    // `at(3 * DAY)` is 4/12, past the 30/11 deadline (black-friday.ts): group 1 no longer takes newcomers.
    expect(await groupPriceFor(acc, at(3 * DAY), true)).toMatchObject({ forfeited: true, wave: 2, price: { month: 2400 } });
    for (let n = 2; n <= 50; n++) rows.push(seat(n));
    expect(await groupPriceFor(acc, at(3 * DAY), true)).toMatchObject({ forfeited: true, wave: 2, price: { month: 2400 } });
  });
  it("recorded forfeit: open group price, and every group full → 29 €", async () => {
    rows.push(seat(1, { email: acc.email, forfeitedAt: at(3 * DAY) }));
    for (let n = 2; n <= 100; n++) rows.push(seat(n));
    expect(await groupPriceFor({ ...acc, plan: "FREE" }, at(10 * DAY), true)).toMatchObject({ forfeited: true, wave: null, price: { month: 2900 } });
  });
  it("window switched off: a founder past the 3 days still keeps 19 €", async () => {
    rows.push(seat(1, { email: acc.email }));
    expect(await groupPriceFor(acc, at(10 * DAY), false)).toMatchObject({ wave: 1, forfeited: false, price: { month: 1900 } });
  });
  it("not on the list pays 29 € (DEC-9)", async () => {
    expect(await groupPriceFor(acc, at(-DAY), true)).toMatchObject({ wave: null, forfeited: false, price: { month: 2900 } });
  });
  it("a row linked to the account wins over the e-mail match", async () => {
    rows.push(seat(60, { email: acc.email }), seat(3, { email: "other@example.test", accountId: acc.id }));
    expect(await groupPriceFor(acc, at(-DAY), true)).toMatchObject({ wave: 1, price: { month: 1900 } });
  });
});

/**
 * Public launch (launch plan §5.7, Pedro 2026-12-07): with the waitlist gone from /pro, founders create their App account with
 * the e-mail they saved the seat with. The seat is matched by that e-mail at checkout (no step in between), so the account pays
 * its group's price.
 */
describe("founder signs up in the App with the founder-list e-mail", () => {
  const fresh = { id: "new-acc", plan: "FREE", trialEndsAt: null, founderWindowEndsAt: null };
  it("group 1 and group 2 seats keep 19 € / 24 € for a new account with the same e-mail", async () => {
    rows.push(seat(7, { email: "g1@example.test" }), seat(57, { email: "g2@example.test" }));
    expect(await groupPriceFor({ ...fresh, email: "g1@example.test" }, at(5 * DAY), true)).toMatchObject({ wave: 1, reservationId: "r7", forfeited: false, price: { month: 1900, year: 19000 } });
    expect(await groupPriceFor({ ...fresh, id: "acc-2", email: "g2@example.test" }, at(5 * DAY), true)).toMatchObject({ wave: 2, reservationId: "r57", price: { month: 2400, year: 24000 } });
  });
  it("matches whatever the case or spaces of the e-mail typed at sign-up (the list stores it lower-case)", async () => {
    rows.push(seat(3, { email: "ana.silva@example.test" }));
    expect(await groupPriceFor({ ...fresh, email: "  Ana.Silva@Example.TEST " }, at(5 * DAY), true)).toMatchObject({ wave: 1, price: { month: 1900 } });
  });
  it("a sign-up that never confirmed the list e-mail is not a founder (normal price)", async () => {
    rows.push(seat(4, { email: "pending@example.test", confirmedAt: null, wave: null, seat: null }));
    expect(await groupPriceFor({ ...fresh, email: "pending@example.test" }, at(5 * DAY), true)).toMatchObject({ wave: null, price: { month: 2900 } });
  });
  it("a seat already linked to another account is not taken by a new account with that e-mail", async () => {
    rows.push(seat(5, { email: "shared@example.test", accountId: "first-account" }));
    expect(await groupPriceFor({ ...fresh, email: "shared@example.test" }, at(5 * DAY), true)).toMatchObject({ wave: null, price: { month: 2900 } });
    expect(await groupPriceFor({ ...fresh, id: "first-account", email: "other@example.test" }, at(5 * DAY), true)).toMatchObject({ wave: 1, price: { month: 1900 } });
  });
  it("a different e-mail is not matched (the founder links the list e-mail on the Plan page instead)", async () => {
    rows.push(seat(6, { email: "list@example.test" }));
    expect(await groupPriceFor({ ...fresh, email: "app@example.test" }, at(5 * DAY), true)).toMatchObject({ wave: null, price: { month: 2900 } });
  });
});

describe("seats stay counted", () => {
  it("D1 (APP-555): group 1 past 50 never pushes the count into group 2", async () => {
    for (let n = 1; n <= 63; n++) rows.push({ ...seat(1), id: `g1-${n}`, email: `g1-${n}@example.test`, wave: 1, seat: n });
    expect(await seatsGiven()).toBe(50);
    rows.push({ ...seat(51), id: "g2-1", wave: 2, seat: 1 });
    expect(await seatsGiven()).toBe(51);
  });
  it("a forfeited seat is still counted as given (nobody inherits it)", async () => {
    rows.push(seat(1), seat(2, { forfeitedAt: at(0) }));
    expect(await seatsGiven()).toBe(2);
  });
  it("priceForEmail ignores a forfeited seat", async () => {
    rows.push(seat(1, { email: acc.email, forfeitedAt: at(0) }));
    expect(await priceForEmail(acc.email)).toMatchObject({ wave: null, price: { month: 2900 } });
  });
});
