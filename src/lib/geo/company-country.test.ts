import { describe, expect, it, vi } from "vitest";
import { boardCountry, boardCountryCache, boardMajority, companyCountryOf, countryOfDomain } from "./company-country";

describe("employer country for remote JobPosting (Pedro 2026-12-05)", () => {
  it("reads the source", () => {
    expect(companyCountryOf({ source: "usajobs", url: "https://www.usajobs.gov/job/1" })).toBe("US");
    expect(companyCountryOf({ source: "bundesagentur", url: "https://www.arbeitsagentur.de/x" })).toBe("DE");
  });
  it("reads a country TLD of the employer's own site, not ATS hosts or generic TLDs", () => {
    expect(countryOfDomain("https://karriere.acme.de/jobs/1")).toBe("DE");
    expect(countryOfDomain("https://jobs.acme.co.uk/1")).toBe("GB");
    expect(countryOfDomain("https://acme.com.br/vagas")).toBe("BR");
    expect(countryOfDomain("https://boards.greenhouse.io/acme/jobs/1")).toBeNull();
    expect(countryOfDomain("https://acme.myworkdayjobs.com/x")).toBeNull();
    expect(countryOfDomain("https://acme.io/careers")).toBeNull();
    expect(countryOfDomain("https://acme.com/careers")).toBeNull();
    expect(countryOfDomain("not a url")).toBeNull();
    expect(companyCountryOf({ source: "greenhouse", url: "https://boards.greenhouse.io/acme/jobs/1", applyUrl: "https://acme.nl/apply" })).toBe("NL");
  });
  it("takes a board's clear majority only", () => {
    expect(boardMajority(["US", "US", "US", "GB", "US"])).toBe("US");
    expect(boardMajority(["US", "US", "GB", "GB", "DE"])).toBeNull();
    expect(boardMajority(["US", "US"])).toBeNull();
  });
  it("reads a board with a capped LIMIT query and skips multi-employer boards", async () => {
    const q = vi.fn(async () => [{ country: "FR" }, { country: "FR" }, { country: "FR" }, { country: "FR" }, { country: "BE" }]);
    expect(await boardCountry({ $queryRawUnsafe: q } as never, "acme")).toBe("FR");
    expect((q.mock.calls[0] as unknown as string[])[0]).toMatch(/^SET STATEMENT max_statement_time=2 FOR SELECT .* LIMIT 200$/);
    expect(await boardCountry({ $queryRawUnsafe: q } as never, "stapply")).toBeNull();
    expect(q).toHaveBeenCalledTimes(1);
  });
});

describe("board country cache (load review)", () => {
  it("reads a board once per 24 h, found or not, and keeps at most `max` boards", async () => {
    let t = 0;
    const read = vi.fn(async (b: string) => (b === "acme" ? "FR" : null));
    const c = boardCountryCache({ read, now: () => t, max: 2 });
    expect(await c.get("acme")).toBe("FR");
    expect(await c.get("acme")).toBe("FR");
    expect(await c.get("none")).toBeNull();
    expect(await c.get("none")).toBeNull();
    expect(read).toHaveBeenCalledTimes(2);
    t = 86_400_001;
    await c.get("acme");
    expect(read).toHaveBeenCalledTimes(3);
    await c.get("third");
    expect(c.size()).toBe(2);
  });
  it("one read at a time: a second board while busy gets null and is not remembered; same board shares the read", async () => {
    let release!: (v: string) => void;
    const read = vi.fn((b: string) => (b === "slow" ? new Promise<string>((r) => { release = r; }) : Promise.resolve("DE")));
    const c = boardCountryCache({ read });
    const a = c.get("slow");
    const b = c.get("slow");
    expect(await c.get("other")).toBeNull();
    release("US");
    expect(await a).toBe("US");
    expect(await b).toBe("US");
    expect(await c.get("other")).toBe("DE");
    expect(read).toHaveBeenCalledTimes(2);
  });
  it("no read while the store is down, on a timeout or for multi-employer boards", async () => {
    const read = vi.fn(() => new Promise<string>(() => {}));
    expect(await boardCountryCache({ read, available: () => false }).get("acme")).toBeNull();
    expect(await boardCountryCache({ read, timeoutMs: 5 }).get("acme")).toBeNull();
    expect(await boardCountryCache({ read }).get("stapply")).toBeNull();
    expect(read).toHaveBeenCalledTimes(1);
  });
});
