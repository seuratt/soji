import { describe, expect, it } from "vitest";
import { eventParts, eventToUtc } from "./application-event";
import { eventDateError } from "./date-guards";

describe("interview/test date (APP-520)", () => {
  it("converts the account's local date and time to UTC and back", () => {
    const d = eventToUtc("2026-12-01", "15:00", "America/New_York")!;
    expect(d.toISOString()).toBe("2026-12-01T20:00:00.000Z");
    expect(eventParts(d.toISOString(), "America/New_York")).toEqual({ date: "2026-12-01", time: "15:00" });
    expect(eventToUtc("2026-07-01", "15:00", "Europe/Lisbon")!.toISOString()).toBe("2026-07-01T14:00:00.000Z");
    expect(eventToUtc("bad", "15:00", "Europe/Lisbon")).toBeNull();
  });
  it("allows up to 365 days ahead or back", () => {
    expect(eventDateError("2026-12-01", "2026-11-26")).toBeNull();
    expect(eventDateError("2027-11-26", "2026-11-26")).toBeNull();
    expect(eventDateError("2027-11-27", "2026-11-26")).toBe("date_too_far");
    expect(eventDateError("2025-11-25", "2026-11-26")).toBe("date_too_old");
  });
});
