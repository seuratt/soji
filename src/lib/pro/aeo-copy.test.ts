import { describe, expect, it } from "vitest";
import { routing } from "@/i18n/routing";
import { methodCopy } from "./method-copy";

/** AEO/GEO copy (decisions 2026-12-11): every language has the entity definition, the byline, the source line and the method page. */
describe("/pro AEO copy in every language", () => {
  for (const locale of routing.locales) {
    it(`${locale}: definition, meta, byline, source line and method page`, async () => {
      const v3 = (await import(`./i18n/v3/${locale}.json`)).default as Record<string, unknown>;
      const m = methodCopy(locale);
      expect(String(v3["hero.sub"])).toContain("SOJI Pro");
      expect(String(v3["meta.title"]).length).toBeLessThanOrEqual(72);
      expect(String(v3["meta.desc"]).length).toBeLessThanOrEqual(200);
      expect(String(v3["fq.by"])).toContain("{about}");
      expect(String(v3["pr.src"])).toMatch(/\{date\}[\s\S]*\{jobs\}/);
      expect(JSON.stringify(v3.fq)).toContain("{method}");
      expect(JSON.stringify(v3.fq)).not.toContain("#how");
      expect(m.sources).toContain("{date}");
      expect(m.sources).toContain("{total}");
      expect(m.lead).toContain("SOJI Pro");
    });
  }
});
