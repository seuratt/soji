import { describe, expect, it } from "vitest";
import { LIVE_LOCALES } from "@/i18n/config";
import { MATCH_LOCALES, matchCopy } from "./copy";
import { fillMatch, isLowMatch, moreLine, verdictOf } from "./fill";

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
        if (k === "more.countOne" || k === "more.betterOne") expect(found.every((x) => expected.includes(x)), `${l}:${k}`).toBe(true);
        else expect(found, `${l}:${k}`).toEqual(expected);
      }
    }
  });

  it("uses Pedro's sentence only with a real count; 0 or no count makes no claim that matching jobs exist", () => {
    expect(moreLine(matchCopy("pt"), { n: 12, capped: false }, false, "pt")).toBe("Existem mais 12 vagas compatíveis contigo. Vê-as no SOJI Pro e candidata-te a esta vaga com um CV adaptado a ela.");
    expect(moreLine(matchCopy("en"), { n: 50, capped: true }, false, "en")).toBe("50+ other jobs match you. See them in SOJI Pro and apply to this job with a CV tailored to it.");
    expect(moreLine(matchCopy("pt"), { n: 50, capped: true }, false, "pt")).toBe("Há mais de 50 outras vagas compatíveis contigo. Vê-as no SOJI Pro e candidata-te a esta vaga com um CV adaptado a ela.");
    expect(moreLine(matchCopy("es"), { n: 3, capped: false }, false, "es")).toBe("Hay otras 3 ofertas compatibles contigo. Míralas en SOJI Pro y postúlate a esta oferta con un CV adaptado a ella.");
    for (const l of MATCH_LOCALES) {
      const c = matchCopy(l);
      for (const low of [false, true]) {
        expect(moreLine(c, null, low, l), l).toBe(moreLine(c, { n: 0, capped: false }, low, l));
        expect(moreLine(c, null, low, l), l).not.toMatch(/\d/);
      }
    }
    expect(moreLine(matchCopy("en"), null)).toBe("See which jobs fit you in SOJI Pro and apply to this job with a CV tailored to it.");
    expect(moreLine(matchCopy("es"), { n: 3, capped: false }, false, "es")).not.toMatch(/más compatibles/);
  });

  it("under 40%: 'other jobs that may fit your CV better', no invitation to apply to this job", () => {
    expect(isLowMatch(39)).toBe(true);
    expect(isLowMatch(40)).toBe(false);
    expect(moreLine(matchCopy("en"), { n: 7, capped: false }, true, "en")).toBe("There are 7 other jobs that may fit your CV better. See them in SOJI Pro.");
    expect(moreLine(matchCopy("pt"), { n: 7, capped: false }, true, "pt")).toBe("Há 7 outras vagas que podem encaixar melhor no teu CV. Vê-as no SOJI Pro.");
    expect(moreLine(matchCopy("en"), { n: 1, capped: false }, true, "en")).toBe("There is 1 other job that may fit your CV better. See it in SOJI Pro.");
    expect(moreLine(matchCopy("pt"), { n: 50, capped: true }, true, "pt")).toBe("Há mais de 50 outras vagas que podem encaixar melhor no teu CV. Vê-as no SOJI Pro.");
    expect(moreLine(matchCopy("en"), null, true)).toBe("See which jobs fit you in SOJI Pro.");
    for (const l of MATCH_LOCALES) {
      const c = matchCopy(l);
      expect(c.more.better.length, l).toBeLessThan(c.more.count.length);
      expect(c.more.openShort.length, l).toBeLessThan(c.more.open.length);
    }
  });

  it("verdict word by %", () => {
    expect(verdictOf(70)).toBe("strong");
    expect(verdictOf(69)).toBe("partial");
    expect(verdictOf(40)).toBe("partial");
    expect(verdictOf(39)).toBe("low");
    expect(matchCopy("pt").verdict).toEqual({ strong: "Forte", partial: "Parcial", low: "Baixa" });
  });

  it("country names in brackets or after a label, never after a preposition that needs an article", () => {
    for (const l of MATCH_LOCALES) {
      const c = matchCopy(l);
      for (const t of [c.reasons.country, c.reasons.office_here, c.gaps.country_closed, c.gaps.country_list, c.countryBlocked]) expect(t, l).toMatch(/\(\{countr(y|ies)\}\)/);
      expect(c.gaps.office_abroad, l).toMatch(/[:：]\s*\{countries\}/);
    }
  });

  it("falls back to English for an unknown language", () => {
    expect(matchCopy("xx").title).toBe(matchCopy("en").title);
  });

  it("never promises more than one tailored CV, replies, interviews or income", () => {
    for (const l of MATCH_LOCALES) {
      const all = JSON.stringify(matchCopy(l)).toLowerCase();
      expect(all, l).not.toMatch(/interview|entrevista|guarantee|garantia|garantimos|garantiza|income|rendimento|ingreso|\b(2|3|5|10)\s*(cv|tailored)/);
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
    expect(moreLine(matchCopy("pt"), { n: 1, capped: false }, false, "pt")).toBe("Existe mais 1 vaga compatível contigo. Vê-a no SOJI Pro e candidata-te a esta vaga com um CV adaptado a ela.");
    for (const l of LOCALES) {
      const c = matchCopy(l);
      expect(moreLine(c, { n: 1, capped: false }, false, l), l).toBe(fillMatch(c.more.countOne, { n: 1 }));
      expect(moreLine(c, { n: 1, capped: false }, true, l), l).toBe(fillMatch(c.more.betterOne, { n: 1 }));
      expect(c.more.countOne, l).not.toBe(c.more.count);
      expect(c.more.betterOne, l).not.toBe(c.more.better);
    }
  });
  it("2: the plural; 50+: the capped form, in every language", () => {
    for (const l of LOCALES) {
      const c = matchCopy(l);
      expect(moreLine(c, { n: 2, capped: false }, false, l), l).toBe(fillMatch(c.more.count, { n: 2 }));
      expect(moreLine(c, { n: 2, capped: false }, true, l), l).toBe(fillMatch(c.more.better, { n: 2 }));
      expect(moreLine(c, { n: 50, capped: true }, false, l), l).toBe(fillMatch(c.more.countCapped, { n: 50 }));
      expect(moreLine(c, { n: 50, capped: true }, true, l), l).toBe(fillMatch(c.more.betterCapped, { n: 50 }));
      expect(moreLine(c, { n: 50, capped: true }, false, l), l).toMatch(/50/);
    }
  });
});
