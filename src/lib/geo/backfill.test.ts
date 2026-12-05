import { describe, expect, it } from "vitest";
import { inWindow, planGeoFix } from "../../../scripts/world-backfill-geo";

describe("world-backfill-geo (plan only, never run against a server in tests)", () => {
  it("repairs state codes and leaves right rows alone", () => {
    expect(planGeoFix({ id: "1", location: "Charlotte, NC, United States", country: "NC", countries: '["NC","US"]', regions: "" })?.to).toMatchObject({ country: "US", countries: ["US"] });
    expect(planGeoFix({ id: "2", location: "Nouméa, NC", country: "NC", countries: ["NC"], regions: "" })).toBeNull();
    expect(planGeoFix({ id: "3", location: "AZ", country: "AZ", countries: ["AZ"], regions: "" })?.to).toEqual({ country: "", countries: [], regions: "" });
    expect(planGeoFix({ id: "4", location: "Kota Medan", country: "ID", countries: ["ID"], regions: ",AS," })).toBeNull();
    expect(planGeoFix({ id: "5", location: "Zwolle, NL, 8041AH", country: "CA", countries: ["CA"], regions: "" })?.to.country).toBe("NL");
    expect(planGeoFix({ id: "6", location: "Worldwide", country: "", countries: ["worldwide"], regions: ",WW," })).toBeNull();
  });
  it("runs only 02:00–05:00 UTC and never during the nightly load", () => {
    expect(inWindow(new Date("2026-12-06T02:30:00Z"))).toBe(true);
    expect(inWindow(new Date("2026-12-06T05:00:00Z"))).toBe(false);
    expect(inWindow(new Date("2026-12-06T14:00:00Z"))).toBe(false);
    expect(inWindow(new Date("2026-12-06T14:00:00Z"), true)).toBe(true);
    expect(inWindow(new Date("2026-12-06T22:00:00Z"), true)).toBe(false);
  });
});
