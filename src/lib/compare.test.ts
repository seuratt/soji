import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import { COMPARE_SLUGS, articleForCompare, canonicalPair, compareForArticle, pairsFor, parsePair, payAnswer, type CompareSide, type CompareT } from "./compare";
import { vsFacts, vsPlatformsOf } from "./vs-facts";
import { MIN_N } from "./pay-index";
import { PLATFORMS } from "./platforms";
import en from "../messages/en.json";
import pt from "../messages/pt.json";
import es from "../messages/es.json";
import fr from "../messages/fr.json";
import de from "../messages/de.json";
import it_ from "../messages/it.json";
import hi from "../messages/hi.json";

const MESSAGES = { en, pt, es, fr, de, it: it_, hi } as const;
const tFor = (locale: keyof typeof MESSAGES) => createTranslator({ locale, messages: MESSAGES[locale] as never, namespace: "compare" as never }) as unknown as CompareT;
const side = (name: string, median: number | null, n: number): CompareSide => ({ name, listed: median !== null, roles: n, median, n });

describe("comparison pairs (SEO-20)", () => {
  it("has the 10 initial pairs, each in alphabetical (canonical) order", () => {
    expect(COMPARE_SLUGS).toHaveLength(10);
    expect(new Set(COMPARE_SLUGS).size).toBe(10);
    expect(COMPARE_SLUGS).toContain("mercor-vs-micro1");
    expect(COMPARE_SLUGS).toContain("data-annotation-vs-mercor");
    expect(COMPARE_SLUGS).toContain("alignerr-vs-data-annotation");
    for (const s of COMPARE_SLUGS) {
      const [a, b] = s.split("-vs-");
      expect(canonicalPair(b, a)).toBe(s);
    }
  });

  it("normalises a reversed pair to its canonical URL", () => {
    expect(parsePair("micro1-vs-mercor")?.canonical).toBe("mercor-vs-micro1");
    expect(parsePair("mercor-vs-data-annotation")?.canonical).toBe("data-annotation-vs-mercor");
    expect(parsePair("MERCOR-vs-micro1")?.canonical).toBe("mercor-vs-micro1");
    expect(parsePair("data-annotation-vs-mercor")?.platforms.map((p) => p.id)).toEqual(["dataannotation", "mercor"]);
  });

  it("rejects unknown platforms, unknown pairs and malformed slugs (404)", () => {
    for (const bad of ["mercor-vs-toloka", "micro1-vs-handshake", "mercor-vs-mercor", "mercor", "mercor-vs-micro1-vs-outlier", "", "foo-vs-bar"]) expect(parsePair(bad), bad).toBeNull();
  });

  it("lists the comparisons of a platform", () => {
    expect(pairsFor("mercor").map((p) => p.other.id).sort()).toEqual(["alignerr", "dataannotation", "handshake-ai", "micro1", "outlier"]);
    expect(pairsFor("prolific")).toEqual([]);
  });

  it("moves only the micro1-vs-mercor article, without losing its URL", () => {
    expect(compareForArticle("micro1-vs-mercor-which-platform-fits-your-profile")).toBe("mercor-vs-micro1");
    expect(articleForCompare("mercor-vs-micro1")).toBe("micro1-vs-mercor-which-platform-fits-your-profile");
    // The other "-vs-" articles are in the running merge/control tests and stay where they are.
    for (const s of ["alignerr-vs-mercor-which-fits-your-profile", "mercor-vs-outlier-which-fits-your-profile", "handshake-ai-vs-mercor-which-fits-your-profile"]) expect(compareForArticle(s)).toBeNull();
    // Every redirect target is a real comparison page.
    expect(COMPARE_SLUGS).toContain(compareForArticle("micro1-vs-mercor-which-platform-fits-your-profile"));
  });
});

describe("which pays more", () => {
  const t = tFor("en");
  it("names the higher median with both samples and the date", () => {
    expect(payAnswer(side("Mercor", 115, 10), side("Micro1", 90, 6), "29 November 2026", t)).toBe(
      "Mercor pays more today: a median of $115/h (n=10) against $90/h for Micro1 (n=6), from the roles listed on SOJI on 29 November 2026.",
    );
    expect(payAnswer(side("Mercor", 90, 10), side("Micro1", 115, 6), "x", t)).toMatch(/^Micro1 pays more/);
    expect(payAnswer(side("Mercor", 100.2, 10), side("Micro1", 99.8, 6), "x", t)).toMatch(/pay about the same/);
  });
  it("says 'not enough data' instead of comparing a thin sample", () => {
    expect(payAnswer(side("Mercor", 115, 10), side("Outlier", null, 0), "x", t)).toBe("Only Mercor has enough priced roles on SOJI to compare today: a median of $115/h (n=10, x). Outlier: not enough data.");
    expect(payAnswer(side("Mercor", 115, MIN_N - 1), side("Outlier", null, 0), "x", t)).toMatch(/^Neither/);
  });
  it("vsFacts gives no median when the Pay Index has too few priced roles", () => {
    const platforms = vsPlatformsOf("mercor-vs-outlier-x");
    const rows = vsFacts(platforms, [{ company: "Mercor", remote: true, worldwide: true }], { platforms: [] });
    expect(rows.find((r) => r.name === "Mercor")).toMatchObject({ listed: true, roles: 1, median: null, n: 0 });
    expect(rows.find((r) => r.name === "Outlier")).toMatchObject({ listed: false, median: null });
  });
  it("renders in all 7 languages without missing keys", () => {
    for (const locale of Object.keys(MESSAGES) as (keyof typeof MESSAGES)[]) {
      const tl = tFor(locale);
      const texts = [
        payAnswer(side("Mercor", 115, 10), side("Micro1", 90, 6), "d", tl),
        payAnswer(side("Mercor", 115, 10), side("Outlier", null, 0), "d", tl),
        payAnswer(side("A", null, 0), side("B", null, 0), "d", tl),
        tl("title", { a: "A", b: "B" }),
      ];
      for (const s of texts) expect(s, locale).not.toMatch(/compare\.|[{}]/);
    }
    expect(PLATFORMS.length).toBeGreaterThan(0);
  });
});

/* ---------------- compare-platforms tool (SEO-29) ---------------- */

import { TOOL_PLATFORMS, pairSlugFor, parseSelection } from "./compare";

describe("compare-platforms tool selection", () => {
  it("offers platforms with roles or sourced facts only", () => {
    const ids = TOOL_PLATFORMS.map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(["mercor", "micro1", "outlier", "appen"]));
    expect(ids).not.toContain("toloka");
    expect(ids).not.toContain("remotasks");
  });
  it("maps two ids to their comparison page in any order", () => {
    expect(pairSlugFor("micro1", "mercor")).toBe("mercor-vs-micro1");
    expect(pairSlugFor("mercor", "dataannotation")).toBe("data-annotation-vs-mercor");
    expect(pairSlugFor("mercor", "appen")).toBeNull();
    expect(pairSlugFor("mercor", "mercor")).toBeNull();
  });
  it("reads the picked platforms: known ids only, no duplicates, 2–3", () => {
    expect(parseSelection(undefined)).toEqual({ ids: [], status: "pick", pair: null });
    expect(parseSelection("mercor")).toMatchObject({ ids: ["mercor"], status: "tooFew" });
    expect(parseSelection(["mercor", "nope", "MERCOR"])).toMatchObject({ ids: ["mercor"], status: "tooFew" });
    expect(parseSelection(["micro1", "mercor"])).toEqual({ ids: ["micro1", "mercor"], status: "ok", pair: "mercor-vs-micro1" });
    expect(parseSelection("mercor,appen")).toEqual({ ids: ["mercor", "appen"], status: "ok", pair: null });
    expect(parseSelection(["mercor", "micro1", "outlier"])).toEqual({ ids: ["mercor", "micro1", "outlier"], status: "ok", pair: null });
    expect(parseSelection(["mercor", "micro1", "outlier", "appen"])).toMatchObject({ ids: ["mercor", "micro1", "outlier"], status: "tooMany", pair: null });
  });
});

/* ---------------- QA final F-6 / F-7 ---------------- */

import { COMPARE_EDITORIAL_FIXES, fixEditorial } from "./compare";

describe("comparison page copy", () => {
  it("keeps every meta description at 140–160 characters for the 10 pairs in 7 languages", () => {
    for (const locale of Object.keys(MESSAGES) as (keyof typeof MESSAGES)[]) {
      const t = tFor(locale);
      for (const slug of COMPARE_SLUGS) {
        const [a, b] = parsePair(slug)!.platforms.map((p) => p.name);
        const meta = t("metaDescription", { a, b });
        expect(meta.length, `${locale}/${slug}: ${meta}`).toBeGreaterThanOrEqual(140);
        expect(meta.length, `${locale}/${slug}: ${meta}`).toBeLessThanOrEqual(160);
      }
    }
  });
  it("replaces the moved article's 'domain expert interview' with the sourced AI interview, in EN/PT/ES", () => {
    const slug = "micro1-vs-mercor-which-platform-fits-your-profile";
    const en = "**Mercor** uses a shared set of steps across listings: resume, a domain expert interview and work authorization. With Mercor, expect the domain expert interview to focus on your specialist knowledge.";
    expect(fixEditorial(slug, en)).not.toMatch(/domain expert interview/);
    expect(fixEditorial(slug, en)).toContain("an AI interview");
    expect(fixEditorial(slug, "A Mercor usa um conjunto de passos partilhado entre vagas: currículo, entrevista de especialista e autorização de trabalho.")).toContain("entrevista com IA");
    expect(fixEditorial(slug, "Con Mercor, espera que la entrevista de experto se centre en tus conocimientos especializados.")).toContain("entrevista con IA");
    expect(fixEditorial("other-article", en)).toBe(en);
    expect(Object.keys(COMPARE_EDITORIAL_FIXES)).toEqual(["micro1-vs-mercor-which-platform-fits-your-profile"]);
  });
});
