import { describe, expect, it } from "vitest";
import { cleanJobRef, cleanSource, normalizeEmail, openWave, placeFor, priceForWave, tokenExpired, TOKEN_TTL_MS } from "./waves";

describe("placeFor", () => {
  it("fills group 1, then group 2, then nothing", () => {
    expect(placeFor(1)).toEqual({ wave: 1, seat: 1 });
    expect(placeFor(50)).toEqual({ wave: 1, seat: 50 });
    expect(placeFor(51)).toEqual({ wave: 2, seat: 1 });
    expect(placeFor(100)).toEqual({ wave: 2, seat: 50 });
    expect(placeFor(101)).toBeNull();
  });
  it("rejects bad positions", () => {
    expect(placeFor(0)).toBeNull();
    expect(placeFor(1.5)).toBeNull();
  });
});

describe("openWave", () => {
  it("shows the founder group while it has seats", () => {
    expect(openWave(0)).toMatchObject({ wave: 1, total: 50, taken: 0, left: 50, price: { month: 1900, year: 19000 } });
    expect(openWave(49)).toMatchObject({ wave: 1, taken: 49, left: 1 });
  });
  it("moves to group 2 at 50 confirmed", () => {
    expect(openWave(50)).toMatchObject({ wave: 2, taken: 0, left: 50, price: { month: 2400, year: 24000 } });
  });
  it("shows the normal price after both groups", () => {
    expect(openWave(100)).toMatchObject({ wave: null, left: 0, price: { month: 2900, year: 29000 } });
  });
});

describe("priceForWave", () => {
  it("keeps each group's price", () => {
    expect(priceForWave(1).month).toBe(1900);
    expect(priceForWave(2).year).toBe(24000);
    expect(priceForWave(null).month).toBe(2900);
    expect(priceForWave(7).month).toBe(2900);
  });
});

describe("helpers", () => {
  it("normalizes e-mails", () => {
    expect(normalizeEmail("  Ana@Example.COM ")).toBe("ana@example.com");
    expect(normalizeEmail("nope")).toBeNull();
    expect(normalizeEmail("a@b")).toBeNull();
    expect(normalizeEmail(42)).toBeNull();
  });
  it("expires links after 72 hours", () => {
    const at = new Date("2026-11-12T10:00:00Z");
    expect(tokenExpired(at, new Date(at.getTime() + TOKEN_TTL_MS - 1))).toBe(false);
    expect(tokenExpired(at, new Date(at.getTime() + TOKEN_TTL_MS + 1))).toBe(true);
  });
  it("accepts only known sources", () => {
    expect(cleanSource("job")).toBe("job");
    expect(cleanSource("match")).toBe("match");
    expect(cleanSource("<script>")).toBeNull();
  });
});

describe("cleanJobRef", () => {
  it("keeps SOJI and Tech row slugs from the apply popup", () => {
    expect(cleanJobRef("ai-trainer-portuguese-mercor")).toBe("ai-trainer-portuguese-mercor");
    expect(cleanJobRef(" tech:acme-backend-engineer ")).toBe("tech:acme-backend-engineer");
  });
  it("drops anything else", () => {
    expect(cleanJobRef("")).toBeNull();
    expect(cleanJobRef("../etc/passwd")).toBeNull();
    expect(cleanJobRef("<script>")).toBeNull();
    expect(cleanJobRef("a".repeat(201))).toBeNull();
    expect(cleanJobRef(42)).toBeNull();
  });
});

describe("apply popup source", () => {
  it("is accepted", () => expect(cleanSource("apply")).toBe("apply"));
});
