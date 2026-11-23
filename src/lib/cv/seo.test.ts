import { describe, expect, it } from "vitest";
import { cvAlternates, cvSocial } from "./seo";

describe("cvSocial", () => {
  it("gives the page its own Open Graph and Twitter card, with the page's url", () => {
    const s = cvSocial("pt", "cv-review", "Analisar CV Grátis para ATS e Trabalho Remoto", "Descrição", "Verificação grátis de CV");
    expect(s.openGraph.url).toMatch(/\/pt\/cv-review$/);
    expect(s.openGraph.type).toBe("website");
    expect(s.openGraph.locale).toBe("pt_PT");
    expect(s.openGraph.title).toBe("Analisar CV Grátis para ATS e Trabalho Remoto");
    expect(s.openGraph.images[0].url).toContain("/og/page?");
    expect(s.twitter.card).toBe("summary_large_image");
    expect(s.twitter.images[0]).toContain("title=");
  });
  it("uses the default-language url without a prefix", () => {
    expect(cvSocial("en", "cv-review", "T", "D").openGraph.url).toMatch(/\/cv-review$/);
  });
});

describe("cvAlternates", () => {
  it("declares hreflang only for the languages of the product", () => {
    const a = cvAlternates("pt", "cv-review");
    expect(Object.keys(a.alternates.languages ?? {}).sort()).toEqual(["en", "es", "pt", "x-default"]);
  });
});
