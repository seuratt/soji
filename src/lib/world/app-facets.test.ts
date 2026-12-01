import { describe, expect, it } from "vitest";
import { appFacetsFor, cityOf } from "./app-facets";

const name = (c: string) => ({ PT: "Portugal", US: "United States", GB: "United Kingdom" })[c];
describe("APP-553 · App facets of a Worldwide role", () => {
  it.each([
    ["Lisbon, Portugal", "PT", "Lisbon"],
    ["Portugal - Lisbon Office", "PT", "Lisbon"],
    ["Hub - Porto", "PT", "Porto"],
    ["PT Hours", "PT", ""],
    ["Hybrid", "PT", ""],
    ["United States", "US", ""],
    ["New York, NY; Austin, TX", "US", "New York"],
    ["London +2", "GB", "London"],
    // QA I12: aliases, regions, "<company> UK" and country-code prefixes.
    ["New York City", "US", "New York"],
    ["NYC", "US", "New York"],
    ["California", "US", ""],
    ["Zilch UK", "GB", ""],
    ["UK-Bristol", "GB", "Bristol"],
    ["Airside Center of Excellence", "US", ""],
    ["Lisboa, Portugal", "PT", "Lisbon"],
  ])("city of %s", (loc, c, want) => expect(cityOf(loc, name, c)).toBe(want));

  it("kinds, areas, sectors and level as packed columns", () => {
    const f = appFacetsFor({ title: "Senior Product Designer", company: "Health Co", description: "This is a part-time role.", location: "Lisbon, Portugal", country: "PT", workMode: "hybrid" });
    expect(f).toMatchObject({ appKinds: ",parttime,", appAreas: ",product_design,", appLevel: "senior", appCity: "Lisbon" });
    expect(f.appSectors).toContain(",health,");
  });
  it("unknown kind → the App row's default (full time); no level words → ''", () => {
    expect(appFacetsFor({ title: "Accountant", company: "X", description: "", location: "", country: "PT", workMode: "onsite" })).toMatchObject({ appKinds: ",fulltime,", appLevel: "" });
  });
});

import { postingKeys } from "./app-facets";
describe("APP-553 B1 · posting keys", () => {
  it("rare values get postings; broad ones (no level, full time) do not", () => {
    expect(postingKeys({ appKinds: ",fulltime,contract,", appAreas: ",data,", appSectors: ",health,", appLevel: "senior", appCity: "Lisbon", visa: null, appReg: 1, salaryMin: 50000, salaryCurrency: "eur" }).sort()).toEqual(
      ["ar:data", "ct:lisbon", "kd:contract", "lv:senior", "py:EUR", "sc:health", "sp:1"].sort(),
    );
    expect(postingKeys({ appKinds: ",fulltime,", appAreas: "", appSectors: "", appLevel: "", appCity: "", visa: "no", appReg: 1, salaryMin: null, salaryCurrency: null })).toEqual(["vs:no"]);
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
describe("APP-553 round 2 R4 · every WorldJob writer refreshes the App's postings and appReg", () => {
  // The files that create or change open WorldJob rows (closing only sets closedAt: the posting path filters it out and the
  // snapshot script purges those postings). A new writer must call afterWorldWrite too.
  const writers: [string, number][] = [
    ["src/lib/world/store.ts", 3], // update, takeover, create
    ["src/lib/world/workday.ts", 4], // create, copy, detach, reopen
    ["src/lib/world/workable.ts", 1], // copy
    ["src/lib/world/signals.ts", 1], // signals backfill
    ["src/lib/world/app-facets.ts", 2], // facets backfill, reconcile
    ["scripts/world-clean-company.ts", 1], // company cleanup
  ];
  it.each(writers)("%s calls afterWorldWrite (%i paths)", (file, n) => {
    const text = readFileSync(join(process.cwd(), file), "utf8");
    expect((text.match(/await afterWorldWrite\(/g) ?? []).length).toBeGreaterThanOrEqual(n);
  });
});

describe("APP-553 round 3 · the country-code repair refreshes the App too", () => {
  it("world migrate and the snapshot script pass afterWorldWrite to backfillCountryCodes", () => {
    expect(readFileSync(join(process.cwd(), "scripts/world-snapshots.ts"), "utf8")).toContain('backfillCountryCodes(wdb(), "WorldJob", afterWorldWrite)');
    expect(readFileSync(join(process.cwd(), "src/lib/world/migrate.ts"), "utf8")).toContain('backfillCountryCodes(db, "WorldJob", async (ids) => (await import("./app-facets")).afterWorldWrite(ids))');
  });
});
