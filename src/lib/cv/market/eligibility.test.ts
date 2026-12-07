import { describe, expect, it } from "vitest";
import { countriesFromLocation, countriesFromNames, isOpenTo } from "./eligibility";

const list = (raw: string) => {
  const r = countriesFromLocation(raw);
  return r === "worldwide" ? r : [...r].sort();
};
const has = (raw: string, code: string) => {
  const r = countriesFromLocation(raw);
  return r !== "worldwide" && r.includes(code);
};

describe("countriesFromLocation", () => {
  it("says worldwide only when the text says so", () => {
    for (const t of ["Worldwide", "Anywhere", "Anywhere in the World", "Global", "Worldwide (US-based preferred)"]) expect(countriesFromLocation(t)).toBe("worldwide");
  });
  it("never turns unknown or bare remote into worldwide", () => {
    for (const t of ["", "Remote", "Remote - flexible", "GMT+1 timezone", "Somewhere nice", "Remote NA"]) expect(countriesFromLocation(t)).toEqual([]);
  });
  it("reads single countries and aliases", () => {
    expect(countriesFromLocation("USA Only")).toEqual(["US"]);
    expect(countriesFromLocation("Remote - US")).toEqual(["US"]);
    expect(countriesFromLocation("UK")).toEqual(["GB"]);
    expect(countriesFromLocation("Portugal")).toEqual(["PT"]);
    expect(countriesFromLocation("Remote (Portugal)")).toEqual(["PT"]);
    expect(countriesFromLocation("Remote, Texas")).toEqual(["US"]);
  });
  it("splits lists and slashes", () => {
    expect(list("US/Canada")).toEqual(["CA", "US"]);
    expect(list("Germany,  Ireland,  Spain,  Sweden,  UK")).toEqual(["DE", "ES", "GB", "IE", "SE"]);
  });
  it("expands regions to member countries", () => {
    expect(has("Europe", "PT")).toBe(true);
    expect(has("Europe", "US")).toBe(false);
    expect(has("EU", "PT")).toBe(true);
    expect(has("EU", "GB")).toBe(false);
    expect(has("EMEA", "PT")).toBe(true);
    expect(has("EMEA", "ZA")).toBe(true);
    expect(has("EMEA", "US")).toBe(false);
    expect(has("APAC", "JP")).toBe(true);
    expect(has("APAC", "PT")).toBe(false);
    expect(has("LATAM", "BR")).toBe(true);
    expect(has("North America", "CA")).toBe(true);
    expect(has("Anywhere in Europe", "PT")).toBe(true);
  });
  it("handles exclusions", () => {
    const r = countriesFromLocation("Worldwide (excluding US)");
    expect(Array.isArray(r) && r.includes("PT") && !r.includes("US")).toBe(true);
    expect(has("Europe except UK", "GB")).toBe(false);
  });
  it("ignores the pronoun and ambiguous words", () => {
    expect(countriesFromLocation("Join us from anywhere in the world")).toBe("worldwide");
    expect(countriesFromLocation("Georgia")).toEqual([]);
  });
});

describe("common ATS location patterns for Europe", () => {
  it.each(["Remote - Europe", "Remote, EMEA", "Remote (EU)", "Europe (Remote)", "EMEA", "UK & Europe", "Remote - Portugal", "Portugal", "Lisbon", "Remote – Lisbon", "Lisbon, Portugal", "Remote - Iberia", "Remote (Europe/UK)", "EMEA Remote", "Remote, Spain or Portugal", "Remote in Southern Europe"])(
    "%s is open to Portugal",
    (t) => expect(has(t, "PT")).toBe(true),
  );
  it.each(["Remote", "Remote - flexible", "Remote (CET)", "Remote - US", "Remote, Americas", "Remote - UK", "Remote - Madrid", "London", "Remote - APAC"])("%s is not open to Portugal", (t) => expect(has(t, "PT")).toBe(false));
  it("keeps a bare Remote unknown, and Anywhere worldwide", () => {
    expect(countriesFromLocation("Remote")).toEqual([]);
    expect(countriesFromLocation("Remote (Anywhere)")).toBe("worldwide");
  });
  it("UK & Europe also includes the UK", () => expect(has("UK & Europe", "GB")).toBe(true));
});

describe("countriesFromNames", () => {
  it("maps structured country names", () => {
    expect(countriesFromNames(["Portugal", "Russian Federation", "United States"])).toEqual(expect.arrayContaining(["PT", "US"]));
    expect(countriesFromNames(["Turkey"])).toEqual(["TR"]);
  });
});

describe("isOpenTo", () => {
  it("a US-only job is closed to someone who chose Portugal", () => {
    expect(isOpenTo({ countries: ["US"] }, ["PT"], false)).toBe(false);
    expect(isOpenTo({ countries: ["US", "PT"] }, ["PT"], false)).toBe(true);
  });
  it("worldwide is open to every country", () => {
    expect(isOpenTo({ countries: "worldwide" }, ["PT"], false)).toBe(true);
    expect(isOpenTo({ countries: "worldwide" }, [], true)).toBe(true);
  });
  it("unknown eligibility is never open", () => {
    expect(isOpenTo({ countries: [] }, ["PT"], false)).toBe(false);
  });
  it("anywhere with no country only fits worldwide jobs", () => {
    expect(isOpenTo({ countries: ["US"] }, [], true)).toBe(false);
  });
});

import { countriesFromLocation as cfl } from "./eligibility";
describe("APP-553 QA I12 · Porto Alegre is in Brazil", () => {
  it("does not read Porto (PT) inside Porto Alegre", () => {
    expect(cfl("Porto Alegre, Brazil")).toEqual(["BR"]);
    expect(cfl("Porto Alegre,Rio Grande do Sul,Brazil")).toEqual(["BR"]);
    expect(cfl("Porto, Portugal")).toEqual(["PT"]);
  });
});

describe("Porto Seguro (Bahia) is in Brazil, as before the geo lists moved to src/lib/geo", () => {
  it("reads Porto Seguro as BR, written alone, with the state code or with the country", () => {
    expect(cfl("Porto Seguro")).toEqual(["BR"]);
    expect(cfl("Porto Seguro, BA")).toEqual(["BR"]);
    expect(cfl("Porto Seguro, Brazil")).toEqual(["BR"]);
    expect(cfl("Porto Velho")).toEqual(["BR"]);
    expect(cfl("Porto")).toEqual(["PT"]);
  });
});
