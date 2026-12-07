import { describe, expect, it } from "vitest";
import { addToReport, capped, inWindow, planGeoFix, type GeoReport } from "../../../scripts/world-backfill-geo";
import { undoRowCount, undoStatements } from "../../../scripts/world-backfill-undo";
import { parseLocation } from "./parse-location";
import { namedCountries, usWrittenOut, worldJobGeo } from "./job-geo";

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

describe("world geo: QA B round 10 (listed misses only)", () => {
  it("German towns from GeoNames and German postcodes read Germany; no US town becomes Germany", async () => {
    const { storeCountries } = await import("@/lib/world/store");
    expect(parseLocation("Heidenheim, DE, 89518").countries).toEqual(["DE"]);
    expect(storeCountries("Eiche, DE, 16356", parseLocation("Eiche, DE, 16356").countries as string[])).toEqual(["DE"]);
    expect(parseLocation("Kronberg, Building Beta").countries).toEqual(["DE"]);
    for (const line of ["Hamburg, NY", "Berlin, NH", "Berlin, CT", "Berlin, WI", "Hanover, PA", "Hanover, NH", "Frankfort, KY", "Dresden, OH", "Dresden, TN", "Bremen, GA", "Potsdam, NY", "Lebanon, PA", "Newark, DE 07102", "Dover, DE 07102", "Lewes, DE, 99999", "Wilmington, DE 19801", "Milford, DE, 19963"]) {
      expect(parseLocation(line).countries, line).toEqual(["US"]);
      expect(storeCountries(line, ["US"]), line).toEqual(["US"]);
    }
    expect(parseLocation("Newark, Newark, GB").countries).toEqual(["GB"]);
    // A long-list town never splits an address in another country.
    expect(parseLocation("Wildbad 8, 9323 Neumarkt, Europa, Österreich, Steiermark").countries).toEqual(["AT"]);
  });
  it("SL, SN and BW are German states only next to a German place", () => {
    expect(parseLocation("Homburg, SL").countries).toEqual(["DE"]);
    expect(parseLocation("Neunkirchen, SL").countries).toEqual(["DE"]);
    expect(parseLocation("Dresden, SN").countries).toEqual(["DE"]);
    expect(parseLocation("Böblingen, BW").countries).toEqual(["DE"]);
    expect(parseLocation("Région de Thiès, SN").countries).toEqual(["SN"]);
    expect(parseLocation("Bonthe, SL").countries).toEqual(["SL"]);
    expect(parseLocation("BW | ET | NA | ZA").countries).toEqual(["BW", "ET", "ZA"]);
  });
  it("keeps the stored SN or BW on the role page and in the backfill when nothing points to Germany", () => {
    const geo = (location: string, country: string) => worldJobGeo({ location, country, countries: JSON.stringify([country]), workMode: "onsite" });
    expect(geo("Région de Thiès, SN", "SN").codes).toEqual(["SN"]);
    expect(geo("BW | ET | NA | ZA", "BW").codes).toEqual(["BW"]);
    expect(planGeoFix(row("r10", "Région de Thiès, SN", "SN", ["SN"]))).toBeNull();
  });
  it("La Rioja takes the country of its postcode", () => {
    expect(planGeoFix(row("r10", "5300, LA RIOJA, La Rioja", "AR", ["AR"]))).toBeNull();
    expect(parseLocation("5300, LA RIOJA").countries).toEqual(["AR"]);
    expect(parseLocation("26001, La Rioja").countries).toEqual(["ES"]);
  });
  it("new-row parser fixes", () => {
    expect(parseLocation("Holon, HaMerkaz, IL").countries).toEqual(["IL"]);
    expect(parseLocation("AR-Bueno Aires-Bueno Aires-Juana Manso Nro. 205, Piso 4, Ciudad Autonoma De").countries).toEqual(["AR"]);
    expect(parseLocation("IL-Naperville").countries).toEqual(["US"]);
  });
  it("a country named in another location of the line is not a town of the next location", () => {
    const geo = (location: string, country: string) => worldJobGeo({ location, country, countries: JSON.stringify([country]), workMode: "onsite" });
    expect(geo("United States (Remote); Dublin, Ireland; London, UK", "IE").codes).toEqual(["IE", "US"]);
    expect(geo("IN-INDIANAPOLIS, 220 VIRGINIA AVE | Indiana - Peru | Indiana - Walton", "US").codes).toEqual(["US"]);
  });
});

describe("QA B round 11", () => {
  it("a European town name before a US state code is a US town unless the code is its own province or state", () => {
    for (const l of [
      "Florence, AL (Onsite)", "Florence, KY", "Florence, SC", "Florence, OR", "New Florence, MO (Onsite)", "Paris, TX", "Geneva, IL",
      "Geneva, NY", "Rome, GA", "Rome, NY", "Athens, GA", "Naples, FL", "Milan, TN", "Venice, FL", "Dublin, OH", "Dublin, CA",
      "Berlin, NH", "Vienna, VA", "Moscow, ID", "Toledo, OH", "Valencia, CA", "Cordova, TN", "London, KY", "London, OH",
      "Manchester, NH", "Birmingham, AL", "Cambridge, MA", "Oxford, MS", "New Berlin, WI", "New Paris, OH", "New Milford, CT",
    ]) expect(parseLocation(l).countries, l).toEqual(["US"]);
    // The code is the town's own province or state: unchanged.
    expect(parseLocation("Trento, TN").countries).toEqual(["IT"]);
    expect(parseLocation("Palermo, PA").countries).toEqual(["IT"]);
    expect(parseLocation("Amstelveen, NH").countries).toEqual(["NL"]);
    expect(parseLocation("Perth, WA").countries).toEqual(["AU"]);
    expect(parseLocation("Sydney, NS").countries).toEqual(["CA"]);
    expect(parseLocation("Florence, Italy").countries).toEqual(["IT"]);
    expect(parseLocation("Florence").countries).toEqual(["IT"]);
  });
  it("the backfill fixes Florence and New Florence rows read as Italy", () => {
    expect(planGeoFix(row("r10", "New Florence, MO (Onsite)", "MO", ["MO"]))?.to.countries).toEqual(["US"]);
    expect(planGeoFix(row("r6", "Florence, AL", "US", ["US"]))).toBeNull();
  });
  it("a foreign stored country gives way to a line that writes out the United States with a US state", () => {
    expect(planGeoFix(row("r10", "Geneva, IL, United States", "CH", ["CH", "US"]))?.to.countries).toEqual(["US"]);
    expect(planGeoFix(row("r10", "Berlin, NJ, United States", "DE", ["DE", "US"]))?.to.countries).toEqual(["US"]);
    expect(planGeoFix(row("r8", "Berlin, CT, United States", "DE", ["DE", "US"]))?.to.countries).toEqual(["US"]);
    expect(planGeoFix(row("r11", "Paris, TX, United States", "FR", ["FR"]))?.to.countries).toEqual(["US"]);
    expect(planGeoFix(row("r4", "Lake Zurich, Illinois, United States", "CH", ["CH", "US"]))?.to.countries).toEqual(["US"]);
    expect(planGeoFix(row("r6", "Belgrade, MT, US", "RS", ["RS", "US"]))?.to.countries).toEqual(["US"]);
    expect(usWrittenOut("Florence, AL, USA", "IT")).toBe(true);
    // Not strong enough, or the stored country is written too: unchanged.
    expect(planGeoFix(row("r11", "San Juan, PR, United States", "PR", ["PR"]))).toBeNull();
    expect(planGeoFix(row("r11", "Geneva, Switzerland; Geneva, IL, United States", "CH", ["CH", "US"]))).toBeNull();
    expect(planGeoFix(row("r11", "Berlin, DE; Berlin, CT, United States", "DE", ["DE", "US"]))).toBeNull();
    expect(planGeoFix(row("r11", "Paris, France or Paris, TX, United States", "FR", ["FR", "US"]))).toBeNull();
    expect(planGeoFix(row("r11", "Geneva, United States", "CH", ["CH"]))).toBeNull();
    expect(planGeoFix(row("r11", "Remote, United States", "DE", ["DE"]))).toBeNull();
  });
  it("small German places read as Germany next to a German state code, never against a US state", () => {
    expect(parseLocation("Oberwiesenthal, SN").countries).toEqual(["DE"]);
    expect(parseLocation("Wustenrot, BW").countries).toEqual(["DE"]);
    expect(parseLocation("Gersheim, SL").countries).toEqual(["DE"]);
    expect(parseLocation("Gersheim, SL, Germany").countries).toEqual(["DE"]);
    // Alone a small place gives no country; a US state code after one wins.
    expect(parseLocation("Oberwiesenthal").countries).toEqual([]);
    expect(parseLocation("Steinhausen, NY").countries).toEqual(["US"]);
    // Words in brackets still count after a small place alone.
    expect(parseLocation("Bomlitz (DEU)").countries).toEqual(["DE"]);
    expect(parseLocation("Steinhausen (Zug)").countries).toEqual(["CH"]);
    expect(parseLocation("Langenburg (SK)").countries).toEqual(["CA"]);
    // Senegal, Botswana and Sierra Leone rows stay.
    expect(parseLocation("Région de Thiès, SN").countries).toEqual(["SN"]);
    expect(parseLocation("Bonthe, SL").countries).toEqual(["SL"]);
  });
  it("a stored-US row is Germany only with a German town, the DE code and its postcode", () => {
    expect(planGeoFix(row("r6", "Igersheim, DE, 97999", "US", ["US"]))?.to.countries).toEqual(["DE"]);
    expect(planGeoFix(row("r6", "Gägelow, DE, 23968", "US", ["US"]))?.to.countries).toEqual(["DE"]);
    expect(planGeoFix(row("r9", "Hamburg, NY, United States", "US", ["US"]))).toBeNull();
    expect(planGeoFix(row("r9", "Newark, DE, United States", "US", ["US"]))).toBeNull();
  });
  it("the town after New is explained as another place for an extra stored code", () => {
    const loc = "Concord, NH 03301 | 43.212389922 | -71.532271745, New London, NH 03257 | 43.418841054 | -71.998143312";
    expect(planGeoFix(row("r8", loc, "VU", ["VU", "GB"]))?.to.countries).toEqual(["US"]);
  });
});

describe("QA B round 12", () => {
  const geo = (location: string, country: string, countries: string[] = [country]) =>
    worldJobGeo({ location, country, countries: JSON.stringify(countries), workMode: "onsite" });
  it("the role page and the backfill keep a stored country whose state code nothing places elsewhere", () => {
    for (const l of ["São José, SC", "Garuva, SC", "Itajaí, SC", "Navegantes, SC", "Itapema, SC", "Porto Belo, SC", "Vitória, ES"]) {
      expect(geo(l, "BR").country, l).toBe("BR");
      expect(planGeoFix(row("r12", l, "BR", ["BR"])), l).toBeNull();
    }
    expect(geo("Greenbushes, WA", "AU").country).toBe("AU");
    expect(planGeoFix(row("r12", "Greenbushes, WA", "AU", ["AU"]))).toBeNull();
    expect(geo("ALM-Florence Al Corps - Florence, AL 35630", "US").codes).toEqual(["US"]);
    expect(geo("IN - Lebanon +2", "US", ["US", "LB"]).country).toBe("US");
    expect(geo("West Mifflin PA, Century III Bldg 2027 Lebanon Church Rd", "US", ["US", "LB"]).country).toBe("US");
    expect(geo("Wexford PA, 12311 Perry Highway, Wexford Health & Wellness Pavilion", "US").codes).toEqual(["US"]);
    expect(geo("IN Angola - 127206", "US").codes).toEqual(["US"]);
    expect(geo("Broomfield, CO, Galway, Spiddal, Ireland, Santo Domingo, DR", "US", ["US", "IE", "DO"]).codes).toEqual(["US", "IE", "DO"]);
    expect(planGeoFix(row("r12", "IN Angola - 127206", "US", ["US"]))).toBeNull();
  });
  it("strong evidence still replaces the stored country", () => {
    expect(planGeoFix(row("r12", "Eiche, DE, 16356", "US", ["US"]))?.to.countries).toEqual(["DE"]);
    expect(planGeoFix(row("r12", "Perth, WA, United States", "AU", ["AU"]))?.to.countries).toEqual(["US"]);
    expect(planGeoFix(row("r12", "Zwolle, NL", "CA", ["CA"]))?.to.countries).toEqual(["NL"]);
    expect(planGeoFix(row("r12", "Via A. Olivetti, 70056 Molfetta BA", "BA", ["BA"]))?.to.countries).toEqual(["IT"]);
    expect(planGeoFix(row("r12", "VA, MD", "VA", ["VA"]))?.to.countries).toEqual(["US"]);
  });
  it("Brazilian and Australian towns read their state code at store time", () => {
    expect(parseLocation("Itajaí, SC").countries).toEqual(["BR"]);
    expect(parseLocation("Florianópolis, SC").countries).toEqual(["BR"]);
    expect(parseLocation("Vila Velha, ES").countries).toEqual(["BR"]);
    expect(parseLocation("Várzea Grande, MT").countries).toEqual(["BR"]);
    expect(parseLocation("Greenbushes, WA").countries).toEqual(["AU"]);
    expect(parseLocation("Spokane, WA").countries).toEqual(["US"]);
  });
  it("Puerto Rico stays PR at store time, in the backfill and on the role page", () => {
    for (const l of ["Isabela, PR, US", "Carolina, PR, USA", "San Juan, PR, United States", "Utuado, PR, United States", "Aguadilla, PR 00603, USA"]) {
      expect(parseLocation(l).countries, l).toEqual(["PR"]);
      expect(parseLocation(l).primary, l).toBe("PR");
      expect(planGeoFix(row("r12", l, "PR", ["PR"])), l).toBeNull();
      expect(geo(l, "PR").country, l).toBe("PR");
    }
    // Puerto Rico as a further place of a US line, and Paraná in Brazil, are not this rule.
    expect(parseLocation("Remote · Miramar, Florida, United States, Puerto Rico").countries).toEqual(["US", "PR"]);
    expect(parseLocation("Curitiba, PR, Brazil").countries).toEqual(["BR"]);
  });
  it("province capitals confirm their province code; US homonyms stay US", () => {
    for (const [l, c] of [
      ["Viterbo, VT", "IT"], ["Rieti, RI", "IT"], ["Matera, MT", "IT"], ["Mantova, MN", "IT"], ["Oristano, OR", "IT"], ["Asti, AT", "IT"],
      ["Cuneo, CN", "IT"], ["Chieti, CH", "IT"], ["Zaandam, NH", "NL"], ["Málaga, MA", "ES"], ["Toledo, CM", "ES"], ["Cuenca, CM", "ES"],
      ["Toledo, OH", "US"], ["Valencia, CA", "US"], ["Toledo", "US"], ["Helena, MT", "US"], ["Portland, OR", "US"], ["Boston, MA", "US"],
      ["Kenitra, MA, 14000", "MA"], ["Seoul, KR", "KR"], ["Santiago, CL", "CL"],
    ]) expect(parseLocation(l).countries, l).toEqual([c]);
  });
  it("parser misreads from new rows", () => {
    expect(parseLocation("OH-Holland-Nucl Pharm #01").countries).toEqual(["US"]);
    expect(parseLocation("Jordan YMCA - Indianapolis, IN 46240").countries).toEqual(["US"]);
    expect(parseLocation("Lebanon Pike, Nashville, TN, US").countries).toEqual(["US"]);
    expect(parseLocation("Malta Mdina Road - Cross Border").countries).toEqual(["MT"]);
    expect(parseLocation("Luxembourg 2 Blvd K. Adenauer").countries).toEqual(["LU"]);
    expect(parseLocation("11001, Bogotá. D.C., Distrito Capital de Bogotá").countries).toEqual(["CO"]);
    expect(parseLocation("Remote - CO, FL, GA, MA, MD, MN, NJ, NY, NC, NE, OR, PA, SC, TN, TX, WA").countries).toEqual(["US"]);
    expect(parseLocation("NL - Panningen | BE - Tongeren").countries).toEqual(["NL", "BE"]);
    expect(parseLocation("Cañada, Ciudad Real, Castilla-La Mancha, ESP").countries).toEqual(["ES"]);
    expect(parseLocation("Agadir, Souss-Massa, MA").countries).toEqual(["MA"]);
  });
  it("a stored country listed in a line of country codes stays", () => {
    expect(geo('["BO","HT","CL","PE","DO","NI","JM","AR","PA","ZA","MX"]', "BO").country).toBe("BO");
    expect(geo('["CG","GA","TD","CM"]', "CG", ["CG", "GA", "TD", "CM"]).codes).toEqual(["CG", "GA", "TD", "CM"]);
    expect(namedCountries("Netherlands, Rotterdam | United Kingdom, EN, London | Hungary, Szekesfehervar")).toEqual(["NL", "GB", "HU"]);
  });
});

describe("QA B round 13", () => {
  const geo = (location: string, country: string, countries: string[] = [country]) =>
    worldJobGeo({ location, country, countries: JSON.stringify(countries), workMode: "onsite" });
  it("DR is Drenthe only right after a Dutch place or Netherlands, never by a US street or ZIP", () => {
    const henderson = "HENDERSON-POLICE SERVICES 0019; 120 CORPORATE PARK DR, HENDERSON 89074";
    expect(parseLocation(henderson).countries).not.toContain("NL");
    // Stored with no country: the backfill no longer writes NL and the page shows none.
    expect(planGeoFix(row("r13", henderson, "", []))).toBeNull();
    expect(geo(henderson, "", []).codes).not.toContain("NL");
    expect(parseLocation("Dearborn Works, Toledo DR Plant").countries).not.toContain("NL");
    for (const l of ["Assen, DR", "Assen DR", "Emmen, DR, Netherlands", "Netherlands, DR"]) expect(parseLocation(l).countries, l).toEqual(["NL"]);
    expect(parseLocation("Santo Domingo, DR").countries).toEqual(["DO"]);
  });
  it("a JSON array of country codes is a list of countries; the first leads, invalid codes are dropped", () => {
    expect(parseLocation('["KR","JP"]')).toMatchObject({ countries: ["KR", "JP"], primary: "KR", confidence: "explicit" });
    expect(parseLocation('["KR","JP","XX","US"]').countries).toEqual(["KR", "JP", "US"]);
    expect(parseLocation('["XX"]').countries).toEqual([]);
    // Stored country not in the array: the array wins, page and backfill.
    expect(geo('["NZ"]', "US")).toMatchObject({ country: "NZ", codes: ["NZ"] });
    expect(planGeoFix(row("r13", '["NZ"]', "US", ["US"]))?.to.countries).toEqual(["NZ"]);
    expect(geo('["IT"]', "BE").country).toBe("IT");
    expect(planGeoFix(row("r13", '["HR","HU","CH","PL","GB"]', "US", ["US"]))?.to.countries).toEqual(["HR", "HU", "CH", "PL", "GB"]);
    // Stored country listed in the array: it stays primary and the row is not changed.
    expect(geo('["VU","US"]', "US")).toMatchObject({ country: "US", codes: ["US", "VU"] });
    expect(planGeoFix(row("r13", '["VU","US"]', "US", ["US", "VU"]))).toBeNull();
  });
  it("<Argentine province>, AR is Argentina even over stored US; plain , AR stays Arkansas", () => {
    for (const l of ["La Rioja, AR", "Santa Fe, AR", "Mendoza, AR"]) {
      expect(parseLocation(l).primary, l).toBe("AR");
      expect(geo(l, "US").country, l).toBe("AR");
      expect(planGeoFix(row("r13", l, "US", ["US"]))?.to.countries, l).toEqual(["AR"]);
    }
    for (const l of ["Little Rock, AR", "Bentonville, AR"]) {
      expect(parseLocation(l).countries, l).toEqual(["US"]);
      expect(planGeoFix(row("r13", l, "US", ["US"])), l).toBeNull();
      expect(geo(l, "US").country, l).toBe("US");
    }
    expect(parseLocation("Remote, AR").countries).not.toContain("AR");
  });
  it("kept decisions: Milan, MI is Italy; Puerto Rico stays PR", () => {
    expect(parseLocation("Milan, MI").countries).toEqual(["IT"]);
    expect(parseLocation("San Juan, PR, United States").countries).toEqual(["PR"]);
  });
  it("a town named in a street address does not split a US line; real places still count", () => {
    for (const l of ["5054 Delhi Pike, Cincinnati, OH 45238", "425 W Little York Rd, Houston, TX 77076", "9211 Lima Rd, Fort Wayne, IN 46818",
      "Chicago, IL - 3134 N Clark St", "VA-NORFOLK, 5800 NORTHAMPTON BLVD", "100 Ottawa Ave Sw - GRAND RAPIDS, MI", "3131 Princeton Pike"])
      expect(parseLocation(l).countries, l).toEqual(["US"]);
    expect(parseLocation("CA | ON | Toronto - 380 Wellington Street West").countries).toEqual(["CA"]);
    expect(parseLocation("Bruxelles Avenue Marnix (ING)").countries).toEqual(["BE"]);
    expect(parseLocation("HKGN 348 Kwun Tong Road").countries).toEqual(["HK"]);
  });
});

describe("QA B round 13b", () => {
  const geo = (location: string, country: string, countries: string[] = [country]) =>
    worldJobGeo({ location, country, countries: JSON.stringify(countries), workMode: "onsite" });
  it("with stored US, an array code that is also a US state stays US", () => {
    for (const l of ['["MD"]', '["MN"]', '["MS"]', '["NC"]', '["PA"]', '["MO","US"]', '["VA","US"]']) {
      expect(geo(l, "US").country, l).toBe("US");
      expect(planGeoFix(row("r13b", l, "US", ["US"])), l).toBeNull();
    }
    // A foreign code next to the state keeps its country; US leads.
    expect(geo('["AM","CO"]', "US").codes).toEqual(["US", "AM"]);
    // Not stored US: the literal rule.
    expect(geo('["MD"]', "BE").country).toBe("MD");
    expect(planGeoFix(row("r13b", '["MD"]', "", []))?.to.countries).toEqual(["MD"]);
  });
  it("a named Canadian province or US state beats an English homonym town", () => {
    for (const l of ["LTC - Laurier - 1715 Montreal Road, Gloucester, Ontario", "Gloucester, Ontario", "North York, Ontario",
      "Concord, Ontario, Canada", "Bristol, Ontario, Canada"]) {
      expect(parseLocation(l).countries, l).toEqual(["CA"]);
      expect(geo(l, "CA").country, l).toBe("CA");
    }
    expect(parseLocation("Paris, Texas").countries).toEqual(["US"]);
    // Ontario after a US town is still the Californian town; another state's town stays a list.
    expect(parseLocation("CA - Los Angeles - Ontario").primary).toBe("US");
    expect(parseLocation("Dublin, Zurich").countries).toEqual(["IE", "CH"]);
  });
});

describe("QA B round 13c", () => {
  const geo = (location: string, country: string, countries: string[] = [country]) =>
    worldJobGeo({ location, country, countries: JSON.stringify(countries), workMode: "onsite" });
  it("Bonaire, Sint Eustatius and Saba are BQ, not NL", () => {
    for (const l of ["Kralendijk, Bonaire, Netherlands Antilles", "Kralendijk, Bonaire", "Bonaire", "Oranjestad, Sint Eustatius", "St. Eustatius",
      "The Bottom, Saba", "Bonaire, Sint Eustatius and Saba", "Caribbean Netherlands"]) expect(parseLocation(l).countries, l).toEqual(["BQ"]);
    expect(geo("Kralendijk, Bonaire, Netherlands Antilles", "NL").country).toBe("BQ");
    expect(planGeoFix(row("r13c", "Kralendijk, Bonaire, Netherlands Antilles", "NL", ["NL"]))?.to.countries).toEqual(["BQ"]);
    expect(planGeoFix(row("r13c", "Kralendijk, Bonaire, Netherlands Antilles", "BQ", ["BQ"]))).toBeNull();
  });
  it("Curaçao stays CW and Sint Maarten SX, also with Netherlands Antilles; the Netherlands stay NL", () => {
    expect(parseLocation("Willemstad, Curaçao").countries).toEqual(["CW"]);
    expect(parseLocation("Willemstad, Curaçao, Netherlands Antilles").countries).toEqual(["CW"]);
    expect(parseLocation("Philipsburg, Sint Maarten").countries).toEqual(["SX"]);
    expect(parseLocation("Philipsburg, Sint Maarten, Netherlands Antilles").countries).toEqual(["SX"]);
    expect(parseLocation("Amsterdam, Netherlands").countries).toEqual(["NL"]);
    expect(parseLocation("Netherlands Antilles").countries).not.toContain("NL");
    expect(parseLocation('["BQ","CW"]').countries).toEqual(["BQ", "CW"]);
  });
});

describe("geo dry run 2026-12-07: weak tokens in street/store strings never change the stored country", () => {
  const keeps: [string, string][] = [
    // CA→IT
    ["Kenora, PO Box 2890 - 319, 2nd Street South", "CA"],
    ["Outlet Marche Centrale", "CA"],
    ["1701 - CS - BTB Duncan", "CA"],
    // CA→DE
    ["1281 56 ST:DELTA", "CA"],
    ["03012-ST LAURENT SHOPPING CENTRE", "CA"],
    ["03105-ST VITAL CENTRE", "CA"],
    // NL→US
    ["36350 DE BOOM", "NL"],
    ["36151 DE VEENEN", "NL"],
    // IN→US
    ["IND CHNN 32 A&B 3RD FL Unit 2", "IN"],
    ["IND-BLR-Divyasree Technopolis, St. Louis, Missouri", "IN"],
  ];
  it.each(keeps)("%s keeps %s in the backfill and on the role page", (location, country) => {
    expect(planGeoFix(row("x", location, country, [country]))).toBeNull();
    expect(worldJobGeo({ location, country, countries: [country], workMode: "" }).country).toBe(country);
  });
  it("the parser reads no state code from those tokens", () => {
    for (const [location] of keeps.slice(0, 9)) expect(parseLocation(location).primary).toBe("");
  });
  it("real town-region codes and region names still read", () => {
    expect(parseLocation("Richmond, VA").primary).toBe("US");
    expect(parseLocation("Ancona, Marche").primary).toBe("IT");
    expect(parseLocation("Wilmington, DE").primary).toBe("US");
    expect(parseLocation("Magdeburg, ST").primary).toBe("DE");
    expect(parseLocation("Miami, FL 33101").primary).toBe("US");
    expect(planGeoFix(row("y", "Charlotte, NC, United States", "NC", ["NC"]))?.to.country).toBe("US");
  });
});
