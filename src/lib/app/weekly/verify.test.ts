import { describe, expect, it } from "vitest";
import { verifyJob } from "./verify";

const NOW = new Date("2026-11-10T10:00:00Z");
const ok = { active: true, verifiedAt: new Date("2026-11-09T10:00:00Z"), referralUrl: "https://work.mercor.com/jobs/x?ref=soji", text: "Rate AI answers in Portuguese." };

describe("verifyJob", () => {
  it("all checks pass → verified", () => {
    expect(verifyJob(ok, NOW)).toMatchObject({ verified: true, exclude: false, checks: { open: true, officialDomain: true, noPaymentAsked: true, recent: true } });
  });
  it("unknown domain or stale check → no badge, still shown", () => {
    expect(verifyJob({ ...ok, referralUrl: "https://mercor.com.evil.test/x" }, NOW)).toMatchObject({ verified: false, exclude: false });
    expect(verifyJob({ ...ok, verifiedAt: new Date("2026-10-01T00:00:00Z") }, NOW).verified).toBe(false);
  });
  it("asks for money or closed → excluded", () => {
    expect(verifyJob({ ...ok, text: "A small registration fee is required." }, NOW).exclude).toBe(true);
    expect(verifyJob({ ...ok, text: "Paga uma taxa de inscrição de 20 €." }, NOW).exclude).toBe(true);
    expect(verifyJob({ ...ok, active: false }, NOW).exclude).toBe(true);
  });
});
