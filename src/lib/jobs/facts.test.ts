import { describe, expect, it } from "vitest";
import {
  factsForSojiJob,
  factsForTechJob,
  locationsFromText,
  parseSalary,
  readFacts,
  salaryFromDescription,
  timezoneFromText,
  typesFromTags,
  typesFromText,
  visaFromText,
  workplaceFromText,
} from "./facts";

describe("typesFromTags (ATS values, matched whole)", () => {
  it.each([
    [["FullTime"], ["FULL_TIME"]],
    [["Full-Time - Remote"], ["FULL_TIME"]],
    [["Full-time: Remote"], ["FULL_TIME"]],
    [["Full-Time Employee"], ["FULL_TIME"]],
    [["Permanent"], ["FULL_TIME"]],
    [["PartTime"], ["PART_TIME"]],
    [["Contract"], ["CONTRACT"]],
    [["Temporary"], ["CONTRACT"]],
    [["Engineering", "Full Time"], ["FULL_TIME"]],
  ])("%j → %j", (tags, want) => expect(typesFromTags(tags)).toEqual(want));
  it.each([[["Contract Management"]], [["Internal Audit"]], [["Data Quality (Contract)"]], [["Internships"]], [["Realtime"]], [[]]])(
    "%j → nothing (department names, internships)",
    (tags) => expect(typesFromTags(tags)).toEqual([]),
  );
});

describe("typesFromText (explicit phrases, pt/en/es)", () => {
  it.each([
    ["This is a full-time position.", ["FULL_TIME"]],
    ["Contrato a tempo inteiro, remoto.", ["FULL_TIME"]],
    ["Trabajo a tiempo completo", ["FULL_TIME"]],
    ["Part-time role, 20 hours", ["PART_TIME"]],
    ["Vaga em tempo parcial", ["PART_TIME"]],
    ["We are hiring a freelance translator", ["CONTRACT"]],
    ["Independent contractor, paid per hour", ["CONTRACT", "HOURLY"]],
    ["Pagamento à hora, horário flexível", ["HOURLY"]],
  ])("%s → %j", (text, want) => expect(typesFromText(text)).toEqual(want));
  it.each([
    ["This is not a full-time role."],
    ["Fulltimers welcome"],
    ["Our company was founded in 2019."],
    ["Contrato de 2 anos com a empresa"],
  ])("%s → nothing", (text) => expect(typesFromText(text)).toEqual([]));
});

describe("workplace and locations", () => {
  it("hybrid / on-site words", () => {
    expect(workplaceFromText("Hybrid role, 2 days in office")).toEqual(["HYBRID", "ONSITE"]);
    expect(workplaceFromText("Regime híbrido em Lisboa")).toEqual(["HYBRID"]);
    expect(workplaceFromText("Trabajo presencial en Madrid")).toEqual(["ONSITE"]);
    expect(workplaceFromText("Fully remote, async team")).toEqual([]);
    expect(workplaceFromText("This is not hybrid")).toEqual([]);
  });
  it("locations from the location field", () => {
    expect(locationsFromText("Lisbon, Portugal")).toEqual([{ city: "Lisbon", country: "PT" }]);
    expect(locationsFromText("Berlin, Germany; Paris, France")).toEqual([
      { city: "Berlin", country: "DE" },
      { city: "Paris", country: "FR" },
    ]);
    expect(locationsFromText("Porto")).toEqual([{ city: "Porto", country: null }]);
    expect(locationsFromText("Remote - Europe")).toEqual([]);
    expect(locationsFromText("Worldwide")).toEqual([]);
  });
});

describe("parseSalary (needs a currency; period only when stated)", () => {
  it.each([
    ["$120,000 - $150,000 per year", { min: 120000, max: 150000, period: "YEAR", currency: "USD" }],
    ["€50k–€70k annually", { min: 50000, max: 70000, period: "YEAR", currency: "EUR" }],
    ["USD 60-80/hour", { min: 60, max: 80, period: "HOUR", currency: "USD" }],
    ["60 000 – 80 000 EUR por ano", { min: 60000, max: 80000, period: "YEAR", currency: "EUR" }],
    ["£400 per day", { min: 400, max: 400, period: "DAY", currency: "GBP" }],
    ["$5,000 a month", { min: 5000, max: 5000, period: "MONTH", currency: "USD" }],
    ["$130,000 - $160,000", { min: 130000, max: 160000, period: null, currency: "USD" }],
  ])("%s", (text, want) => expect(parseSalary(text)).toEqual(want));
  it.each([["Competitive salary"], ["Up to 20 days of holidays"], ["Series B, 120 employees"], [""], [null]])("%s → null", (text) =>
    expect(parseSalary(text as string | null)).toBeNull(),
  );
  it("salary line in the posting body only", () => {
    expect(salaryFromDescription("About us\nWe raised $50,000,000 in 2024.\nThe base salary range is $140,000 - $170,000 per year.")).toEqual({
      min: 140000,
      max: 170000,
      period: "YEAR",
      currency: "USD",
    });
    expect(salaryFromDescription("We raised $50,000,000 in our Series B.")).toBeNull();
    expect(salaryFromDescription("The range of annual base salary for this position is $85,200 — $144,000 USD")?.period).toBe("YEAR");
  });
});

describe("visaFromText", () => {
  it.each([
    ["Visa sponsorship is available for this role.", "YES"],
    ["We can sponsor visas for the right candidate.", "YES"],
    ["We offer relocation and visa support.", "YES"],
    ["Oferecemos apoio ao visto e relocação.", "YES"],
    ["Ofrecemos patrocinio de visa.", "YES"],
    ["We are unable to sponsor visas.", "NO"],
    ["No visa sponsorship is available.", "NO"],
    ["Candidates must be authorized to work without sponsorship.", "NO"],
    ["We cannot provide sponsorship at this time.", "NO"],
    ["Não patrocinamos vistos.", "NO"],
    ["Sin patrocinio de visa.", "NO"],
    ["Our sponsors include great investors.", "UNKNOWN"],
    ["We sponsor conferences and meetups.", "UNKNOWN"],
    ["Visa sponsorship is available for EU roles; we cannot sponsor US visas.", "UNKNOWN"],
    ["We do sponsor visas! However, we aren't able to successfully sponsor visas for every role.", "UNKNOWN"],
    ["Software controlled under U.S. export laws without sponsorship for an export license.", "UNKNOWN"],
    ["You must be authorized to work in the US without employer sponsorship.", "NO"],
    ["Partner with business sponsors and executive sponsorship.", "UNKNOWN"],
    ["", "UNKNOWN"],
  ])("%s → %s", (text, want) => expect(visaFromText(text)).toBe(want));
});

describe("timezoneFromText", () => {
  it("hours and zones when stated", () => {
    expect(timezoneFromText("You need 4 hours of overlap with CET.")).toEqual({ hours: 4, zones: ["CET"] });
    expect(timezoneFromText("Working hours aligned with EST")).toEqual({ hours: null, zones: ["EST"] });
    expect(timezoneFromText("Pelo menos 3 horas de sobreposição")).toEqual({ hours: 3, zones: [] });
  });
  it("nothing when not stated", () => {
    expect(timezoneFromText("Work from anywhere, async first.")).toBeNull();
    expect(timezoneFromText("We value ET hours")).toBeNull();
    expect(timezoneFromText("Population and overlap estimation models")).toBeNull();
  });
});

describe("factsForSojiJob", () => {
  const base = { location: "Worldwide", remote: true, contractType: "CONTRACT" as const, salaryMin: 80, salaryMax: 150, salaryCurrency: "USD", description: "Rate expert answers." };
  it("catalogue default: hourly, remote, worldwide, hourly salary", () => {
    const f = factsForSojiJob(base);
    expect(f.employmentTypes).toEqual(["HOURLY"]);
    expect(f.sources.employmentTypes).toBe("default");
    expect(f.workplace).toEqual(["REMOTE"]);
    expect(f.remoteRegions).toEqual(["worldwide"]);
    expect(f.salary).toEqual({ min: 80, max: 150, period: "HOUR", currency: "USD" });
    expect(f.visaSponsorship).toBe("UNKNOWN");
  });
  it("salary above 1 000 keeps the period unknown (no guess)", () => {
    expect(factsForSojiJob({ ...base, salaryMin: 3000, salaryMax: 4000 }).salary?.period).toBeNull();
  });
  it("publisher overrides win", () => {
    const f = factsForSojiJob({ ...base, contractType: "FULL_TIME", overrides: { employmentTypes: ["PART_TIME"], workplace: ["HYBRID"], visaSponsorship: "YES", salaryPeriod: "MONTH" } });
    expect(f.employmentTypes).toEqual(["PART_TIME"]);
    expect(f.workplace).toEqual(["HYBRID"]);
    expect(f.visaSponsorship).toBe("YES");
    expect(f.salary?.period).toBe("MONTH");
    expect(f.sources).toMatchObject({ employmentTypes: "api", workplace: "api", visaSponsorship: "api", salary: "api" });
  });
  it("not remote: hybrid from the text, office from the location", () => {
    const f = factsForSojiJob({ ...base, remote: false, location: "Lisbon, Portugal", description: "Hybrid role, 2 days a week." });
    expect(f.workplace).toEqual(["HYBRID"]);
    expect(f.locations).toEqual([{ city: "Lisbon", country: "PT" }]);
    expect(f.remoteRegions).toEqual([]);
  });
  it("full-time contract type maps across", () => {
    expect(factsForSojiJob({ ...base, contractType: "FULL_TIME" }).employmentTypes).toEqual(["FULL_TIME"]);
  });
});

describe("factsForTechJob", () => {
  const base = { title: "Backend Engineer", location: "Remote - Europe", countries: ["PT", "ES"], tags: ["Engineering", "FullTime"], salary: null, description: "We build payments." };
  it("ATS tags and countries first", () => {
    const f = factsForTechJob(base);
    expect(f.employmentTypes).toEqual(["FULL_TIME"]);
    expect(f.sources.employmentTypes).toBe("ats");
    expect(f.workplace).toEqual(["REMOTE"]);
    expect(f.remoteRegions).toEqual(["PT", "ES"]);
  });
  it("falls back to the text, and reads visa and salary lines", () => {
    const f = factsForTechJob({
      ...base,
      tags: ["Engineering"],
      description: "This is a contract role.\nThe salary range is €60,000 - €80,000 per year.\nWe are unable to sponsor visas.",
    });
    expect(f.employmentTypes).toEqual(["CONTRACT"]);
    expect(f.sources.employmentTypes).toBe("text");
    expect(f.salary).toEqual({ min: 60000, max: 80000, period: "YEAR", currency: "EUR" });
    expect(f.visaSponsorship).toBe("NO");
  });
  it("nothing stated → unknowns", () => {
    const f = factsForTechJob({ ...base, tags: [], countries: [], description: "Join us." });
    expect(f.employmentTypes).toEqual([]);
    expect(f.remoteRegions).toEqual([]);
    expect(f.salary).toBeNull();
    expect(f.visaSponsorship).toBe("UNKNOWN");
    expect(f.timezoneOverlap).toBeNull();
  });
});

describe("readFacts", () => {
  it("malformed values become empty", () => {
    expect(readFacts(null).employmentTypes).toEqual([]);
    const f = readFacts({ employmentTypes: ["FULL_TIME", "nope"], workplace: "REMOTE", visaSponsorship: "maybe" });
    expect(f.employmentTypes).toEqual(["FULL_TIME"]);
    expect(f.workplace).toEqual([]);
    expect(f.visaSponsorship).toBe("UNKNOWN");
  });
});

describe("readFacts normalises legacy codes (APP-546 B)", () => {
  it("reads FX (stored before the fix) as FR in regions and locations", () => {
    const f = readFacts({ workplace: ["REMOTE"], remoteRegions: ["FX", "FR", "DE"], locations: [{ city: "Paris", country: "FX" }] });
    expect(f.remoteRegions).toEqual(["FR", "DE"]);
    expect(f.locations[0].country).toBe("FR");
  });
});
