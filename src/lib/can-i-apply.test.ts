import { describe, expect, it } from "vitest";
import { APPLY_COUNTRIES, applyCountryByIso, canApplyData, getApplyCountry } from "./can-i-apply";
import { applyFacts, canApplyCopy, fromCountry } from "./can-i-apply-copy";
import type { PayJob } from "./pay-index";

const job = (company: string, location: string, min: number | null, i: number): PayJob => ({
  company, location, remote: true, salaryMin: min, salaryMax: min ? min + 10 : null, salaryCurrency: "USD", referralUrl: `https://x/${i}`, categories: ["law"], updatedAt: new Date(`2026-11-2${i % 9}T00:00:00Z`),
});
const JOBS = [
  job("Mercor", "Worldwide", 40, 1),
  job("Mercor", "India", 30, 2),
  job("Micro1", "India, Philippines", 50, 3),
  job("Mercor", "United States", 90, 4),
  job("Outlier", "Worldwide", 20, 5),
  job("Alignerr", "India", 35, 6),
  { ...job("Mercor", "London, United Kingdom", 60, 7), remote: false },
];

describe("Can I apply from {country}? (SEO-28)", () => {
  it("covers the job-country and pay-country markets once each", () => {
    expect(new Set(APPLY_COUNTRIES.map((c) => c.iso)).size).toBe(APPLY_COUNTRIES.length);
    for (const iso of ["IN", "PH", "GB", "US", "BR", "PT", "MX", "NG", "KE", "EG", "ZA", "MY", "CA"]) expect(applyCountryByIso(iso)).not.toBeNull();
    expect(getApplyCountry("malaysia")?.iso).toBe("MY");
    expect(getApplyCountry("atlantis")).toBeNull();
  });

  it("counts the roles and platforms open to a country with the pay pages' rule (worldwide included, on-site excluded)", () => {
    const d = canApplyData(JOBS, "IN");
    expect(d.open).toBe(5);
    expect(d.worldwide).toBe(2);
    expect(d.platforms).toEqual([{ name: "Mercor", n: 2 }, { name: "Alignerr", n: 1 }, { name: "Micro1", n: 1 }, { name: "Outlier", n: 1 }]);
    expect(d.pay?.n).toBe(5);
    expect(d.payPage).toBe("/pay/india");
    expect(d.indexable).toBe(true);
    // Two worldwide roles only: listed, but below the hub rule (3) and without a published median.
    const de = canApplyData(JOBS, "DE");
    expect(de.open).toBe(2);
    expect(de.indexable).toBe(false);
    expect(de.pay).toBeNull();
    expect(de.payPage).toBeNull();
  });

  it("titles follow the ticket in EN/PT/ES with each language's 'from'", () => {
    expect(canApplyCopy("en").title(fromCountry("PH", "en"))).toBe("Can I apply from the Philippines? AI training jobs open to you");
    expect(canApplyCopy("pt").title(fromCountry("BR", "pt"))).toBe("Posso candidatar-me a partir do Brasil? Vagas de IA abertas a ti");
    expect(canApplyCopy("pt").title(fromCountry("PT", "pt"))).toBe("Posso candidatar-me a partir de Portugal? Vagas de IA abertas a ti");
    expect(canApplyCopy("es").title(fromCountry("MX", "es"))).toBe("¿Puedo postularme desde México? Empleos de IA abiertos para ti");
    expect(canApplyCopy("de").title(fromCountry("US", "de"))).toBe("Kann ich mich aus den USA bewerben? KI-Trainingsjobs für Sie");
    expect(canApplyCopy("it").title(fromCountry("IN", "it"))).toBe("Posso candidarmi dall'India? Lavori di addestramento IA aperti a te");
    expect(canApplyCopy("fr").title(fromCountry("GB", "fr"))).toBe("Puis-je postuler depuis le Royaume-Uni ? Emplois d'IA ouverts pour vous");
  });

  it("answers in 40–60 words with the live numbers; the pay question only with a published median", () => {
    const d = canApplyData(JOBS, "IN");
    for (const l of ["en", "pt", "es", "fr", "de", "it"]) {
      const f = applyFacts(d, "IN", l);
      const a = canApplyCopy(l).answer(f);
      const w = a.split(/\s+/).length;
      expect(w, `${l}: ${a}`).toBeGreaterThanOrEqual(40);
      expect(w, `${l}: ${a}`).toBeLessThanOrEqual(60);
      expect(a).toContain("5");
      expect(canApplyCopy(l).faq(f)).toHaveLength(3);
    }
    const en = applyFacts(d, "IN", "en");
    expect(en.top).toBe("Mercor (2), Alignerr (1), and Micro1 (1)");
    expect(canApplyCopy("en").faq(en)[0].a).toContain("5 open roles accept applicants from India; 2 of them are open to any country.");
    expect(canApplyCopy("en").faq(applyFacts(canApplyData(JOBS, "DE"), "DE", "en"))).toHaveLength(2);
    expect(canApplyCopy("hi").title(fromCountry("IN", "hi"))).toContain("भारत से");
  });
});
