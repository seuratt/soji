import { describe, expect, it } from "vitest";
import { countJobs, countsFor } from "./snapshot-core";
import type { MarketJob } from "./types";

const job = (o: Partial<MarketJob>): MarketJob => ({ id: Math.random().toString(), source: "t", title: "T", company: "C", url: "https://x.com", location: "", remote: true, countries: "worldwide", postedAt: null, description: "", tags: [], attribution: { name: "n", url: "https://x.com" }, ...o });

describe("market counts", () => {
  const snap = countJobs([
    job({ countries: "worldwide" }),
    job({ countries: ["PT", "ES"] }),
    job({ remote: false, workplace: "hybrid", countries: ["PT"] }),
    job({ remote: false, workplace: "onsite", countries: ["PT"] }),
    job({ remote: false, workplace: "onsite", countries: ["DE"] }),
  ]);
  it("counts remote worldwide for everyone and offices only where they are", () => {
    expect(snap.worldwideRemote).toBe(1);
    expect(snap.byCountry.PT).toEqual({ remote: 1, hybrid: 1, onsite: 1 });
    expect(countsFor(snap, ["PT"], false)).toEqual({ remote: 2, hybrid: 1, onsite: 1 });
    expect(countsFor(snap, ["PT", "DE"], false)).toEqual({ remote: 2, hybrid: 1, onsite: 2 });
    expect(countsFor(snap, [], true)).toEqual({ remote: 1, hybrid: 0, onsite: 0 });
    expect(countsFor(snap, ["FR"], false)).toEqual({ remote: 1, hybrid: 0, onsite: 0 });
    expect(countsFor(null, ["PT"], false)).toBeNull();
  });
});
