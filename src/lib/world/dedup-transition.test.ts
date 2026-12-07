import { beforeEach, describe, expect, it, vi } from "vitest";

const findFirst = vi.hoisted(() => vi.fn());
const update = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("./db", () => ({ wdb: () => ({ worldJob: { findUnique: vi.fn(async () => null), findFirst, update } }), worldEnabled: () => true }));

import { parseLocation } from "@/lib/geo/parse-location";
import { dedupKeyOf, dedupTransitionOn, dedupTwinKeys, publicDedupKeyOf, publicKeyFor, publicRegionOf, publicTownOf, storeWorldRole } from "./store";

const role = { id: "ba:1", source: "bundesagentur", board: "bundesagentur", company: "Manpower GmbH", title: "Staplerfahrer (m/w/d)", location: "München, Bayern, Germany", url: "https://example.com/1", applyUrl: null, description: "Text", countries: ["DE"], workMode: "onsite" as const };
const group = { primary: role, title: role.title, countries: ["DE"], location: role.location, postedAt: null, variants: null };

describe("public-service dedupe key transition (QA B round 4)", () => {
  beforeEach(() => {
    findFirst.mockReset();
    update.mockClear();
  });
  it("checks both keys until the transition ends", () => {
    const now = new Date("2026-12-06T03:00:00Z");
    expect(dedupTwinKeys("pub", "gen", now, "")).toEqual(["pub", "gen"]);
    expect(dedupTwinKeys("pub", "gen", now, "2026-12-01")).toEqual(["pub"]);
    expect(dedupTwinKeys("pub", "gen", now, "off")).toEqual(["pub"]);
    expect(dedupTwinKeys("pub", "gen", new Date("2027-03-01"), "")).toEqual(["pub"]);
    expect(dedupTwinKeys("gen", "gen", now, "")).toEqual(["gen"]);
    expect(dedupTwinKeys("pub", "gen", now, "not a date")).toEqual(["pub", "gen"]);
  });
  it("a new public-service id finds a twin stored under the old general key (one IN lookup)", async () => {
    findFirst.mockResolvedValueOnce({ id: "old", board: "eures" });
    const out = await storeWorldRole(group, new Date("2026-12-06T03:00:00Z"));
    expect(out).toBe("duplicate");
    const where = findFirst.mock.calls[0][0].where;
    const r = publicRegionOf(role.location);
    const pub = publicDedupKeyOf(role.company, role.title, r.country, r.region, "onsite", publicTownOf(role.location));
    expect(where.dedupKey).toEqual({ in: [pub, dedupKeyOf(role.company, role.title, role.location, "onsite")] });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "old" } }));
  });
});

describe("aggregators always look up the public key too (Pedro 2026-12-05, permanent)", () => {
  beforeEach(() => {
    findFirst.mockReset();
    update.mockClear();
  });
  const copy = { ...role, id: "stapply:9", source: "stapply", board: "stapply" };
  const copyGroup = { ...group, primary: copy };
  const pub = () => publicKeyFor(role.company, role.title, role.location, "onsite")!;
  const general = dedupKeyOf(role.company, role.title, role.location, "onsite");
  it("an aggregator copy is caught as a twin of a public-service row stored under the new public key (one IN lookup)", async () => {
    // The public-service row is stored under the public key; the mock answers only a lookup that includes it.
    findFirst.mockImplementation(async ({ where }) => (where.dedupKey?.in?.includes(pub()) ? { id: "ba-row", board: "bundesagentur" } : null));
    const out = await storeWorldRole(copyGroup, new Date("2026-12-06T03:00:00Z"));
    expect(out).toBe("duplicate");
    expect(findFirst).toHaveBeenCalledTimes(1);
    expect(findFirst.mock.calls[0][0].where.dedupKey).toEqual({ in: [general, pub()] });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "ba-row" } }));
  });
  it("keeps both keys after the transition end date and with the transition off", async () => {
    findFirst.mockResolvedValue({ id: "ba-row", board: "bundesagentur" });
    expect(await storeWorldRole(copyGroup, new Date("2027-06-01T03:00:00Z"))).toBe("duplicate");
    vi.stubEnv("WORLD_DEDUP_TRANSITION_END", "off");
    try {
      expect(await storeWorldRole(copyGroup, new Date("2026-12-06T03:00:00Z"))).toBe("duplicate");
    } finally {
      vi.unstubAllEnvs();
    }
    for (const call of findFirst.mock.calls) expect(call[0].where.dedupKey).toEqual({ in: [general, pub()] });
  });
  it("a public-service id stops looking up the old general key after the end date", async () => {
    findFirst.mockResolvedValue(null);
    await storeWorldRole(group, new Date("2027-06-01T03:00:00Z")).catch(() => "");
    expect(findFirst.mock.calls[0][0].where.dedupKey).toBe(pub());
    expect(dedupTransitionOn(new Date("2027-02-01T00:00:00Z"), "")).toBe(false);
    expect(dedupTransitionOn(new Date("2027-01-31T23:59:00Z"), "")).toBe(true);
  });
});

describe("optional re-key script (plan only, never run against a server in tests)", () => {
  it("plans the public key for public-service rows whose stored key differs", async () => {
    const { planRekey } = await import("../../../scripts/world-rekey-public");
    const general = dedupKeyOf(role.company, role.title, role.location, "onsite");
    const row = { id: "1", source: "bundesagentur", company: role.company, title: role.title, location: role.location, workMode: "onsite", dedupKey: general };
    const next = planRekey(row);
    expect(next).toBeTruthy();
    expect(next).not.toBe(general);
    expect(planRekey({ ...row, dedupKey: next! })).toBeNull();
    expect(planRekey({ ...row, source: "greenhouse" })).toBeNull();
    // Closed rows are skipped (QA B round 5).
    expect(planRekey({ ...row, closedAt: new Date("2026-12-01") })).toBeNull();
  });
});

describe("store-time geo rule (QA B round 6/7, Pedro: narrow, same rule as the role page and the backfill)", () => {
  it("gives way to another country only with positive evidence for it and no known town of the reader's country", async () => {
    const { storeCountries } = await import("./store");
    expect(storeCountries("Siliana, TN, 6100", ["US"])).toEqual(["TN"]);
    // German postcode regions are evidence for Germany (QA B round 10, Pedro); Delaware ZIPs and US towns are not.
    expect(storeCountries("Eiche, DE, 16356", parseLocation("Eiche, DE, 16356").countries as string[])).toEqual(["DE"]);
    expect(storeCountries("Dover, DE 19901", ["US"])).toEqual(["US"]);
    expect(parseLocation("Leipzig, DE, 04109").countries).toEqual(["DE"]);
    expect(storeCountries("Považská Bystrica, SK, 017 01", ["CA"])).toEqual(["SK"]);
    // Kenitra and Neiva are known towns, so the reader's own reading already gives Morocco and Colombia.
    expect(parseLocation("Kenitra, MA, 14000").countries).toEqual(["MA"]);
    expect(parseLocation("Neiva, CO").countries).toEqual(["CO"]);
  });
  it("keeps the reader's US otherwise and never promotes a leftover list code", async () => {
    const { storeCountries } = await import("./store");
    expect(storeCountries("Erie PA, 16502, 232 West 25th St", ["US"])).toEqual(["US"]);
    expect(storeCountries("Monroeville PA, 2570 Haymaker Road", ["US"])).toEqual(["US"]);
    expect(storeCountries("Pueblo, CO", ["US"])).toEqual(["US"]);
    expect(storeCountries("Chelsea, MA", ["US"])).toEqual(["US"]);
    expect(storeCountries("AF Mankato MN", ["US", "AF"])).toEqual(["US", "AF"]);
    expect(storeCountries("Lexington, MA +3", ["US", "VA"])).toEqual(["US", "VA"]);
    expect(storeCountries("Bardstown, KY, New Albany, IN", ["US", "KY"])).toEqual(["US", "KY"]);
    expect(storeCountries("AZ-Show Low", ["US", "AZ"])).toEqual(["US", "AZ"]);
    expect(storeCountries("Worldwide", ["worldwide"])).toEqual(["worldwide"]);
  });
  it("never reads a store, suite or unit number, a far number or a ZIP-like postcode as a country (QA B round 8)", async () => {
    const { storeCountries } = await import("./store");
    const us = [
      "York/Mechanicsburg/Chambersburg, PA #0063", "Foley, AL #0277", "Hixson/Goodlettsville/Sevierville, TN #1234",
      "Waldorf/Lexington Park, MD #5512", "CO Falcon - 120030", "Malvern, PA, Suite 1200", "Mobile, AL, Ste 2100",
      "Chelsea, MA 12150", "Remote, MA, 10001", "Andover, MA, 18100", "Newark, DE 07102", "Lewes, DE, 99999",
      "Remote, ME 03801", "Remote, SD 68102", "Remote - LA 90001", "Los Angeles, LA 90012", "Boise, ID 99999",
    ];
    for (const line of us) {
      expect(storeCountries(line, ["US"]), line).toEqual(["US"]);
      expect(parseLocation(line).countries, line).toEqual(["US"]);
    }
    for (const line of ["Washington, DC/MD 20850", "Washington, DC, VA", "Arlington, VA, MD"]) expect(parseLocation(line).countries, line).toEqual(["US"]);
    // A postcode written right after the code still counts where the shape cannot be a ZIP.
    expect(storeCountries("Lushnje, AL, 9001", ["US"])).toEqual(["AL"]);
    expect(storeCountries("Lushnje, AL #9001", ["US"])).toEqual(["US"]);
  });
  it("the role page and the backfill agree on such a row stored with no country", async () => {
    const { worldJobGeo } = await import("@/lib/geo/job-geo");
    const { planGeoFix } = await import("../../../scripts/world-backfill-geo");
    expect(worldJobGeo({ location: "Siliana, TN, 6100", country: "", countries: "[]", workMode: "onsite" }).codes).toEqual([]);
    expect(planGeoFix({ id: "1", location: "Siliana, TN, 6100", country: "", countries: "[]", regions: "" })).toBeNull();
  });
  it("is fast enough for ingest", async () => {
    const { storeCountries } = await import("./store");
    const lines = ["Austin, TX", "Kenitra, MA, 14000", "Lisbon, Portugal", "Remote - US", "München, BY, DE"];
    const t0 = performance.now();
    for (let i = 0; i < 2000; i++) storeCountries(lines[i % lines.length], ["US"]);
    expect((performance.now() - t0) / 2000).toBeLessThan(2);
  });
});
