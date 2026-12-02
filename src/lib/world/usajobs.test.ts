import { describe, expect, it } from "vitest";
import { usaCountries, usaDescription, usaLocation, usaRole, usaSalary, usaTitle, usaWorkMode } from "./usajobs";
import { usaItem } from "./usajobs.fixture";

describe("USAJOBS mapping", () => {
  it("writes the first pay band the way the salary reader understands", () => {
    expect(usaSalary({ MinimumRange: "93994", MaximumRange: "121785", RateIntervalCode: "PA" })).toBe("$93,994–$121,785 per year");
    expect(usaSalary({ MinimumRange: "24.5", MaximumRange: "24.5", RateIntervalCode: "PH" })).toBe("$24.50 per hour");
    // Without compensation and bi-weekly bands have no rate the pages can show.
    expect(usaSalary({ MinimumRange: "0", MaximumRange: "0", RateIntervalCode: "WC" })).toBeNull();
    expect(usaSalary({ MinimumRange: "3000", MaximumRange: "4000", RateIntervalCode: "BW" })).toBeNull();
    expect(usaSalary(undefined)).toBeNull();
    expect(usaSalary({ MinimumRange: "126384", MaximumRange: "164301", RateIntervalCode: "PA" }, true)).toBe("US$126,384–US$164,301 per year");
  });

  it("writes capitalised titles in normal case and keeps acronyms", () => {
    expect(usaTitle("WOOD WORKER (TITLE 32)")).toBe("Wood Worker (Title 32)");
    expect(usaTitle("IT SPECIALIST (INFOSEC)")).toBe("IT Specialist (Infosec)");
    expect(usaTitle("Practical Nurse- Primary Care")).toBe("Practical Nurse- Primary Care");
  });

  it("reads remote, telework and on-site roles", () => {
    expect(usaWorkMode({ RemoteIndicator: true, TeleworkEligible: true })).toBe("remote");
    expect(usaWorkMode({ RemoteIndicator: false, TeleworkEligible: true })).toBe("hybrid");
    expect(usaWorkMode({ RemoteIndicator: false, TeleworkEligible: false })).toBe("onsite");
  });

  it("turns country names into codes and long place lists into a short line", () => {
    expect(usaCountries([{ CountryCode: "United States" }, { CountryCode: "Germany" }, { CountryCode: "United States" }])).toEqual(["US", "DE"]);
    const places = ["Norfolk, Virginia", "San Diego, California", "Pearl Harbor, Hawaii", "Bremerton, Washington", "Mayport, Florida"].map((n) => ({ LocationName: n, CountryCode: "United States" }));
    expect(usaLocation(places, "Multiple Locations")).toBe("Norfolk, Virginia; San Diego, California; Pearl Harbor, Hawaii +2");
    expect(usaLocation([], "Anywhere in the U.S. (remote job)")).toBe("Anywhere in the U.S. (remote job)");
  });

  it("builds a description with duties as a list, the facts and the source", () => {
    const d = usaDescription(usaItem().MatchedObjectDescriptor);
    expect(d).toContain("Duties\n\n• Monitor network security events.\n• Lead incident response.");
    expect(d).toContain("• Agency: Bureau of the Fiscal Service (Department of the Treasury)");
    expect(d).toContain("• Security clearance: Secret");
    expect(d).toContain("• Applications close: 2026-12-31");
    expect(d).not.toContain("Education");
    expect(d.endsWith("(U.S. Office of Personnel Management).")).toBe(true);
  });

  it("maps one announcement to a world role and leaves out closed and unqualified ones", () => {
    const now = new Date("2026-11-30T12:00:00Z");
    const g = usaRole(usaItem(), now)!;
    expect(g.primary).toMatchObject({
      id: "usajobs:721962100", source: "usajobs", board: "usajobs", company: "Bureau of the Fiscal Service", countries: ["US"],
      url: "https://www.usajobs.gov/job/721962100", workMode: "hybrid", salary: "$93,994–$121,785 per year", postedAt: "2026-11-20",
    });
    expect(usaRole(usaItem({ close: "2026-11-29T23:59:59.9970" }), now)).toBeNull();
    expect(usaRole(usaItem({ title: "Custodian" }), now)).toBeNull();
    // Overseas roles are still paid in U.S. dollars.
    expect(usaRole(usaItem({ places: [{ LocationName: "Hong Kong, Hong Kong", CountryCode: "Hong Kong" }] }), now)!.primary).toMatchObject({ countries: ["HK"], salary: "US$93,994–US$121,785 per year" });
  });
});
