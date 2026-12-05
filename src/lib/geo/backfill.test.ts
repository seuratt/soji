import { describe, expect, it } from "vitest";
import { addToReport, capped, inWindow, planGeoFix, type GeoReport } from "../../../scripts/world-backfill-geo";
import { undoRowCount, undoStatements } from "../../../scripts/world-backfill-undo";
import { parseLocation } from "./parse-location";

const row = (id: string, location: string, country: string, countries: unknown, regions = "") => ({ id, location, country, countries, regions });

describe("world-backfill-geo (plan only, never run against a server in tests)", () => {
  it("repairs state codes the text contradicts", () => {
    expect(planGeoFix(row("1", "Charlotte, NC, United States", "NC", '["NC","US"]'))?.to).toMatchObject({ country: "US", countries: ["US"] });
    expect(planGeoFix(row("5", "Zwolle, NL, 8041AH", "CA", ["CA"]))?.to.country).toBe("NL");
    expect(planGeoFix(row("7", "VA; MD; Bowie, MD, USA; Fairfax, VA, USA", "VA", ["VA"]))?.to.country).toBe("US");
  });
  it("never touches a row the text supports or cannot place (QA B 2026-12-05)", () => {
    expect(planGeoFix(row("2", "Nouméa, NC", "NC", ["NC"]))).toBeNull();
    expect(planGeoFix(row("3", "AZ", "AZ", ["AZ"]))).toBeNull(); // bare code: left for the guard, not rewritten
    expect(planGeoFix(row("4", "Kota Medan", "ID", ["ID"], ",AS,"))).toBeNull();
    expect(planGeoFix(row("6", "Worldwide", "", ["worldwide"], ",WW,"))).toBeNull();
    expect(planGeoFix(row("8", "Owendo, GA", "GA", ["GA"]))).toBeNull();
    expect(planGeoFix(row("9", "GA-PORT GENTIL", "GA", ["GA"]))).toBeNull();
    expect(planGeoFix(row("10", "Oceania Cruises", "US", ["US"]))).toBeNull();
    expect(planGeoFix(row("11", "Berlin, Germany; Vienna, Austria", "DE", ["DE", "AT"]))).toBeNull();
    expect(planGeoFix(row("12", "Panama City, Panama", "PA", ["PA"]))).toBeNull();
    expect(planGeoFix(row("13", "Bogotá, Colombia", "CO", ["CO"]))).toBeNull();
  });
  it("groups the dry-run report by old → new with samples", () => {
    const r: GeoReport = {};
    for (const [loc, c] of [["Charlotte, NC, USA", "NC"], ["Raleigh, NC", "NC"], ["Phoenix, AZ", "AZ"]] as const) addToReport(r, planGeoFix(row(loc, loc, c, [c]))!, loc);
    expect(r["NC→US"]).toEqual({ n: 2, samples: ["Charlotte, NC, USA", "Raleigh, NC"] });
    expect(r["AZ→US"].n).toBe(1);
  });
  it("caps every statement at 5 s", () => {
    expect(capped("SELECT 1")).toBe("SET STATEMENT max_statement_time=5 FOR SELECT 1");
  });
  it("runs only 02:00–05:00 UTC and never during the nightly load", () => {
    expect(inWindow(new Date("2026-12-06T02:30:00Z"))).toBe(true);
    expect(inWindow(new Date("2026-12-06T05:00:00Z"))).toBe(false);
    expect(inWindow(new Date("2026-12-06T14:00:00Z"))).toBe(false);
    expect(inWindow(new Date("2026-12-06T14:00:00Z"), true)).toBe(true);
    expect(inWindow(new Date("2026-12-06T22:00:00Z"), true)).toBe(false);
  });
});

describe("world-backfill-undo", () => {
  it("dry run reports distinct rows", () => {
    expect(undoRowCount(['{"id":"a"}', '{"id":"b"}', '{"id":"a"}', ""])).toBe(2);
  });
  const fix = (id: string, from: string, to: string) => JSON.stringify({ id, from: { country: from, countries: [from], regions: "" }, to: { country: to, countries: [to], regions: ",NA," } });
  it("puts old values back only where the row still holds the backfill's value, first logged value wins", () => {
    const s = undoStatements("geo", [fix("a", "NC", "US"), fix("b", "NC", "US"), fix("a", "XX", "US"), ""]);
    expect(s).toHaveLength(1);
    expect(s[0].sql).toMatch(/^SET STATEMENT max_statement_time=5 FOR UPDATE `WorldJob` SET `country` = \?, `countries` = \?, `regions` = \? WHERE `country` = \? AND `id` IN \(\?,\?\)$/);
    expect(s[0].args).toEqual(["NC", '["NC"]', "", "US", "a", "b"]);
  });
  it("reopens EURES rows in batches", () => {
    const lines = Array.from({ length: 1200 }, (_, i) => JSON.stringify({ id: `e${i}`, closed: "2026-12-06T03:00:00Z" }));
    const s = undoStatements("eures-de", lines, 500);
    expect(s.map((x) => x.args.length)).toEqual([500, 500, 200]);
    expect(s[0].sql).toContain("SET `closedAt` = NULL, `missCount` = 0 WHERE `source` = 'eures'");
  });
});

describe("world-backfill-undo rekey-public (optional re-key, not planned)", () => {
  it("puts each row's original key back only where it still holds the key the re-key wrote", () => {
    const s = undoStatements("rekey-public", [JSON.stringify({ id: "a", from: "k0", to: "k1" }), JSON.stringify({ id: "b", from: "g", to: "p" }), JSON.stringify({ id: "a", from: "k1", to: "k2" }), ""]);
    expect(s).toHaveLength(2);
    expect(s[0].sql).toBe("SET STATEMENT max_statement_time=5 FOR UPDATE `WorldJob` SET `dedupKey` = ? WHERE `id` = ? AND `dedupKey` = ?");
    expect(s[0].args).toEqual(["k0", "a", "k2"]);
    expect(s[1].args).toEqual(["g", "b", "p"]);
  });
});

describe("world-backfill-geo: QA B round 3 dry-run misses", () => {
  it.each([
    ["Talca, ML, CL", "CL"],
    ["Chillán, ML, CL", "CL"],
    ["Andacollo, CO, CL", "CL"],
    ["RM- Region Metropolitana de Santiago", "CL"],
    ["CA-ON-WATERLOO-440 ~ 440 Phillip St ~ PHILLIP, Unit D", "CA"],
  ])("leaves %s as %s", (location, country) => expect(planGeoFix(row("r3", location, country, [country]))).toBeNull());
  it("still repairs the right one", () => {
    expect(planGeoFix(row("r3", "Groningen, GR, Netherlands", "GR", ["GR"]))?.to.country).toBe("NL");
  });
});

describe("world-backfill-geo: QA B round 4 (structural safety, listed misses only)", () => {
  it.each([
    ["CA - CALEDON HUB (ONCND)", "CA", ["CA"]],
    ["CA - SURREY HUB (BC38A)", "CA", ["CA"]],
    ["CA - BLAINVILLE (PQBLA)", "CA", ["CA"]],
    ["Etobicoke-ON-CA", "CA", ["CA"]],
    ["CO-VILLAVICENCIO-CARRERA 1C # 30-32 LOTE # 3", "CO", ["CO"]],
    ["CO - Madrid", "CO", ["CO", "ES"]],
    ["CO-Villavicencio-Vereda San Luis de Ocoa. Kilometro 5.7 via Acacias margen izquierda, MX-CMP-CIUDAD DEL CARMEN", "CO", ["CO", "MX"]],
    ["Colombia ( ), Medina, Minnesota, Mexico City", "CO", ["CO", "US", "MX"]],
    ["Dublin, IE, London, UK", "IE", ["IE", "GB"]],
    ["Remote · Ireland (Remote, New York, NY (Remote, United Kingdom (Remote", "IE", ["IE", "US", "GB"]],
    ["Georgia, Philippines, Ukraine", "GE", ["GE", "PH", "UA"]],
    ["Toronto, New York, NY", "CA", ["CA", "US"]],
    ["Remote · Bogota, Field-FL", "CO", ["CO"]],
    ["Athens, United Kingdom", "GR", ["GR", "GB"]],
  ])("never drops the genuine stored country of %s", (location, country, countries) => expect(planGeoFix(row("r4", location, country, countries))).toBeNull());
  it("still drops codes the text explains as something else", () => {
    expect(planGeoFix(row("r4", "Athens, OH", "GR", ["GR"]))?.to.country).toBe("US");
    expect(planGeoFix(row("r4", "Athens, Athens, GA", "GR", ["GR"]))?.to.country).toBe("US");
    expect(planGeoFix(row("r4", "Lebanon, NH", "LB", ["LB", "VU"]))?.to.countries).toEqual(["US"]);
    // QA B round 5: "NE" is Niger as well as Nebraska; unknown towns and nothing else saying US leave Niger as stored.
    expect(planGeoFix(row("r4", "Hallam, NE & Ash Grove, NE", "NE", ["NE"]))).toBeNull();
    expect(planGeoFix(row("r4", "Remote - IA; Remote - NE", "NE", ["NE"]))?.to.country).toBe("US");
    expect(planGeoFix(row("r4", "Dublin, CA; San Francisco, CA", "IE", ["IE", "US"]))?.to.country).toBe("US");
    expect(planGeoFix(row("r4", "San Isidro, Lima, Peru", "CL", ["CL", "PE"]))?.to.country).toBe("PE");
  });
});

describe("world-backfill-geo: QA B round 5 (listed misses only)", () => {
  it.each([
    // A code that is both a country and a US state is the state only when confirmed.
    ["Kenitra, MA, 14000", "MA", ["MA"]],
    ["Meknes, MA", "MA", ["MA"]],
    ["SOACHA, CO", "CO", ["CO"]],
    ["Neiva, CO", "CO", ["CO"]],
    ["Popayán, CO", "CO", ["CO"]],
    ["Honda, CO", "CO", ["CO"]],
    ["Chía, CO", "CO", ["CO"]],
    ["Siliana, TN, 6100", "TN", ["TN"]],
    ["El Jem, TN, 5160", "TN", ["TN"]],
    ["Panama City, PA", "PA", ["PA"]],
    ["Los Angeles, Bio Bio, CL", "CL", ["CL"]],
    ["QC, PH", "PH", ["PH"]],
    // A country the text names is never dropped.
    ["Canada, Washington", "CA", ["CA", "US"]],
    ["Remote · (Canada), US", "CA", ["CA", "US"]],
    ["Remote · Ontario, United States", "CA", ["CA", "US"]],
    ["Peru, Amazonas, Yauli", "PE", ["PE"]],
    ["Moerdijk | Saint Michel Sur Orge, France | Dorsten", "NL", ["NL"]],
    // The backfill reads like the role page: a bare shared name keeps the stored country.
    ["Victoria Office", "CA", ["CA"]],
    ["Store 381 - Rome - Rome, GA", "US", ["US"]],
  ])("keeps %s as stored (%s)", (location, country, countries) => expect(planGeoFix(row("r5", location, country, countries))).toBeNull());
  it("still repairs confirmed state readings", () => {
    expect(planGeoFix(row("r5", "Philadelphia North, PA, PA", "PA", ["PA"]))?.to.country).toBe("US");
    expect(planGeoFix(row("r5", "Gulfport, MS", "MS", ["MS"]))?.to.country).toBe("US");
    expect(planGeoFix(row("r5", "Sharjah, SH", "SH", ["SH"]))?.to.country).toBe("AE");
    expect(planGeoFix(row("r5", "Vienna, VA, United States", "AT", ["AT", "VA", "US"]))?.to.countries).toEqual(["US"]);
  });
});

describe("world-backfill-geo: QA B round 6 (listed misses only)", () => {
  it("bare country codes listed after a country are countries", () => {
    expect(planGeoFix(row("r6", "Santiago, Santiago Metropolitan Region, CL; PE; CO; AR", "AR", ["AR"]))).toBeNull();
    expect(planGeoFix(row("r6", "Santiago, Santiago Metropolitan Region, CL; Lima, Callao Region, PE; CO; AR", "AR", ["AR"]))).toBeNull();
    expect(planGeoFix(row("r6", "München, BY, DE; Munich, BY, DE; DE; AT", "AT", ["AT"]))).toBeNull();
  });
  it("a code after a town in a named country is that country's state", () => {
    expect(planGeoFix(row("r6", "Brazil; Canaã dos Carajás, PA,", "PA", ["PA"]))?.to.countries).toEqual(["BR"]);
    expect(planGeoFix(row("r6", "Lübeck, SH, Germany, Schenkenberg, BB, Germany", "SH", ["SH", "DE", "BB"]))?.to.countries).toEqual(["DE"]);
  });
  it("reads Herzegowina", () => {
    expect(planGeoFix(row("r6", "Bosanski brod, Bosnia and Herzegowina, Smederevo, Serbia", "BA", ["BA", "RS"]))).toBeNull();
  });
  it("confirms a US state from wider signals (Pedro 2026-12-05), never a bare code", () => {
    expect(planGeoFix(row("r6", "Atlanta, Ga", "GA", ["GA"]))?.to.country).toBe("US");
    expect(planGeoFix(row("r6", "Remote (US), Statewide (GA)", "GA", ["GA"]))?.to.country).toBe("US");
    expect(planGeoFix(row("r6", "Brunswick - Glynn County, GA", "GA", ["GA"]))?.to.country).toBe("US");
    expect(planGeoFix(row("r6", "Fort Gordan - Augusta, GA", "GA", ["GA"]))?.to.country).toBe("US");
    expect(planGeoFix(row("r6", "GA", "GA", ["GA"]))).toBeNull();
    expect(planGeoFix(row("r6", "Owendo, GA", "GA", ["GA"]))).toBeNull();
  });
  it("a country written only as a code with no state reading is never explained away", () => {
    expect(planGeoFix(row("r6", "AKL, WLG, CHCH, BOP, NZ, Flexible, New South Wales", "NZ", ["NZ", "GB"]))).toBeNull();
  });
});

describe("world-backfill-geo: QA B round 8 (listed misses only)", () => {
  it("keeps a Moroccan site code written with underscores and a Cayman George Town", () => {
    expect(planGeoFix(row("r8", "MA_REN_RTE MELLOUSSA", "MA", ["MA"]))).toBeNull();
    expect(parseLocation("MA_REN_RTE MELLOUSSA").countries).toEqual(["MA"]);
    expect(planGeoFix(row("r8", "George Town, George Town, KY", "KY", ["KY"]))).toBeNull();
    expect(parseLocation("George Town, George Town, KY").countries).toEqual(["KY"]);
  });
  it("reads small-country ISO3 codes only as the last part, and never BLR (Bangalore) and the other listed codes", () => {
    expect(parseLocation("Client Site - IND - Lam Research - BLR").countries).toEqual(["IN"]);
    expect(parseLocation("George, Caue, São Tomé, STP").countries).toEqual(["ST"]);
    for (const code of ["BLR", "TLS", "ASM", "BRN", "NCL", "MCO", "SYR", "SLB", "TUV", "VAT", "GUM", "PNG", "SSD", "DJI", "MNG"]) {
      expect(parseLocation(`Austin, TX, ${code}`).countries, code).toEqual(["US"]);
    }
    expect(parseLocation("STP, Lisbon, Portugal").countries).toEqual(["PT"]);
  });
  it("a state list is not a trailing country", () => {
    expect(parseLocation("Washington, DC/MD 20850").countries).toEqual(["US"]);
    expect(parseLocation("Talca, ML, CL").countries).toEqual(["CL"]);
  });
  it("reads the towns the line names (nice-to-haves)", () => {
    expect(parseLocation("Savannakhet, LA").countries).toEqual(["LA"]);
    expect(parseLocation("Herceg Novi, ME").countries).toEqual(["ME"]);
    expect(parseLocation("Khartoum, SD").countries).toEqual(["SD"]);
    expect(parseLocation("Darfur, SD").countries).toEqual(["SD"]);
    expect(parseLocation("IL-TiratCarmel").countries).toEqual(["IL"]);
    expect(parseLocation("IL-Naperville").countries).toEqual(["US"]);
  });
});

describe("world parser: QA B round 9 (listed misses only)", () => {
  it("a shared name written twice counts once, so a confirmed province wins", async () => {
    const { storeCountries } = await import("@/lib/world/store");
    expect(parseLocation("Victoria, BC - Sunrise of Victoria").countries).toEqual(["CA"]);
    expect(storeCountries("Victoria, BC - Sunrise of Victoria", ["CA"])).toEqual(["CA"]);
    expect(parseLocation("Melbourne, Victoria").countries).toEqual(["AU"]);
  });
  it("Freetown is Sierra Leone; SL as Saarland needs a German town", () => {
    expect(parseLocation("Freetown, SL").countries).toEqual(["SL"]);
    expect(parseLocation("Freetown, MA").countries).toEqual(["US"]);
    expect(parseLocation("Saarbrücken, SL").countries).toEqual(["DE"]);
    // The same code in the other locations of the line is the same country; never for a US, CA or AU state code.
    expect(parseLocation("Freetown, Western Area, SL | Bonthe, Southern Province, SL | Moyamba, Southern Province, SL").countries).toEqual(["SL"]);
    expect(parseLocation("Foo, CA | Toronto, ON").countries).toEqual(["US", "CA"]);
  });
  it("Dili is Timor-Leste", () => {
    expect(parseLocation("Dili, TLS").countries).toEqual(["TL"]);
  });
});
