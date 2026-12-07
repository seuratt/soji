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

const INVOICE = /fatura|invoice|factur|Rechnung|fattur|इनवॉइस/i;

describe("page facts (Pedro 2026-12-07)", () => {
  // Strings the /pro page shows (the confirm page's sample note and the e-mails are separate).
  const page = (l: string) => {
    const c = PRO_COPY[l];
    return JSON.stringify({ ...c, sample: undefined, mail: undefined, confirm: undefined, cta: undefined, applyPopup: undefined, home: undefined, early: undefined });
  };
  for (const l of routing.locales) {
    it(`${l}: never promises invoices (only the receipt answer says it is not one)`, () => {
      const c = PRO_COPY[l];
      const receipt = c.faq.items.at(-1)!.a;
      expect(receipt).toMatch(INVOICE);
      expect(page(l).replace(JSON.stringify(receipt).slice(1, -1), "")).not.toMatch(INVOICE);
    });
    it(`${l}: the location sentence appears once on the page`, () => {
      const note = PRO_COPY[l].sample.note;
      expect(page(l).split(note).length - 1).toBe(1);
    });
    it(`${l}: group 1 bonus in the price block and the "for life" answer`, () => {
      const c = PRO_COPY[l];
      for (const s of [c.pricing.lead, c.faq.items[3].a]) expect(s, l).toMatch(/13/);
    });
  }
  it("pt: receipt, not invoice; cover letter and trial stated plainly", () => {
    const c = PRO_COPY.pt;
    expect(c.faq.items.at(-1)!.a).toContain("É um recibo, não uma fatura.");
    expect(page("pt")).not.toMatch(/Recebo faturas|todas as faturas/);
    expect(c.pillars[1].body).toContain("carta de apresentação");
    expect(c.faq.items[7].a).toMatch(/^1 CV adaptado incluído/);
  });
});
