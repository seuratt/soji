import { describe, expect, it } from "vitest";
import { dedupKeyOf, publicDedupKeyOf, publicRegionOf, publicTitle, primaryCountry } from "./store";
import { closeUnseen, euresDuplicate, euresSkipCountries, stapplyCountries, stapplyRole } from "../../../scripts/world-stapply-load";

const key = (company: string, title: string, location: string) => {
  const r = publicRegionOf(location);
  return publicDedupKeyOf(company, title, r.country, r.region, "onsite");
};

describe("public-service duplicates (AUDITORIA_LOCALIZACAO E)", () => {
  it("BA and EURES copies of one ad share a key", () => {
    expect(key("Lampart Holz GmbH", "Kunsthandwerker (m/w/d)", "88400 Biberach an der Riß, Baden Wuerttemberg, Deutschland"))
      .toBe(key("Lampart Holz", "Kunsthandwerker (m/w/d) (Kunsthandwerker/in)", "Biberach, Baden-Württemberg, Germany"));
    expect(key("Rentschler Biopharma SE", "Pharmazeutischer Operator (m/w/d)", "Laupheim, BW, Germany"))
      .toBe(key("Rentschler Biopharma", "Pharmazeutischer Operator", "Laupheim, Baden-Württemberg, Germany"));
  });
  it("keeps roles in different states apart", () => {
    expect(key("Manpower GmbH & Co. KG", "Staplerfahrer (m/w/d)", "Hamburg, Hamburg, Germany")).not.toBe(key("Manpower", "Staplerfahrer (m/w/d)", "München, Bayern, Germany"));
  });
  it("cleans gender markers and the official occupation", () => {
    expect(publicTitle("Kunsthandwerker (m/w/d) (Kunsthandwerker/in)")).toBe("kunsthandwerker");
    expect(publicTitle("Galvaniseur/in m/w/d")).toBe("galvaniseur in");
  });
  it("the general key still differs across sources (why the public key is needed)", () => {
    expect(dedupKeyOf("Lampart Holz", "Kunsthandwerker", "87773 Pleß", "onsite")).not.toBe(dedupKeyOf("Lampart Holz", "Kunsthandwerker", "Unterallgäu, Bayern, Germany", "onsite"));
  });
});

describe("Stapply rows", () => {
  const row = { title: "Engineer", company: "ACME", url: "https://x.example/1", global_id: "g1" };
  it("country_iso only confirms the text", () => {
    expect(stapplyCountries({ location: "Zwolle, NL, 8041AH", country_iso: "CA" })).toEqual(["NL"]);
    expect(stapplyCountries({ location: "VA; MD; Bowie, MD, USA; Fairfax, VA, USA", country_iso: "VA" })).toEqual(["US"]);
    expect(stapplyCountries({ location: "AZ", country_iso: "AZ" })).toEqual([]);
    expect(stapplyCountries({ location: "Kota Medan", country_iso: "ID" })).toEqual(["ID"]);
    expect(primaryCountry(stapplyCountries({ location: "Nantes, Europe, France, Pays de Loire", country_iso: "FR" }))).toBe("FR");
  });
  it("EURES rows of Germany are skipped, other countries kept", () => {
    expect(stapplyRole({ ...row, location: "Biberach, Baden-Württemberg, Germany", country_iso: "DE" }, "eures")).toBeNull();
    expect(stapplyRole({ ...row, location: "Lyon, France", country_iso: "FR" }, "eures")).not.toBeNull();
    expect(stapplyRole({ ...row, location: "Biberach, Baden-Württemberg, Germany", country_iso: "DE" }, "bundesagentur")).not.toBeNull();
    expect(euresDuplicate("eures", ["SE"], euresSkipCountries("DE,SE"))).toBe(true);
    expect([...euresSkipCountries(undefined)]).toEqual(["DE"]);
  });
  it("closes unseen rows in small batches", async () => {
    const ids = Array.from({ length: 2500 }, (_, i) => `id${String(i).padStart(5, "0")}`);
    const calls: number[] = [];
    const db = {
      worldJob: {
        findMany: async (a: object) => {
          const { where, take } = a as { where: { id?: { gt: string } }; take: number };
          return ids.filter((id) => !where.id || id > where.id.gt).slice(0, take).map((id) => ({ id }));
        },
        updateMany: async (a: object) => {
          const n = (a as { where: { id: { in: string[] } } }).where.id.in.length;
          calls.push(n);
          return { count: n };
        },
      },
    };
    const closed = await closeUnseen(db as unknown as Parameters<typeof closeUnseen>[0], "eures", new Date(), { batch: 1000, pauseMs: 0, sleep: async () => {} });
    expect(closed).toBe(2500);
    expect(calls).toEqual([1000, 1000, 500]);
  });
});
