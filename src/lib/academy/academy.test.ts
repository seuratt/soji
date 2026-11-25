import { describe, expect, it } from "vitest";
import { academyPrice, parseAcademySettings } from "./settings";
import { hashPassword, hashToken, isCertificateCode, newCertificateCode, newSecret, newVoucherCode, passwordProblem, verifyPassword } from "./crypto";
import { canTakeExam, hasPaid, moduleDone, nextStep, stepAccess, type ModuleLike } from "./access";

const settings = (o: Record<string, string> = {}) => parseAcademySettings((k) => o[k]);

describe("academy settings and price", () => {
  it("is off by default and uses the normal price", () => {
    const s = settings();
    expect(s.enabled).toBe(false);
    expect(s.voucherLevel).toBe(1); // Market Match pack withdrawn 2026-11-25: vouchers are for the CV Rebuild
    expect(academyPrice(s)).toMatchObject({ amountCents: 3900, launch: false, regularCents: null });
  });
  it("uses the launch price only before the end date, and shows the normal price only then", () => {
    const s = settings({ academy_launch_price_until: "2026-12-31T23:59:00Z" });
    expect(academyPrice(s, new Date("2026-12-01"))).toMatchObject({ amountCents: 2900, launch: true, regularCents: 3900 });
    expect(academyPrice(s, new Date("2027-01-01"))).toMatchObject({ amountCents: 3900, launch: false, regularCents: null });
  });
  it("never shows a 'launch price' that is not lower than the normal one", () => {
    const s = settings({ academy_launch_price_until: "2030-01-01", academy_launch_price_cents: "4900" });
    expect(academyPrice(s, new Date("2026-12-01")).launch).toBe(false);
  });
  it("ignores bad values and keeps the defaults", () => {
    const s = settings({ academy_price_cents: "abc", academy_launch_price_until: "not a date", academy_voucher_level: "9" });
    expect(s.priceCents).toBe(3900);
    expect(s.launchUntil).toBeNull();
    expect(s.voucherLevel).toBe(1); // Market Match pack withdrawn 2026-11-25: vouchers are for the CV Rebuild
  });
});

describe("academy crypto", () => {
  it("hashes passwords with a salt and verifies them", () => {
    const a = hashPassword("correct horse battery");
    const b = hashPassword("correct horse battery");
    expect(a).not.toBe(b);
    expect(a).not.toContain("correct horse");
    expect(verifyPassword("correct horse battery", a)).toBe(true);
    expect(verifyPassword("wrong password here", a)).toBe(false);
    expect(verifyPassword("anything at all", null)).toBe(false);
  });
  it("checks password rules", () => {
    expect(passwordProblem("short")).toBe("too_short");
    expect(passwordProblem("aaaaaaaaaaaa")).toBe("too_weak");
    expect(passwordProblem("x".repeat(201))).toBe("too_long");
    expect(passwordProblem("a decent passphrase")).toBeNull();
  });
  it("stores only the hash of a secret", () => {
    const s = newSecret();
    expect(s).toHaveLength(64);
    expect(hashToken(s)).not.toBe(s);
    expect(hashToken(s)).toBe(hashToken(s));
  });
  it("makes random 12-character certificate codes without look-alikes", () => {
    const codes = new Set(Array.from({ length: 500 }, () => newCertificateCode()));
    expect(codes.size).toBe(500);
    for (const c of codes) expect(isCertificateCode(c)).toBe(true);
    expect(isCertificateCode("ABCDEFGHJKM0")).toBe(false);
    expect(isCertificateCode("short")).toBe(false);
    expect(newVoucherCode()).toMatch(/^ACAD-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });
});

const mods: ModuleLike[] = [
  { id: "m1", order: 1, published: true, steps: [{ id: "a1", order: 1 }, { id: "a2", order: 2 }, { id: "a3", order: 3 }] },
  { id: "m2", order: 2, published: true, steps: [{ id: "b1", order: 1 }, { id: "b2", order: 2 }, { id: "b3", order: 3 }] },
  { id: "m9", order: 9, published: false, steps: [{ id: "z1", order: 1 }] },
];
const paid = { paidAt: new Date(), refundedAt: null };

describe("academy access and progress", () => {
  it("opens free modules and sample steps to everyone, and paid steps only after payment", () => {
    expect(stepAccess({ learner: null, moduleFree: true, stepFree: false })).toBe("open");
    expect(stepAccess({ learner: null, moduleFree: false, stepFree: true })).toBe("open");
    expect(stepAccess({ learner: null, moduleFree: false, stepFree: false })).toBe("locked");
    expect(stepAccess({ learner: { paidAt: null, refundedAt: null }, moduleFree: false, stepFree: false })).toBe("locked");
    expect(stepAccess({ learner: paid, moduleFree: false, stepFree: false })).toBe("open");
  });
  it("locks again after a refund", () => {
    expect(hasPaid({ paidAt: new Date(), refundedAt: new Date() })).toBe(false);
    expect(stepAccess({ learner: { paidAt: new Date(), refundedAt: new Date() }, moduleFree: false, stepFree: false })).toBe("locked");
  });
  it("returns to the first step not done: 3 steps done today, the 4th next week", () => {
    expect(nextStep(mods, new Set())).toEqual({ moduleId: "m1", stepId: "a1" });
    expect(nextStep(mods, new Set(["a1", "a2", "a3"]))).toEqual({ moduleId: "m2", stepId: "b1" });
    expect(nextStep(mods, new Set(["a1", "a2", "a3", "b1", "b2", "b3"]))).toBeNull();
  });
  it("counts a module done only when all its steps are done", () => {
    expect(moduleDone(mods[0], new Set(["a1", "a2"]))).toBe(false);
    expect(moduleDone(mods[0], new Set(["a1", "a2", "a3"]))).toBe(true);
  });
  it("opens the exam only when every published module is done and the learner paid", () => {
    const all = new Set(["a1", "a2", "a3", "b1", "b2", "b3"]);
    expect(canTakeExam(mods, all, paid)).toBe(true);
    expect(canTakeExam(mods, all, null)).toBe(false);
    expect(canTakeExam(mods, new Set(["a1", "a2", "a3"]), paid)).toBe(false);
    expect(canTakeExam([], new Set(), paid)).toBe(false);
  });
});

import { drawExam, isCorrect, parseCorrect, percent, weakTopics } from "./grading";

describe("academy grading", () => {
  it("parses the stored answers", () => {
    expect(parseCorrect("2", "single")).toEqual([2]);
    expect(parseCorrect("[1]", "single")).toEqual([1]);
    expect(parseCorrect("[0,2]", "multiple")).toEqual([0, 2]);
    expect(parseCorrect("nope", "multiple")).toBeNull();
    expect(parseCorrect("[]", "multiple")).toBeNull();
  });
  it("grades single, multiple and order with no partial credit", () => {
    expect(isCorrect("single", [1], 1, 4)).toBe(true);
    expect(isCorrect("single", [1], 2, 4)).toBe(false);
    expect(isCorrect("single", [1], [1, 2], 4)).toBe(false);
    expect(isCorrect("multiple", [0, 2], [2, 0], 4)).toBe(true);
    expect(isCorrect("multiple", [0, 2], [0], 4)).toBe(false);
    expect(isCorrect("multiple", [0, 2], [0, 2, 3], 4)).toBe(false);
    expect(isCorrect("multiple", [0, 2], [0, 0], 4)).toBe(false);
    expect(isCorrect("order", [2, 0, 1], [2, 0, 1], 3)).toBe(true);
    expect(isCorrect("order", [2, 0, 1], [0, 2, 1], 3)).toBe(false);
  });
  it("refuses out-of-range and missing answers", () => {
    expect(isCorrect("single", [1], 9, 4)).toBe(false);
    expect(isCorrect("single", [1], -1, 4)).toBe(false);
    expect(isCorrect("single", [1], null, 4)).toBe(false);
    expect(isCorrect("single", [1], 1.5 as unknown as number, 4)).toBe(false);
  });
  it("computes a percentage", () => {
    expect(percent(23, 30)).toBe(77);
    expect(percent(0, 0)).toBe(0);
  });
  it("draws an exam of the right size, without repeats, spread over topics, and prefers new questions on a retry", () => {
    const pool = Array.from({ length: 60 }, (_, i) => ({ id: `q${i}`, topic: `t${i % 6}` }));
    const first = drawExam(pool, 30);
    expect(first).toHaveLength(30);
    expect(new Set(first).size).toBe(30);
    const topics = new Set(first.map((id) => pool.find((q) => q.id === id)!.topic));
    expect(topics.size).toBe(6);
    const second = drawExam(pool, 30, new Set(first));
    expect(second.filter((id) => first.includes(id))).toHaveLength(0);
    const small = drawExam(pool.slice(0, 20), 30);
    expect(small).toHaveLength(20);
    const reuse = drawExam(pool.slice(0, 40), 30, new Set(first.filter((id) => pool.slice(0, 40).some((q) => q.id === id))));
    expect(reuse).toHaveLength(30);
  });
  it("lists weak topics worst first", () => {
    const items = [
      { topic: "A", right: false }, { topic: "A", right: false },
      { topic: "B", right: true }, { topic: "B", right: false }, { topic: "B", right: false },
      { topic: "C", right: true }, { topic: "C", right: true },
    ];
    expect(weakTopics(items)).toEqual(["A", "B"]);
  });
});

import { renderCertificatePdf } from "./certificate-pdf";
import { initials, publicName } from "./certificate";
import { PDFDocument } from "pdf-lib";

describe("certificate", () => {
  const base = { code: "ABCDEFGHJKMN", issuedAt: new Date("2026-12-01T10:00:00Z"), version: "1.0", verifyUrl: "https://hiring.sojistudio.com/verify/ABCDEFGHJKMN" };
  it("renders a one-page A4 landscape PDF, in every language, even with unusual names", async () => {
    for (const locale of ["en", "pt", "es"] as const) {
      for (const name of ["Maria da Silva", "José Ângelo Ñandú Çelik", "李小龍 Bruce", "A".repeat(120)]) {
        const bytes = await renderCertificatePdf({ ...base, name, locale });
        expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe("%PDF-");
        const doc = await PDFDocument.load(bytes);
        expect(doc.getPageCount()).toBe(1);
        const { width, height } = doc.getPage(0).getSize();
        expect(width).toBeGreaterThan(height);
      }
    }
  });
  it("shows initials by default and the full name only by choice, and nothing after account deletion", () => {
    expect(initials("Maria da Silva Costa")).toBe("M. S. C.");
    expect(publicName({ displayName: "Maria da Silva" }, false)).toBe("M. S.");
    expect(publicName({ displayName: "Maria da Silva" }, true)).toBe("Maria da Silva");
    expect(publicName({ displayName: null }, true)).toBeNull();
  });
});

describe("Academy access through the SOJI App subscription (APP-230)", () => {
  const future = new Date(Date.now() + 10 * 86_400_000);
  const past = new Date(Date.now() - 10 * 86_400_000);
  it("an active subscription or trial opens the paid course", () => {
    expect(hasPaid({ paidAt: null, refundedAt: null, plan: "ACTIVE", currentPeriodEnd: future })).toBe(true);
    expect(hasPaid({ paidAt: null, refundedAt: null, plan: "TRIAL", trialEndsAt: future })).toBe(true);
  });
  it("free plan, ended period or no plan field → only a course purchase counts", () => {
    expect(hasPaid({ paidAt: null, refundedAt: null, plan: "FREE" })).toBe(false);
    expect(hasPaid({ paidAt: null, refundedAt: null, plan: "CANCELED_UNTIL_END", currentPeriodEnd: past })).toBe(false);
    expect(hasPaid({ paidAt: null, refundedAt: null })).toBe(false);
    expect(hasPaid({ paidAt: past, refundedAt: null, plan: "FREE" })).toBe(true);
  });
});
