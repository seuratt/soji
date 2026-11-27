import { describe, expect, it } from "vitest";
import { tzFromText } from "./settings-screen";

const zones = ["Europe/Lisbon", "America/Sao_Paulo", "Asia/Kolkata", "America/Argentina/Buenos_Aires", "Europe/London", "Atlantic/Madeira", "America/Indiana/Indianapolis"];

describe("tzFromText (APP-532 A QA M1)", () => {
  it("accepts the IANA id in any case, with spaces or underscores", () => {
    expect(tzFromText("Europe/Lisbon", zones)).toBe("Europe/Lisbon");
    expect(tzFromText("america/sao paulo", zones)).toBe("America/Sao_Paulo");
  });
  it("accepts a city that matches exactly one zone, ignoring accents", () => {
    expect(tzFromText("Lisbon", zones)).toBe("Europe/Lisbon");
    expect(tzFromText("São Paulo", zones)).toBe("America/Sao_Paulo");
    expect(tzFromText("buenos aires", zones)).toBe("America/Argentina/Buenos_Aires");
  });
  it("refuses unknown or empty text", () => {
    expect(tzFromText("Atlantis", zones)).toBeNull();
    expect(tzFromText("  ", zones)).toBeNull();
  });
  it("refuses a city shared by two zones", () => {
    expect(tzFromText("Lisbon", [...zones, "Fake/Lisbon"])).toBeNull();
  });
});
