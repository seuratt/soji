import { describe, expect, it } from "vitest";
import { JOB_CATEGORIES } from "./job-taxonomy";
import { COUNTRY_FACETS, countryName, LANGUAGE_FACETS, languageName } from "./job-facets";
import { CATEGORY_FORMS, HUB_LOCALES, PT_DEMONYMS, hubSearchForm, hubTitle } from "./hub-search-forms";

describe("AI hubs in the searched form (SEO-14)", () => {
  it("writes the examples of the spec", () => {
    expect(hubSearchForm("category", "legal", "en", "Legal & Law")).toBe("AI training jobs for lawyers");
    expect(hubSearchForm("category", "legal", "pt", "Direito")).toBe("Vagas de IA para advogados");
    expect(hubSearchForm("category", "legal", "es", "Derecho")).toBe("Trabajos de IA para abogados");
    expect(hubSearchForm("category", "healthcare-medicine", "en", "")).toBe("AI training jobs for doctors & medical experts");
    expect(hubSearchForm("category", "languages-translation", "en", "")).toBe("AI training jobs for translators");
    expect(hubSearchForm("category", "education", "en", "")).toBe("AI trainer jobs for teachers");
    expect(hubSearchForm("category", "finance-accounting", "en", "")).toBe("AI training jobs for accountants & finance");
    expect(hubSearchForm("language", "arabic", "en", "Arabic")).toBe("AI training jobs in Arabic");
    expect(hubSearchForm("country", "brazil", "en", "Brazil")).toBe("AI training jobs in Brazil");
  });
  it("follows plan §2.2 for PT/ES language and country hubs", () => {
    expect(hubSearchForm("language", "arabic", "pt", "Árabe")).toBe("Treinador de IA em árabe");
    expect(hubSearchForm("language", "arabic", "es", "Árabe")).toBe("Entrenador de IA en árabe");
    expect(hubSearchForm("country", "brazil", "pt", "Brasil")).toBe("Vagas de treino de IA para brasileiros");
    expect(hubSearchForm("country", "portugal", "pt", "Portugal")).toBe("Vagas de treino de IA para portugueses");
    expect(hubSearchForm("country", "mexico", "es", "México")).toBe("Entrenador de IA en México");
    expect(hubSearchForm("country", "united-states", "en", "United States")).toBe("AI training jobs in the United States");
  });
  it("has a form for every field, language and country hub in all 7 languages", () => {
    for (const c of JOB_CATEGORIES) {
      for (const l of HUB_LOCALES) {
        expect(CATEGORY_FORMS[c.slug]?.[l], `${c.slug}/${l}`).toBeTruthy();
        expect(hubSearchForm("category", c.slug, l, "x")).not.toMatch(/[{}]/);
      }
    }
    for (const f of LANGUAGE_FACETS) for (const l of HUB_LOCALES) expect(hubSearchForm("language", f.slug, l, languageName(f.code, l))).not.toMatch(/[{}]|^$/);
    for (const f of COUNTRY_FACETS) {
      expect(PT_DEMONYMS[f.slug], f.slug).toBeTruthy();
      for (const l of HUB_LOCALES) expect(hubSearchForm("country", f.slug, l, countryName(f.iso, l))).not.toMatch(/[{}]|^$/);
    }
    expect(Object.keys(CATEGORY_FORMS).sort()).toEqual(JOB_CATEGORIES.map((c) => c.slug).sort());
  });
  it("returns null for a field without a form, and adds 'remote' to the title", () => {
    expect(hubSearchForm("category", "not-a-field", "en", "x")).toBeNull();
    expect(hubTitle("AI training jobs for lawyers", "en")).toBe("AI training jobs for lawyers (remote)");
    expect(hubTitle("Vagas de IA para advogados", "pt")).toBe("Vagas de IA para advogados (remoto)");
  });
});
