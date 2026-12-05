import { describe, expect, it } from "vitest";
import { FILTER_LIMIT, createFilterLimiter, isFilteredWorldList } from "./crawl-limit";

const qs = (s: string) => new URLSearchParams(s);
const from = (ip: string) => new Headers({ "x-forwarded-for": ip });

describe("isFilteredWorldList", () => {
  it("matches filtered or searched Worldwide and Tech lists in every locale", () => {
    expect(isFilteredWorldList("/jobs/worldwide", qs("country=us"))).toBe(true);
    expect(isFilteredWorldList("/pt/jobs/worldwide", qs("q=designer"))).toBe(true);
    expect(isFilteredWorldList("/de/jobs/tech-startups", qs("mode=remote&page=2"))).toBe(true);
  });
  it("leaves plain lists, pages, job pages and other sections alone", () => {
    expect(isFilteredWorldList("/jobs/worldwide", qs(""))).toBe(false);
    expect(isFilteredWorldList("/jobs/worldwide", qs("page=3"))).toBe(false);
    expect(isFilteredWorldList("/jobs/worldwide", qs("country="))).toBe(false);
    expect(isFilteredWorldList("/pt/jobs/worldwide/senior-designer-acme-ab12cd", qs("country=us"))).toBe(false);
    expect(isFilteredWorldList("/jobs", qs("country=us"))).toBe(false);
  });
});

describe("filter limiter", () => {
  it("allows FILTER_LIMIT filtered pages a minute per address, then asks to wait", () => {
    let t = 0;
    const l = createFilterLimiter(() => t);
    for (let i = 0; i < FILTER_LIMIT; i++) expect(l.check("/jobs/worldwide", qs(`country=c${i}`), from("1.1.1.1"))).toBeNull();
    const wait = l.check("/jobs/worldwide", qs("country=x"), from("1.1.1.1"));
    expect(wait).toBeGreaterThan(0);
    expect(l.check("/jobs/worldwide", qs("country=x"), from("2.2.2.2"))).toBeNull();
    t = 61_000;
    expect(l.check("/jobs/worldwide", qs("country=x"), from("1.1.1.1"))).toBeNull();
  });
  it("never counts unfiltered requests", () => {
    const l = createFilterLimiter(() => 0);
    for (let i = 0; i < FILTER_LIMIT * 3; i++) expect(l.check("/jobs/worldwide", qs(`page=${i}`), from("1.1.1.1"))).toBeNull();
    expect(l.check("/jobs/worldwide", qs("country=us"), from("1.1.1.1"))).toBeNull();
  });
});
