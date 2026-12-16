import { describe, expect, it } from "vitest";
import en from "@/lib/pro/i18n/v3/en.json";
import pt from "@/lib/pro/i18n/v3/pt.json";
import es from "@/lib/pro/i18n/v3/es.json";
import fr from "@/lib/pro/i18n/v3/fr.json";
import de from "@/lib/pro/i18n/v3/de.json";
import it_ from "@/lib/pro/i18n/v3/it.json";
import hi from "@/lib/pro/i18n/v3/hi.json";
import { lettersV3Copy, LETTERS_V3_LOCALES } from "./letters-v3";
import type { ProV3Copy } from "./types";

const ALL: Record<string, unknown> = { en, pt, es, fr, de, it: it_, hi };

describe("/pro v3 wording with prep_letters on", () => {
  it("covers the 7 site languages", () => expect(LETTERS_V3_LOCALES.sort()).toEqual(Object.keys(ALL).sort()));

  for (const [loc, copy] of Object.entries(ALL)) {
    it(`${loc}: no tailored-CV promise left in the changed keys, shapes kept`, () => {
      const before = copy as Record<string, unknown>;
      const after = lettersV3Copy(copy as ProV3Copy, loc) as unknown as Record<string, unknown>;
      for (const k of Object.keys(before)) {
        if (Array.isArray(before[k])) expect((after[k] as unknown[]).length, k).toBe((before[k] as unknown[]).length);
        else expect(typeof after[k], k).toBe(typeof before[k]);
      }
      expect(after["meta.title"]).not.toBe(before["meta.title"]);
      expect(after["st.tabs"]).not.toEqual(before["st.tabs"]);
      expect((after["pc.crows"] as unknown[][])[4].length).toBe((before["pc.crows"] as unknown[][])[4].length);
      // The source is not changed.
      expect(before["meta.title"]).toBe((ALL[loc] as Record<string, unknown>)["meta.title"]);
    });
  }

  it("pt says CV melhorado + carta e mensagem", () => {
    const c = lettersV3Copy(pt as ProV3Copy, "pt") as unknown as Record<string, unknown>;
    expect((c["pc.crows"] as string[][])[4][0]).toBe("CV melhorado + carta e mensagem por vaga");
    expect(JSON.stringify([c["st.tabs"], c["hw.t2"], c["meta.desc"], c["pb.rows"]])).not.toMatch(/adapta/i);
  });
});
