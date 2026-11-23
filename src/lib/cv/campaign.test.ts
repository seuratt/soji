import { describe, expect, it } from "vitest";
import { normalizeCode, promoCents, quoteCampaign } from "./campaign";

describe("campaign SOJICV", () => {
  it("takes 60% off whole cents: 9 -> 3.60 and 15 -> 6", () => {
    expect(quoteCampaign(900, true, "SOJICV")).toMatchObject({ discountCents: 540, finalCents: 360, applied: true });
    expect(quoteCampaign(1500, true, "SOJICV")).toMatchObject({ discountCents: 900, finalCents: 600, applied: true });
  });

  it("follows the effective price, regional ones included", () => {
    expect(quoteCampaign(500, true, "SOJICV").finalCents).toBe(200);
    expect(quoteCampaign(800, true, "SOJICV").finalCents).toBe(320);
    expect(promoCents(900)).toBe(360);
  });

  it("tolerates case and surrounding spaces, nothing else", () => {
    expect(normalizeCode("  sojicv ")).toBe("SOJICV");
    expect(quoteCampaign(900, true, " sojicv ").applied).toBe(true);
    expect(quoteCampaign(900, true, "SOJI CV").applied).toBe(false);
    expect(quoteCampaign(900, true, "SOJICV2").invalid).toBe(true);
  });

  it("never discounts without the code, or when the campaign is off", () => {
    expect(quoteCampaign(900, true, "")).toMatchObject({ applied: false, finalCents: 900, invalid: false });
    expect(quoteCampaign(900, true, null).finalCents).toBe(900);
    expect(quoteCampaign(900, false, "SOJICV")).toMatchObject({ applied: false, finalCents: 900, discountCents: 0 });
  });

  it("keeps the charged amount an integer for any configured price", () => {
    for (const base of [100, 333, 999, 1234, 5001]) {
      const q = quoteCampaign(base, true, "SOJICV");
      expect(Number.isInteger(q.finalCents)).toBe(true);
      expect(q.finalCents + q.discountCents).toBe(base);
    }
  });
});
