import { describe, expect, it } from "vitest";
import { namedCountries, needsCompanyCountry, storedInCountryPosition, storedLooksMisread, worldJobGeo, worldJobPostingPlace } from "./job-geo";
import { capOverrides, guardCap, hiddenCountry, visibleCountries } from "./guard";
import { parseLocation } from "./parse-location";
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

describe("QA B round 3 (listed misses only)", () => {
  const geo = (location: string, country: string, countries: string[], workMode = "onsite") => worldJobGeo({ location, country, countries: JSON.stringify(countries), workMode });
  it("a code equal to the stored code in the country position backs it", () => {
    expect(storedLooksMisread("Talca, ML, CL", "CL")).toBe(false);
    expect(storedLooksMisread("Chillán, ML, CL", "CL")).toBe(false);
    expect(storedLooksMisread("Andacollo, CO, CL", "CL")).toBe(false);
    expect(storedLooksMisread("CA-ON-WATERLOO-440 ~ 440 Phillip St ~ PHILLIP, Unit D", "CA")).toBe(false);
    expect(geo("CO-Villavicencio-Vereda San Luis de Ocoa. Kilometro 5.7 via Acacias margen izquierda, EC-Pichincha-Quito-Av. Eloy Alfaro N34-194 y Catalina Aldaz, EC-Puerto Francisco de Orellana-Coca-KM 12 via Lago Agrio", "CO", ["CO", "EC"]).country).toBe("CO");
    expect(geo("RM- Region Metropolitana de Santiago", "CL", ["CL"]).country).toBe("CL");
    // Still caught: a state of the country before it, and a code in the middle.
    expect(storedInCountryPosition("Raleigh, US, NC", "NC")).toBe(false);
    expect(storedLooksMisread("Charlotte, NC, United States", "NC")).toBe(true);
    expect(storedLooksMisread("Groningen, GR, Netherlands", "GR")).toBe(true);
    expect(geo("Dublin, Zurich", "IE", ["IE"]).country).toBe("IE");
  });
  it("a country name that is a town or state of the country the line shows adds no country", () => {
    expect(geo("Lebanon, TN | Lebanon - West Main St", "US", ["US"], "remote").codes).toEqual(["US"]);
    expect(geo("Lebanon - West Main St", "US", ["US"], "remote").codes).toEqual(["US"]);
    expect(geo("USA - IN - Lebanon - Caterpillar", "US", ["US"], "remote").codes).toEqual(["US"]);
    expect(geo("Niger, Nigeria", "NG", ["NG"], "remote").codes).toEqual(["NG"]);
    expect(geo("Minna, Niger, Nigeria", "NG", ["NG"], "remote").codes).toEqual(["NG"]);
    expect(namedCountries("Beirut, Lebanon", ["US"])).toEqual(["LB"]);
  });
  it("places named outright keep their country through the guard", () => {
    expect(geo("OCONUS-Accension Island", "SH", ["SH"]).codes).toEqual(["SH"]);
    expect(geo("OCONUS-Saipan-Garapan", "MP", ["MP"]).codes).toEqual(["MP"]);
  });
  it.each([
    ["Talca, ML, CL", "CL"],
    ["Andacollo, CO, CL", "CL"],
    ["RM- Region Metropolitana de Santiago", "CL"],
    ["CA-ON-WATERLOO-440 ~ 440 Phillip St ~ PHILLIP, Unit D", "CA"],
    ["Dublin, Zurich", "IE"],
    ["San Salvador, Panama, Panama", "PA"],
    ["FLORENCE | US-SC-FLORENCE | US-SC-FLORENCE | US-SC-FLORENCE, SC, US", "US"],
    ["Kinshasa, Gauteng, South Africa, Luanda, Luanda, Angola", "ZA"],
    ["OCONUS-Accension Island", "SH"],
    ["OCONUS-Saipan-Garapan", "MP"],
  ])("%s → %s", (raw, code) => expect(parseLocation(raw).primary).toBe(code));
  it("a town plus a country it is not in, on a remote line, reads both (named country first)", () => {
    expect(parseLocation("Remote · Stockholm, United Kingdom").countries).toEqual(["GB", "SE"]);
    expect(parseLocation("Dublin, Zurich").countries).toEqual(["IE", "CH"]);
    expect(parseLocation("CO-Villavicencio-Vereda, EC-Pichincha-Quito-Av. Eloy Alfaro").countries).toEqual(["CO", "EC"]);
  });
});

describe("QA B round 4 (listed misses only)", () => {
  it.each([
    ["CA - CALEDON HUB (ONCND)", ["CA"]],
    ["CA - BLAINVILLE (PQBLA)", ["CA"]],
    ["CA - MARCEL - LAURIN (QCSLR) +3", ["CA"]],
    ["Etobicoke-ON-CA", ["CA"]],
    ["CO-VILLAVICENCIO-CARRERA 1C # 30-32 LOTE # 3", ["CO"]],
    ["CO-Villavicencio-Vereda San Luis de Ocoa. Kilometro 5.7 via Acacias margen izquierda, MX-CMP-CIUDAD DEL CARMEN", ["CO", "MX"]],
    ["Dublin, IE, London, UK", ["IE", "GB"]],
    ["Remote · Ireland (Remote, New York, NY (Remote, United Kingdom (Remote", ["IE", "US", "GB"]],
    ["Georgia, Philippines, Ukraine", ["GE", "PH", "UA"]],
  ])("%s → %j", (raw, codes) => expect(parseLocation(raw).countries).toEqual(codes));
  it("role pages keep a stored genuine country the text supports", () => {
    const geo = (location: string, country: string, countries: string[]) => worldJobGeo({ location, country, countries: JSON.stringify(countries), workMode: "onsite" });
    expect(geo("CO - Madrid", "CO", ["CO", "ES"]).codes).toEqual(["CO", "ES"]);
    expect(geo("Toronto, New York, NY", "CA", ["CA", "US"]).codes).toEqual(["CA", "US"]);
    expect(geo("Athens, United Kingdom", "GR", ["GR", "GB"]).country).toBe("GR");
    expect(geo("Remote · Bogota, Field-FL", "CO", ["CO"]).country).toBe("CO");
    expect(geo("Athens, OH", "GR", ["GR"]).codes).toEqual(["US"]);
  });
});

describe("QA B round 5 (listed misses only)", () => {
  const geo = (location: string, country: string, countries: string[], workMode = "onsite") => worldJobGeo({ location, country, countries: JSON.stringify(countries), workMode });
  it("never reads worse than stored", () => {
    expect(geo("Store 381 - Rome - Rome, GA", "US", ["US"]).country).toBe("US");
    expect(geo("Kenitra, MA, 14000", "MA", ["MA"]).country).toBe("MA");
    expect(geo("Neiva, CO", "CO", ["CO"]).country).toBe("CO");
    expect(geo("Los Angeles, Bio Bio, CL", "CL", ["CL"]).country).toBe("CL");
    expect(geo("QC, PH", "PH", ["PH"]).country).toBe("PH");
    expect(geo("Victoria Office", "CA", ["CA"]).country).toBe("CA");
  });
  it("keeps every country the text names", () => {
    expect(geo("Canada, Washington", "CA", ["CA", "US"], "remote").codes).toEqual(["CA", "US"]);
    expect(geo("Remote · (Canada), US", "CA", ["CA", "US"], "remote").codes).toEqual(["CA", "US"]);
    expect(geo("Remote · Ontario, United States", "CA", ["CA", "US"], "remote").codes).toEqual(["CA", "US"]);
    expect(geo("Peru, Amazonas, Cerro Lindo", "PE", ["PE"]).codes).toEqual(["PE"]);
    expect(geo("Moerdijk | Saint Michel Sur Orge, France | Dorsten", "NL", ["NL"]).codes).toEqual(["NL", "FR"]);
  });
});

describe("QA B round 6 (listed misses only)", () => {
  it("job markup never lists a country that comes only from a misread state code", () => {
    const loc = "Birmingham, AL, Montgomery, AL, Mobile, AL, Biloxi, MS, Gulfport, MS, D'Iberville, MS";
    const g = worldJobGeo({ location: loc, country: "MS", countries: JSON.stringify(["MS"]), workMode: "remote" });
    expect(g.codes).toEqual(["US"]);
    const jp = worldJobPostingPlace({ workMode: "remote" }, g, (c) => c) as { applicantLocationRequirements: { name: string }[] };
    expect(jp.applicantLocationRequirements.map((x) => x.name)).toEqual(["US"]);
  });
  it("reads a repeated state code as one state", () => {
    expect(parseLocation("Birmingham, AL, Montgomery, AL, Mobile, AL, Biloxi, MS, Gulfport, MS, D'Iberville, MS").countries).toEqual(["US"]);
  });
});

describe("QA B round 7 (listed misses only)", () => {
  const geo = (location: string, country: string) => worldJobGeo({ location, country, countries: JSON.stringify([country]), workMode: "onsite" });
  it("a written country name or ISO3 code shows a guarded small country; a bare guarded code does not", () => {
    expect(geo("George, Caue, São Tomé, STP", "ST").codes).toEqual(["ST"]);
    expect(geo("Freetown, SL, Sierra Leone", "SL").codes).toEqual(["SL"]);
    // Freetown is a known Sierra Leone town (QA B round 9, Pedro); a bare SL with no town still shows nothing.
    expect(geo("Freetown, SL", "SL").codes).toEqual(["SL"]);
    expect(geo("Remote, SL", "SL").codes).toEqual([]);
    // BW as Baden-Württemberg needs a German place (QA B round 10, Pedro): with none, the stored Botswana stands.
    expect(geo("Absa Prime Plaza (BW)", "BW").codes).toEqual(["BW"]);
  });
  it("a province code confirmed by its town keeps the stored country", () => {
    expect(geo("Victoria, BC - Sunrise of Victoria", "CA").country).toBe("CA");
  });
  it("a ZIP of the state confirms it, with or without a comma; another state's ZIP does not", async () => {
    const { hasStateZip } = await import("./parse-location");
    expect(hasStateZip("Erie PA, 16502")).toBe(true);
    expect(hasStateZip("Boston, MA 02108")).toBe(true);
    expect(hasStateZip("Kenitra, MA, 14000")).toBe(false);
  });
});
