import { describe, expect, it } from "vitest";
import { cleanCompany, listRemote, parseSite, readDetail, remoteFacets, robotsAllows, robotsRules, siteAllowed, workdayLocationCountries, type Fetch } from "./reader";
import { locationLine, placeLabel } from "./sync";
import { WORKDAY_SITES } from "./sites";

const site = parseSite("acme|wd5|Careers");

describe("robots.txt", () => {
  it("disallows a site whose career pages are blocked for every crawler", () => {
    expect(siteAllowed("User-agent: *\nDisallow: /Careers/\nDisallow: /refreshFacet/", site)).toBe(false);
    expect(siteAllowed("User-agent: *\nAllow: /Careers/\nDisallow: /refreshFacet/", site)).toBe(true);
    expect(siteAllowed("", site)).toBe(true);
    // Rules for another crawler do not apply to us.
    expect(siteAllowed("User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nAllow: /", site)).toBe(true);
    expect(siteAllowed("User-agent: *\nDisallow: /wday/", site)).toBe(false);
  });
  it("uses the longest match, Allow on a tie", () => {
    const rules = robotsRules("User-agent: *\nDisallow: /\nAllow: /Careers/");
    expect(robotsAllows(rules, "/Careers/job/x")).toBe(true);
    expect(robotsAllows(rules, "/Other/job/x")).toBe(false);
  });
  it("has 594 sites, none of them internal", () => {
    expect(WORKDAY_SITES.length).toBe(594);
    expect(WORKDAY_SITES.some((s) => /alumni|redeploy|confidential|referral|campus/i.test(s))).toBe(false);
    expect(new Set(WORKDAY_SITES.map((s) => s.toLowerCase())).size).toBe(WORKDAY_SITES.length);
  });
});

describe("remote facets", () => {
  it("keeps remote values by parameter and drops Not eligible / Hybrid / Field", () => {
    const facets = [
      { facetParameter: "remoteType", values: [{ descriptor: "Remote", id: "r1" }, { descriptor: "Remote Type - Not eligible", id: "r2" }, { descriptor: "Remote Type - Hybrid", id: "r3" }, { descriptor: "Fully Remote", id: "r4" }] },
      { facetParameter: "locationMainGroup", values: [{ facetParameter: "locations", values: [{ descriptor: "Remote - USA", id: "l1" }, { descriptor: "Boston", id: "l2" }, { descriptor: "Remote - Field Based", id: "l3" }] }] },
    ];
    expect(remoteFacets(facets)).toEqual({ remoteType: ["r1", "r4"], locations: ["l1"] });
  });
});

/** Fake Workday: `jobs[param]` are the paths returned for that facet; pages of 20. */
function fakeWorkday(jobs: Record<string, string[]>, opts: { failPage?: number } = {}): Fetch {
  return async (url, init) => {
    if (init?.method !== "POST") return { status: 404, json: null };
    const body = init.body as { appliedFacets: Record<string, string[]>; offset: number };
    const param = Object.keys(body.appliedFacets)[0];
    if (!param) return { status: 200, json: { total: 999, jobPostings: [], facets: [{ facetParameter: "remoteType", values: Object.keys(jobs).filter((k) => k === "remoteType").map(() => ({ descriptor: "Remote", id: "r" })) }, { facetParameter: "locations", values: Object.keys(jobs).filter((k) => k === "locations").map(() => ({ descriptor: "Remote - US", id: "l" })) }] } };
    if (opts.failPage !== undefined && body.offset === opts.failPage) return { status: 500, json: null };
    const all = jobs[param];
    return { status: 200, json: { total: body.offset === 0 ? all.length : 0, jobPostings: all.slice(body.offset, body.offset + 20).map((p) => ({ externalPath: p, title: `Role ${p}` })) } };
  };
}
const paths = (n: number, prefix = "/job/x/R") => Array.from({ length: n }, (_, i) => `${prefix}${i}`);

describe("listRemote", () => {
  it("pages through every facet and joins them without repeats", async () => {
    const r = await listRemote(site, fakeWorkday({ remoteType: paths(45), locations: [...paths(5), ...paths(3, "/job/y/L")] }));
    expect(r.ok && r.postings.length).toBe(48);
  });
  it("is not ok when a page fails, so nothing gets closed", async () => {
    expect((await listRemote(site, fakeWorkday({ remoteType: paths(45) }, { failPage: 20 }))).ok).toBe(false);
  });
  it("is ok and empty for a site without remote roles", async () => {
    const r = await listRemote(site, fakeWorkday({}));
    expect(r).toEqual({ ok: true, total: 0, postings: [] });
  });
});

const detail = (over: Record<string, unknown> = {}) => ({
  jobPostingInfo: {
    id: "abc", title: "Study Manager - FSP - EMEA", location: "Remote, Bulgaria", additionalLocations: ["Remote, Romania", "Remote, Spain"],
    country: { descriptor: "Bulgaria" }, remoteType: "Fully Remote", startDate: "2026-11-26", jobReqId: "R-01369392", posted: true, canApply: true,
    externalUrl: "https://acme.wd5.myworkdayjobs.com/Careers/job/Remote-Bulgaria/Study-Manager_R-01369392",
    jobDescription: "<p>Lead studies.</p><ul><li>5 years</li></ul>", ...over,
  },
  hiringOrganization: { name: "Acme Holdings Inc.", url: "" },
});

describe("readDetail", () => {
  const one = (status: number, json: unknown): Fetch => async () => ({ status, json });
  it("reads the role with all its countries", async () => {
    const r = await readDetail(site, "/job/x/R1", one(200, detail()));
    expect(r.kind).toBe("open");
    if (r.kind !== "open") return;
    expect(r.role).toMatchObject({ externalId: "workday:acme:R-01369392", company: "Acme Holdings", remote: true, postedAt: "2026-11-26T12:00:00.000Z" });
    expect(r.role.countries).toEqual(expect.arrayContaining(["BG", "RO", "ES"]));
    expect(r.role.description).toBe("Lead studies.\n\n• 5 years");
  });
  it("404 and unposted roles are gone", async () => {
    expect((await readDetail(site, "/x", one(404, null))).kind).toBe("gone");
    expect((await readDetail(site, "/x", one(200, detail({ posted: false })))).kind).toBe("gone");
    expect((await readDetail(site, "/x", one(503, null)))).toEqual({ kind: "error", status: 503 });
    expect((await readDetail(site, "/x", one(403, { errorCode: "S22", httpStatus: 403, message: "permission denied" }))).kind).toBe("gone");
    expect((await readDetail(site, "/x", one(403, null))).kind).toBe("error");
  });
  it("is not remote when remoteType says Not eligible or Hybrid", async () => {
    for (const remoteType of ["Remote Type - Not eligible", "Remote Type - Hybrid", "On Site"]) {
      const r = await readDetail(site, "/x", one(200, detail({ remoteType })));
      expect(r.kind === "open" && r.role.remote).toBe(false);
    }
    const noType = await readDetail(site, "/x", one(200, detail({ remoteType: undefined, location: "Remote-MO", additionalLocations: [] })));
    expect(noType.kind === "open" && noType.role.remote).toBe(true);
  });
});

describe("locations", () => {
  it("reads US state codes next to Remote as the US, not Macau or Panama", () => {
    expect(workdayLocationCountries("Remote-MO")).toEqual(["US"]);
    expect(workdayLocationCountries("Remote, PA")).toEqual(["US"]);
    expect(workdayLocationCountries("Remote - Germany")).toEqual(["DE"]);
    expect(workdayLocationCountries("Remote - California")).toEqual(["US"]);
  });
  it("labels and lines", () => {
    expect(placeLabel("Remote, Bulgaria")).toBe("Bulgaria");
    expect(placeLabel("Poland - Remote")).toBe("Poland");
    expect(placeLabel("Remote")).toBe("Remote");
    expect(locationLine(["Remote, Bulgaria", "Remote, Romania", "Remote, Spain", "Remote, Serbia"])).toBe("Remote · Bulgaria, Romania, Spain +1");
    expect(locationLine(["Remote-MO"])).toBe("Remote-MO");
  });
  it("cleans legal suffixes from the employer name", () => {
    expect(cleanCompany("Centene Management Company LLC", "centene")).toBe("Centene Management Company");
    expect(cleanCompany("", "gehc")).toBe("Gehc");
  });
});

describe("workdayBaseTitle", async () => {
  const { workdayBaseTitle } = await import("./sync");
  it("drops state and country suffixes, keeps levels, languages and title words", () => {
    expect(workdayBaseTitle("Claims Specialist - Remote MO", ["Remote-MO"])).toBe("Claims Specialist");
    expect(workdayBaseTitle("Nurse Case Manager (Remote - Texas)", ["Remote - Texas"])).toBe("Nurse Case Manager");
    expect(workdayBaseTitle("Account Manager - Remote, PA", ["Remote, PA"])).toBe("Account Manager");
    expect(workdayBaseTitle("Study Manager - FSP - EMEA", ["Remote, Bulgaria"])).toBe("Study Manager - FSP");
    expect(workdayBaseTitle("Engineer - AI", ["Remote, USA"])).toBe("Engineer - AI");
    expect(workdayBaseTitle("Analyst II", ["Remote"])).toBe("Analyst II");
    expect(workdayBaseTitle("Interpreter - Spanish Speaker", ["Remote"])).toBe("Interpreter - Spanish Speaker");
  });
});

describe("place labels without work-from-home words", async () => {
  const { placeLabel, locationLine, workdayBaseTitle } = await import("./sync");
  it("drops Work from Home / Teletravail and stray separators", () => {
    expect(placeLabel("Work from Home, France")).toBe("France");
    expect(placeLabel("TELETRAVAIL, QC, CAN")).toBe("QC, CAN");
    expect(placeLabel("WA Work From Home")).toBe("WA");
    expect(locationLine(["Work from Home, France", "Work from Home, Italy"])).toBe("Remote · France, Italy");
    expect(workdayBaseTitle("Clinical Education Specialist (CES) -", ["Remote"])).toBe("Clinical Education Specialist (CES)");
  });
});

import { stripOrgCode } from "./reader";
describe("APP-553 L3 · organisation codes (round 2: the exact EIN shape only)", () => {
  it("drops a US tax id, with or without a separator", () => {
    expect(stripOrgCode("94-1687665 Bank of America, National Association")).toBe("Bank of America, National Association");
    expect(stripOrgCode("13-5674085 Merrill Lynch, Pierce, Fenner & Smith")).toBe("Merrill Lynch, Pierce, Fenner & Smith");
    expect(stripOrgCode("13-5674085 - Merrill Lynch")).toBe("Merrill Lynch");
  });
  it.each(["12-34567890 Foo", "3M Company", "C3 AI", "2U Inc", "3D Systems", "1Password", "37signals", "7-Eleven", "23andMe", "1-800-Flowers.com", "100 Thieves", "Bank of America"])("keeps %s whole", (name) => {
    expect(stripOrgCode(name)).toBe(name);
  });
});
