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
        const found: string[] = (get(c).match(/\{\w+\}/g) ?? []).sort();
        const expected: string[] = (get(en).match(/\{\w+\}/g) ?? []).sort();
        // The singular may spell the number out ("un’altra offerta"), so {n} is optional there; nothing else may be added.
        if (k.startsWith("more.countOne")) expect(found.every((x) => expected.includes(x)), `${l}:${k}`).toBe(true);
        else expect(found, `${l}:${k}`).toEqual(expected);
      }
    }
  });

  it("uses Pedro's sentence only with a real count; 0 or no count makes no claim that matching jobs exist", () => {
    expect(moreLine(matchCopy("pt"), { n: 12, capped: false })).toBe("Existem mais 12 vagas compatíveis contigo. Vê-as no SOJI Pro e candidata-te a esta vaga com um CV adaptado a ela.");
    expect(moreLine(matchCopy("en"), { n: 50, capped: true })).toBe("There are 50+ more jobs that match you. See them in SOJI Pro and apply to this job with a CV tailored to it.");
    for (const l of MATCH_LOCALES) {
      const c = matchCopy(l);
      for (const blocked of [false, true]) {
        expect(moreLine(c, null, blocked), l).toBe(moreLine(c, { n: 0, capped: false }, blocked));
        expect(moreLine(c, null, blocked), l).not.toMatch(/\d/);
      }
    }
    expect(moreLine(matchCopy("en"), null)).toBe("See which jobs fit you in SOJI Pro and apply to this job with a CV tailored to it.");
    expect(moreLine(matchCopy("en"), null)).not.toMatch(/there are|match you/i);
  });

  it("a blocked role (cannot apply, or 35% or less) gets no invitation to apply to it", () => {
    expect(moreLine(matchCopy("pt"), { n: 7, capped: false }, true)).toBe("Existem mais 7 vagas compatíveis contigo. Vê-as no SOJI Pro.");
    expect(moreLine(matchCopy("en"), { n: 7, capped: false }, true)).toBe("There are 7 more jobs that match you. See them in SOJI Pro.");
    expect(moreLine(matchCopy("en"), null, true)).toBe("See which jobs fit you in SOJI Pro.");
    for (const l of MATCH_LOCALES) {
      const c = matchCopy(l);
      expect(c.more.countShort.length, l).toBeLessThan(c.more.count.length);
      expect(c.more.openShort.length, l).toBeLessThan(c.more.open.length);
    }
  });

  it("puts country names in brackets, never after a preposition that needs an article", () => {
    for (const l of MATCH_LOCALES) {
      const c = matchCopy(l);
      for (const t of [c.reasons.country, c.reasons.office_here, c.gaps.country_closed, c.gaps.office_abroad, c.gaps.country_list]) expect(t, l).toMatch(/\(\{countr(y|ies)\}\)/);
    }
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

describe("moreLine plurals", () => {
  const LOCALES = ["en", "pt", "es", "fr", "de", "it", "hi"];
  it("1: the singular in every language", () => {
    expect(moreLine(matchCopy("en"), { n: 1, capped: false }, false, "en")).toBe("There is 1 more job that matches you. See it in SOJI Pro and apply to this job with a CV tailored to it.");
    expect(moreLine(matchCopy("en"), { n: 1, capped: false }, true, "en")).toBe("There is 1 more job that matches you. See it in SOJI Pro.");
    expect(moreLine(matchCopy("pt"), { n: 1, capped: false }, false, "pt")).toBe("Existe mais 1 vaga compatível contigo. Vê-a no SOJI Pro e candidata-te a esta vaga com um CV adaptado a ela.");
    for (const l of LOCALES) {
      const c = matchCopy(l);
      for (const blocked of [false, true]) {
        expect(moreLine(c, { n: 1, capped: false }, blocked, l), l).toBe(fillMatch(blocked ? c.more.countOneShort : c.more.countOne, { n: 1 }));
        expect(c.more.countOne, l).not.toBe(c.more.count);
      }
    }
  });
  it("2 and 50+: the plural in every language", () => {
    for (const l of LOCALES) {
      const c = matchCopy(l);
      for (const blocked of [false, true]) {
        const plural = blocked ? c.more.countShort : c.more.count;
        expect(moreLine(c, { n: 2, capped: false }, blocked, l), l).toBe(fillMatch(plural, { n: 2 }));
        expect(moreLine(c, { n: 50, capped: true }, blocked, l), l).toBe(fillMatch(plural, { n: "50+" }));
      }
    }
    expect(moreLine(matchCopy("en"), { n: 2, capped: false }, false, "en")).toMatch(/^There are 2 more jobs/);
    expect(moreLine(matchCopy("de"), { n: 50, capped: true }, true, "de")).toMatch(/^Es gibt 50\+ weitere Stellen/);
  });
  it("singular forms keep the same register and shape as the reviewed plurals", () => {
    for (const l of LOCALES) {
      const c = matchCopy(l);
      expect(c.more.countOne.includes("SOJI Pro"), l).toBe(true);
      expect(c.more.countOneShort.length, l).toBeLessThan(c.more.countOne.length);
    }
    expect(matchCopy("de").more.countOne).toMatch(/Ihnen/);
  });
});
