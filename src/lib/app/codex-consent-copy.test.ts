import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APPLY_V2_COPY, applyCopyFor } from "./copy-apply-v2";
import { JOBPREP_COPY, jobPrepCopyFor } from "./copy-jobprep";
import { CV_COPY, cvCopyFor } from "./copy-cv";
import { PROCESSORS_INDEX, privacyText, type LegalTexts } from "@/lib/privacy-codex";

/**
 * Codex provider (Pedro, 2026-12-08, decision 2) · the admin switch "ai_codex_consent": off → every consent text and the
 * privacy notice exactly as in production (no OpenAI); on → the texts naming Anthropic and OpenAI.
 */
const APP_LOCALES = ["en", "pt", "es"] as const;
const SITE_LOCALES = ["en", "pt", "es", "fr", "de", "it", "hi"] as const;
const legal = (l: string) => JSON.parse(readFileSync(join(process.cwd(), "src/messages", `${l}.json`), "utf8")).legal as LegalTexts;

describe("consent copy: switch OFF = production", () => {
  it("the job-prep, apply and CV-AI consents are the production texts (Anthropic only, no OpenAI)", () => {
    expect(APPLY_V2_COPY.en.consent.short).toBe("Your data goes to our AI provider (Anthropic) only to prepare this ·");
    expect(APPLY_V2_COPY.pt.consent.given).toBe("A {date} aceitaste que o texto do teu CV (sem contactos) e o anúncio vão para o nosso fornecedor de IA (Anthropic), só para preparar as tuas candidaturas.");
    expect(JOBPREP_COPY.es.dialog.consent).toBe("El texto de tu CV y la nota (sin tu nombre ni contactos) y el anuncio van a nuestro proveedor de IA (Anthropic) solo para prepararlo.");
    expect(JOBPREP_COPY.en.errors.consent).toBe("Tick the box about the AI provider to prepare.");
    for (const l of APP_LOCALES) {
      expect(applyCopyFor(l, false)).toBe(APPLY_V2_COPY[l]);
      expect(jobPrepCopyFor(l, false)).toBe(JOBPREP_COPY[l]);
      expect(cvCopyFor(l, false)).toBe(CV_COPY[l]);
      expect(JSON.stringify([APPLY_V2_COPY[l], JOBPREP_COPY[l], CV_COPY[l]])).not.toContain("OpenAI");
    }
  });
  it("the privacy notice is the production text: no OpenAI anywhere, the November date", () => {
    for (const l of SITE_LOCALES) {
      const t = legal(l);
      const off = privacyText(t, false);
      expect(off.body).toEqual(t.privacyBody);
      expect(off.updated).toBe(t.privacyUpdated);
      expect(JSON.stringify(off)).not.toContain("OpenAI");
    }
    expect(legal("en").privacyUpdated).toBe("Last updated: November 2026");
  });
});

describe("consent copy: switch ON", () => {
  it("every consent names Anthropic and OpenAI, in every App locale; nothing else changes", () => {
    for (const l of APP_LOCALES) {
      const a = applyCopyFor(l, true);
      const p = jobPrepCopyFor(l, true);
      const c = cvCopyFor(l, true);
      for (const s of [a.consent.short, a.consent.given, p.dialog.consent, c.ai.consent.body]) {
        expect(s).toContain("Anthropic");
        expect(s).toContain("OpenAI");
      }
      expect(p.errors.consent).not.toBe(JOBPREP_COPY[l].errors.consent);
      expect(a.consent.withdraw).toBe(APPLY_V2_COPY[l].consent.withdraw);
      expect(a.cta).toBe(APPLY_V2_COPY[l].cta);
      expect(c.ai.consent.ok).toBe(CV_COPY[l].ai.consent.ok);
      // Same placeholders as the production text.
      expect(a.consent.given).toContain("{date}");
    }
  });
  it("the privacy notice names OpenAI in the processors paragraph only, with the December date, in all 7 locales", () => {
    for (const l of SITE_LOCALES) {
      const t = legal(l);
      expect(t.privacyBody[PROCESSORS_INDEX]).toContain("Stripe");
      const on = privacyText(t, true);
      expect(on.body[PROCESSORS_INDEX]).toBe(t.privacyProcessorsCodex);
      expect(on.body[PROCESSORS_INDEX]).toContain("OpenAI");
      expect(on.body[PROCESSORS_INDEX]).toContain("Anthropic");
      expect(on.body.filter((p, i) => p !== t.privacyBody[i])).toHaveLength(1);
      expect(on.updated).toBe(t.privacyUpdatedCodex);
      expect(on.updated).not.toBe(t.privacyUpdated);
    }
  });
});
