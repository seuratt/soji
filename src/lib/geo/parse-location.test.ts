import { describe, expect, it } from "vitest";
import { isoCodes, parseLocation } from "./parse-location";
import { LOCATION_FIXTURE } from "./locations.fixture";

/** Countries that no "City, XX" job string should ever produce from a US state, a Land or a canton. */
const IMPOSSIBLE_FROM_STATES = new Set(["VA", "VU", "CW", "VN"]);

function evaluate() {
  const misses: string[] = [];
  for (const [raw, expected, o = {}] of LOCATION_FIXTURE) {
    const p = parseLocation(raw, { hint: o.hint, hintTrust: o.trust });
    const problems: string[] = [];
    if (p.primary !== expected) problems.push(`primary ${p.primary || "∅"} ≠ ${expected || "∅"}`);
    if (o.all && JSON.stringify(p.countries) !== JSON.stringify(o.all)) problems.push(`countries ${JSON.stringify(p.countries)} ≠ ${JSON.stringify(o.all)}`);
    if (o.region && p.region !== o.region) problems.push(`region ${p.region} ≠ ${o.region}`);
    if (o.locality && p.locality !== o.locality) problems.push(`locality ${p.locality} ≠ ${o.locality}`);
    if (problems.length) misses.push(`${JSON.stringify(raw)}${o.hint ? ` [${o.trust} ${o.hint}]` : ""}: ${problems.join("; ")}`);
  }
  return { total: LOCATION_FIXTURE.length, misses };
}

describe("location validation set (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 P3.1)", () => {
  it("has at least 400 hand-labelled rows", () => expect(LOCATION_FIXTURE.length).toBeGreaterThanOrEqual(400));
  it("reads at least 98% of the set right and lists the misses", () => {
    const { total, misses } = evaluate();
    const accuracy = (total - misses.length) / total;
    console.log(`[geo] validation accuracy ${(accuracy * 100).toFixed(1)}% (${total - misses.length}/${total})${misses.length ? `\n  misses:\n  ${misses.join("\n  ")}` : ""}`);
    expect(accuracy).toBeGreaterThanOrEqual(0.98);
  });
  it("never turns a state code into an impossible country", () => {
    for (const [raw] of LOCATION_FIXTURE) {
      const p = parseLocation(raw);
      if (/\b(?:VA|NH|AN|VD)\b/.test(raw) && !/curaçao|curacao|vatican|vanuatu|viet ?nam/i.test(raw)) expect(IMPOSSIBLE_FROM_STATES.has(p.primary), raw).toBe(false);
    }
  });
});

describe("parseLocation details", () => {
  it("never reads old ISO codes from free text", () => {
    expect(parseLocation("Amstelveen, NH").primary).toBe("NL");
    expect(parseLocation("Lausanne, VD").primary).toBe("CH");
    expect(parseLocation("Málaga, AN").primary).toBe("ES");
    expect(parseLocation("NH").countries).toEqual(["US"]);
  });
  it("gives a clean locality and the state", () => {
    expect(parseLocation("Store 02586 Sebastopol CA")).toMatchObject({ primary: "US", locality: "Sebastopol", region: "CA" });
    expect(parseLocation("Charlotte, NC, United States")).toMatchObject({ locality: "Charlotte", region: "NC" });
    expect(parseLocation("Remote").locality).toBeNull();
  });
  it("trusts an ATS country unless the text names another country", () => {
    expect(parseLocation("Homeworker - USA", { hint: "CA", hintTrust: "ats" }).primary).toBe("US");
    expect(parseLocation("Somewhere", { hint: "FR", hintTrust: "ats" }).primary).toBe("FR");
  });
  it("only uses a third-party country to fill a blank or break a tie", () => {
    expect(parseLocation("AZ", { hint: "AZ", hintTrust: "confirm" }).countries).toEqual([]);
    expect(parseLocation("Zeist, NL", { hint: "CA", hintTrust: "confirm" }).primary).toBe("NL");
    expect(parseLocation("Kota Medan", { hint: "ID", hintTrust: "confirm" }).primary).toBe("ID");
  });
});

describe("agrees with a correct stored code (QA B 2026-12-05: never worse than today on rows stored right)", () => {
  it.each([
    ["1620 N Lebanon St, Lebanon, IN 46052", "US", "ats"],
    ["Lebanon, VA", "US", "confirm"],
    ["Owendo, GA", "GA", "confirm"],
    ["GA-PORT GENTIL", "GA", "confirm"],
    ["Salvador, BA", "BR", "confirm"],
    ["ULAANBAATAR, MN, 13381", "MN", "confirm"],
    ["Oceania Cruises", "US", "confirm"],
    ["Pica, TA, CL", "CL", "confirm"],
    ["Minna, Niger State, Nigeria", "NG", "confirm"],
    ["Charlotte, NC, United States", "US", "confirm"],
    ["Nouméa, NC", "NC", "confirm"],
  ] as const)("%s stored %s", (raw, code, trust) => {
    expect(parseLocation(raw, { hint: code, hintTrust: trust }).primary).toBe(code);
  });
  it("leaves reserved and uninhabited codes out", () => {
    for (const c of ["AC", "TA", "IC", "EA", "CP", "DG", "ZZ", "AQ", "BV", "HM", "UM"]) expect(isoCodes().has(c), c).toBe(false);
  });
});

describe("QA B round 2 rules", () => {
  it.each([
    ["Salvador", "BR"],
    ["San Salvador", "SV"],
    ["Toledo, Ohio, United States", "US"],
    ["SAN JOSE CA 95134", "US"],
    ["Kingston (Downtown), ON, CA", "CA"],
    ["Congo, The Democratic Republic of the", "CD"],
    ["Congo, Republic of the Congo", "CG"],
    ["Remote, Canada; Remote, United States", "CA"],
  ])("%s → %s", (raw, code) => expect(parseLocation(raw).primary).toBe(code));
  it("an upper-case OR between names is a word, not Oregon", () => {
    expect(parseLocation("Poland OR Romania").countries).toEqual(["PL", "RO"]);
  });
  it("a shared state code takes the country the other locations show", () => {
    expect(parseLocation("Carlisle, WA | South Perth, WA").primary).toBe("AU");
    expect(parseLocation("Carlisle, WA").primary).toBe("US");
  });
});
