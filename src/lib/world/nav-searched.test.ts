import { describe, expect, it } from "vitest";
import { countryOfGscKey, countryOfPath, parseGscCsv, rankSearched } from "./nav-searched";

describe("most searched countries (weekly script, no external calls)", () => {
  it("reads hub, visa and AI country paths", () => {
    expect(countryOfPath("/jobs/worldwide/country/portugal")).toBe("PT");
    expect(countryOfPath("/pt/jobs/worldwide/visa-sponsorship/united-kingdom")).toBe("GB");
    expect(countryOfPath("/jobs/country/united-states")).toBe("US");
    expect(countryOfPath("/jobs/worldwide/senior-nurse-abc")).toBeNull();
  });
  it("reads a Search Console CSV (queries and pages)", () => {
    const rows = parseGscCsv('﻿Top queries,Clicks,Impressions,CTR,Position\n"vagas em portugal",12,900,1.3%,8\nremote jobs,40,"2,000",2%,5\n');
    expect(rows).toEqual([{ key: "vagas em portugal", clicks: 12, impressions: 900 }, { key: "remote jobs", clicks: 40, impressions: 2000 }]);
    expect(countryOfGscKey("vagas em portugal")).toBe("PT");
    expect(countryOfGscKey("remote jobs")).toBeNull();
    expect(countryOfGscKey("https://hiring.sojistudio.com/es/jobs/worldwide/country/spain")).toBe("ES");
  });
  it("ranks by visits + 3×clicks + impressions/50, keeps the default with too little data", () => {
    const hits = ["portugal", "brazil", "spain", "germany", "france", "india"].map((s, i) => ({ path: `/jobs/worldwide/country/${s}`, n: 100 - i * 10 }));
    expect(rankSearched(hits, [{ key: "jobs in india", clicks: 30, impressions: 0 }])?.slice(0, 2)).toEqual(["IN", "PT"]);
    expect(rankSearched(hits.slice(0, 3))).toBeNull();
  });
});
