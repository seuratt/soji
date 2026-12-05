import { describe, expect, it } from "vitest";
import { LIVE_LOCALES } from "@/i18n/config";
import { MATCH_LOCALES, matchCopy } from "./copy";
import { fillMatch, moreLine } from "./fill";

const keysOf = (o: unknown, prefix = ""): string[] =>
  o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => keysOf(v, `${prefix}${k}.`)) : [prefix.slice(0, -1)];

describe("match copy", () => {
  it("exists for every live site language, with the same keys and placeholders", () => {
    for (const l of LIVE_LOCALES) expect(MATCH_LOCALES).toContain(l);
    const en = matchCopy("en");
    for (const l of MATCH_LOCALES) {
      const c = matchCopy(l);
      expect(keysOf(c).sort()).toEqual(keysOf(en).sort());
      for (const k of keysOf(en)) {
        const get = (o: unknown) => k.split(".").reduce((x: unknown, p) => (x as Record<string, unknown>)[p], o) as string;
        expect((get(c).match(/\{\w+\}/g) ?? []).sort(), `${l}:${k}`).toEqual((get(en).match(/\{\w+\}/g) ?? []).sort());
      }
    }
  });

  it("uses Pedro's sentence with the number, 50+, without a number, and a variant for zero", () => {
    expect(moreLine(matchCopy("pt"), { n: 12, capped: false })).toBe("Existem mais 12 vagas compatíveis contigo. Vê-as no SOJI Pro e candidata-te a esta vaga com um CV adaptado a ela.");
    expect(moreLine(matchCopy("en"), { n: 50, capped: true })).toBe("There are 50+ more jobs that match you. See them in SOJI Pro and apply to this job with a CV tailored to it.");
    expect(moreLine(matchCopy("en"), null)).toBe("There are more jobs that match you. See them in SOJI Pro and apply to this job with a CV tailored to it.");
    const zero = moreLine(matchCopy("en"), { n: 0, capped: false });
    expect(zero).not.toMatch(/more jobs/);
    expect(zero).not.toMatch(/\d/);
  });

  it("falls back to English for an unknown language", () => {
    expect(matchCopy("xx").title).toBe(matchCopy("en").title);
  });

  it("never promises more than one tailored CV, replies, interviews or income", () => {
    for (const l of MATCH_LOCALES) {
      const all = JSON.stringify(matchCopy(l)).toLowerCase();
      expect(all, l).not.toMatch(/interview|entrevista|guarantee|garant|income|rendimento|ingreso|\b(2|3|5|10)\s*(cv|tailored)/);
    }
    expect(matchCopy("en").trialNote).toMatch(/1 tailored CV/);
    expect(matchCopy("pt").trialNote).toMatch(/1 CV adaptado/);
  });

  it("fills placeholders and leaves unknown ones", () => {
    expect(fillMatch("{percent}% · {x}", { percent: 72 })).toBe("72% · {x}");
  });
});
