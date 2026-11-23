import { describe, expect, it } from "vitest";
import { TOOLS_COPY } from "./copy";
import { routing } from "@/i18n/routing";

function paths(v: unknown, p = ""): [string, string][] {
  if (typeof v === "string") return [[p, [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",")]];
  if (Array.isArray(v)) return v.flatMap((x, i) => paths(x, `${p}[${i}]`));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => paths(x, p ? `${p}.${k}` : k));
  return [[p, typeof v]];
}

describe("tools copy", () => {
  const en = new Map(paths(TOOLS_COPY.en));
  for (const l of routing.locales.filter((x) => x !== "en")) {
    it(`${l}: same keys and placeholders as English, no empty strings`, () => {
      expect(TOOLS_COPY[l], l).toBeDefined();
      const got = paths(TOOLS_COPY[l]);
      expect(got.map(([k]) => k).sort()).toEqual([...en.keys()].sort());
      for (const [k, ph] of got) expect(ph, `${l} ${k}`).toBe(en.get(k));
      for (const [k] of got) expect(k).toBeTruthy();
    });
  }
});
