import { describe, expect, it } from "vitest";
import {
  GLOBAL_FILTER_LIMIT,
  createGlobalFilterLimiter,
  impossibleFilters,
  validVisitorToken,
  visitorCheckPage,
  visitorToken,
} from "./bot-gate";

const qs = (s: string) => new URLSearchParams(s);
const DAY = 86_400_000;

describe("visitor mark", () => {
  it("accepts today's and yesterday's mark, refuses older, empty and forged ones", async () => {
    const now = 20_000 * DAY + 5_000;
    const today = await visitorToken(20_000);
    const yesterday = await visitorToken(19_999);
    expect(today).toHaveLength(22);
    expect(today).not.toBe(yesterday);
    expect(await validVisitorToken(today, now)).toBe(true);
    expect(await validVisitorToken(yesterday, now)).toBe(true);
    expect(await validVisitorToken(await visitorToken(19_998), now)).toBe(false);
    expect(await validVisitorToken(undefined, now)).toBe(false);
    expect(await validVisitorToken("", now)).toBe(false);
    expect(await validVisitorToken("x".repeat(22), now)).toBe(false);
  });

  it("check page sets the mark from a script without writing it out whole, and links the plain list", async () => {
    const t = await visitorToken();
    const html = visitorCheckPage(t, "/pt/jobs/worldwide");
    expect(html).not.toContain(t);
    expect(html).toContain(t.split("").reverse().join(""));
    expect(html).toContain("soji_v=");
    expect(html).toContain('href="/pt/jobs/worldwide"');
    expect(html).toContain("noindex");
  });

  it("check page link cannot carry markup", () => {
    expect(visitorCheckPage("a".repeat(22), '/jobs/worldwide"><script>x</script>')).not.toContain("<script>x");
  });
});

describe("impossible filter mixes", () => {
  it("flags a hub city of another country and a country outside the chosen region", () => {
    expect(impossibleFilters(qs("country=DK&loc=Tokyo&mode=remote&region=WW"))).toBe(true);
    expect(impossibleFilters(qs("country=PH&days=1-2&loc=Amsterdam&region=EU"))).toBe(true);
    expect(impossibleFilters(qs("area=product&country=KE&days=3&mode=hybrid&region=NA"))).toBe(true);
    expect(impossibleFilters(qs("area=sales&country=HR&loc=Montreal"))).toBe(true);
  });

  it("leaves possible and unknown mixes alone", () => {
    expect(impossibleFilters(qs("country=JP&loc=Tokyo"))).toBe(false);
    expect(impossibleFilters(qs("country=PT&region=EU"))).toBe(false);
    expect(impossibleFilters(qs("country=US&region=WW&visa=yes"))).toBe(false);
    expect(impossibleFilters(qs("country=US&loc=Dublin, OH"))).toBe(false); // "not" rule: Dublin, Ohio is not the hub city
    expect(impossibleFilters(qs("country=XK&region=EU"))).toBe(false); // country in no region list
    expect(impossibleFilters(qs("country=FR&loc=Smallville"))).toBe(false); // unknown place
    expect(impossibleFilters(qs("loc=Tokyo&region=EU"))).toBe(false); // no country chosen
    expect(impossibleFilters(qs("q=designer"))).toBe(false);
  });
});

describe("global ceiling", () => {
  it("allows GLOBAL_FILTER_LIMIT filtered pages a minute for the whole site, then a short wait", () => {
    let t = 0;
    const l = createGlobalFilterLimiter(() => t);
    for (let i = 0; i < GLOBAL_FILTER_LIMIT; i++) expect(l.check()).toBeNull();
    const wait = l.check();
    expect(wait).toBeGreaterThan(0);
    expect(wait).toBeLessThanOrEqual(30);
    t = 61_000;
    expect(l.check()).toBeNull();
  });
});
