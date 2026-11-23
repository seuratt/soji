import { describe, expect, it } from "vitest";
import { PRO_COPY, proCopy } from "./copy";
import { routing } from "@/i18n/routing";

/** Every string path of an object, with its placeholders: arrays by index, objects by key. */
function paths(v: unknown, p = ""): [string, string][] {
  if (typeof v === "string") return [[p, [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",")]];
  if (typeof v === "boolean") return [[p, "bool"]];
  if (Array.isArray(v)) return v.flatMap((x, i) => paths(x, `${p}[${i}]`));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => paths(x, p ? `${p}.${k}` : k));
  return [[p, typeof v]];
}

describe("SOJI Pro copy", () => {
  const en = new Map(paths(PRO_COPY.en));
  it("exists for every site language", () => {
    for (const l of routing.locales) expect(PRO_COPY[l], l).toBeDefined();
  });
  for (const l of routing.locales.filter((x) => x !== "en")) {
    it(`${l}: same keys and placeholders as English`, () => {
      const got = new Map(paths(PRO_COPY[l]));
      expect([...got.keys()].sort()).toEqual([...en.keys()].sort());
      for (const [k, ph] of en) expect(got.get(k), `${l} ${k}`).toBe(ph);
    });
    it(`${l}: no empty strings and the pillars keep their screenshots`, () => {
      for (const [k] of paths(PRO_COPY[l])) expect(k).toBeTruthy();
      expect(PRO_COPY[l].pillars.map((f) => f.shots)).toEqual(PRO_COPY.en.pillars.map((f) => f.shots));
      expect(PRO_COPY[l].pillars.map((f) => f.key)).toEqual(PRO_COPY.en.pillars.map((f) => f.key));
    });
  }
});

describe("early-access days", () => {
  it("fills the days everywhere", () => {
    const c = proCopy("pt", 5);
    expect(JSON.stringify(c)).not.toContain("{days}");
    expect(c.compare.rows[0].free).toBe("5 dias depois de serem encontradas");
  });
  it("drops the early-access lines when it is off", () => {
    const c = proCopy("en", 0);
    expect(JSON.stringify(c.compare.rows)).not.toContain("days after");
    expect(c.compare.rows.length).toBe(PRO_COPY.en.compare.rows.length);
    expect(c.compare.rows[0].free).toBe("Without match score");
    expect(c.faq.items.length).toBe(PRO_COPY.en.faq.items.length - 1);
  });
});
