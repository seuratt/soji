import { describe, expect, it } from "vitest";
import { namedCountries, needsCompanyCountry, worldJobGeo, worldJobPostingPlace } from "./job-geo";
import { capOverrides, guardCap, hiddenCountry, visibleCountries } from "./guard";
import { codesScope, visitorVerdict } from "@/lib/job-extras/apply-scope";

const names = (codes: string[]) => codes.map((c) => `name:${c}`);
const place = (location: string, country: string, countries: string[], workMode = "onsite") => {
  const job = { location, country, countries, workMode };
  return worldJobPostingPlace(job, worldJobGeo(job), names);
};

describe("JobPosting location (AUDITORIA_LOCALIZACAO P0.7)", () => {
  it("Phoenix stored as AZ goes to Google as the US, with state and town", () => {
    expect(place("Phoenix, AZ", "AZ", ["AZ"])).toEqual({ jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: "Phoenix", addressRegion: "AZ", addressCountry: "US" } } });
  });
  it("Málaga stored as Curaçao goes as Spain", () => {
    expect(place("Málaga, AN, Spain", "CW", ["CW", "ES"])).toMatchObject({ jobLocation: { address: { addressCountry: "ES", addressLocality: "Málaga" } } });
  });
  it("never dumps a multi-location line into the town", () => {
    const p = place("VA; MD; Bowie, MD, USA; Fairfax, VA, USA", "VA", ["VA"]) as { jobLocation: { address: Record<string, string> } };
    expect(p.jobLocation.address.addressLocality).toBe("Bowie");
    expect(p.jobLocation.address.addressCountry).toBe("US");
    const s = place("Store 02586 Sebastopol CA", "CA", ["CA"]) as { jobLocation: { address: Record<string, string> } };
    expect(s.jobLocation.address).toMatchObject({ addressLocality: "Sebastopol", addressCountry: "US" });
  });
  it("a suspicious stored code the text does not back is left out", () => {
    const p = place("Remote job", "VA", ["VA"]) as { jobLocation: { address: Record<string, string> } };
    expect(p.jobLocation.address.addressCountry).toBeUndefined();
  });
  it("keeps good stored codes", () => {
    expect(place("Berlin", "DE", ["DE"])).toMatchObject({ jobLocation: { address: { addressCountry: "DE", addressLocality: "Berlin" } } });
  });
  it("remote with no country: the employer's country, else no JobPosting (Pedro 2026-12-05)", () => {
    expect(place("Remote - US", "US", ["US"], "remote")).toEqual({ jobLocationType: "TELECOMMUTE", applicantLocationRequirements: [{ "@type": "Country", name: "name:US" }] });
    expect(place("Remote", "", [], "remote")).toBeNull();
    expect(place("Worldwide", "", ["worldwide"], "remote")).toBeNull();
    const ww = { location: "Worldwide", country: "", countries: ["worldwide"], workMode: "remote" };
    expect(needsCompanyCountry(ww, worldJobGeo(ww))).toBe(true);
    expect(worldJobPostingPlace(ww, worldJobGeo(ww), names, "DE")).toEqual({ jobLocationType: "TELECOMMUTE", applicantLocationRequirements: [{ "@type": "Country", name: "name:DE" }] });
    // The apply answer does not use it: a worldwide role stays open to everyone, an unknown one stays unknown.
    expect(worldJobGeo(ww).codes).toEqual(["worldwide"]);
    const unknown = { location: "Remote", country: "", countries: [], workMode: "remote" };
    expect(worldJobGeo(unknown).codes).toEqual([]);
    expect(needsCompanyCountry({ workMode: "remote" }, worldJobGeo({ location: "Remote - US", country: "US", countries: ["US"], workMode: "remote" }))).toBe(false);
  });
});

describe("Can you apply from your country? (P0.5)", () => {
  it("a US visitor gets yes on a remote Built In role stored as VA", () => {
    const geo = worldJobGeo({ location: "VA; MD; Bowie, MD, USA; Fairfax, VA, USA", country: "VA", countries: ["VA"], workMode: "remote" });
    expect(visitorVerdict(codesScope(geo.codes), "US")).toBe("yes");
    expect(visitorVerdict(codesScope(geo.codes), "VA")).toBe("no");
  });
  it("a Canadian can apply when the text names more countries than were stored (QA B)", () => {
    const geo = worldJobGeo({ location: "Remote · Cayman Islands, Canada, Singapore", country: "KY", countries: ["KY"], workMode: "remote" });
    expect(geo.codes).toEqual(["KY", "CA", "SG"]);
    expect(visitorVerdict(codesScope(geo.codes), "CA")).toBe("yes");
  });
});

describe("the stored code is trusted (QA B round 2)", () => {
  const geo = (location: string, country: string, countries: string[] = [country], workMode = "onsite") => worldJobGeo({ location, country, countries, workMode });
  it.each([
    ["San Salvador, San Salvador, El Salvador", "SV", ["SV"]],
    ["Kinshasa, Democratic Republic of the Congo", "CD", ["CD"]],
    ["Kingston, ON, Canada", "CA", ["CA"]],
    ["US-MA-Boston", "US", ["US"]],
    ["Burlingame, CA", "US", ["US"]],
    ["Lebanon, TN | Nashville, TN | Remote", "US", ["US"]],
  ])("%s stays %s with no extra countries", (location, country, codes) => {
    const g = geo(location, country, codes, "remote");
    expect(g.country).toBe(country);
    expect(g.codes).toEqual(codes);
  });
  it("the text still wins over a misread code", () => {
    expect(geo("Phoenix, AZ", "AZ").country).toBe("US");
    expect(geo("Zwolle, NL, 8041AH", "CA").country).toBe("NL");
  });
  it("adds only countries named in full", () => {
    expect(geo("Remote · Cayman Islands, Canada, Singapore", "KY", ["KY"], "remote").codes).toEqual(["KY", "CA", "SG"]);
    expect(namedCountries("Lebanon, TN")).toEqual([]);
    expect(namedCountries("Kingston, ON")).toEqual([]);
    expect(namedCountries("Poland, Romania")).toEqual(["PL", "RO"]);
  });
});

describe("guard (P0.8)", () => {
  it("hides impossible codes and implausible small-country counts", () => {
    expect(hiddenCountry("VA", 7675)).toBe(true);
    expect(hiddenCountry("VA")).toBe(false); // count unknown: only a 0 cap hides
    expect(hiddenCountry("NC", 7010)).toBe(true);
    expect(hiddenCountry("DE", 1_000_000)).toBe(false);
    expect(hiddenCountry("LI", 50)).toBe(false);
    expect(hiddenCountry("LI", 5000)).toBe(true);
    expect(hiddenCountry("FM", 30, { visa: true })).toBe(true);
    expect(hiddenCountry("VA", 1, { env: "off" })).toBe(false);
    expect(visibleCountries([{ code: "US", n: 9 }, { code: "VA", n: 7675 }, { code: "MT", n: 7342 }]).map((x) => x.code)).toEqual(["US", "MT"]);
  });
  it("real countries stay visible at a plausible count (QA B 2026-12-05), caps set by env", () => {
    expect(hiddenCountry("AZ", 400)).toBe(false);
    expect(hiddenCountry("AZ", 60_000)).toBe(true);
    for (const c of ["SN", "TG", "SL", "CG", "MO", "KY", "YT", "SH", "MP"]) expect(hiddenCountry(c, 10), c).toBe(false);
    expect(hiddenCountry("AZ", 60_000, { caps: "AZ:-" })).toBe(false);
    expect(hiddenCountry("NC", 1, { caps: "nc:0" })).toBe(true);
    expect(hiddenCountry("NC", undefined, { caps: "NC:0" })).toBe(true);
    expect(hiddenCountry("DE", 5, { caps: "DE:2" })).toBe(true);
  });
  it("one cap per code, and a bad WORLD_GEO_CAPS entry is reported (QA B round 2)", () => {
    expect(guardCap("NC")).toBe(200);
    expect(hiddenCountry("NC", 300)).toBe(true);
    const warnings: string[] = [];
    expect(capOverrides("AZ:2000,NC=0,QQQ:1,MO:x,LI:-", (m) => warnings.push(m))).toEqual({ AZ: 2000, LI: null });
    expect(warnings).toHaveLength(3);
  });
});
