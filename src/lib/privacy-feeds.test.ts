import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const LOCALES = ["en", "pt", "es", "fr", "de", "it", "hi"];

describe("privacy policy: counting requests to public data files", () => {
  for (const l of LOCALES) {
    it(`${l}: the paragraph sits right after the visit counting and keeps its promises`, () => {
      const legal = JSON.parse(readFileSync(join(process.cwd(), "src/messages", `${l}.json`), "utf8")).legal as { privacyBody: string[]; privacyUpdated: string };
      const body = legal.privacyBody;
      expect(body).toHaveLength(25); // 23 + the SOJI Academy paragraph + the SOJI Pro waiting list
      const p = body[5];
      expect(p.startsWith("**")).toBe(true);
      expect(p).toMatch(/MCP/);
      expect(p).toMatch(/24/);
      expect(p).toMatch(/user agent|User-Agent|उपयोगकर्ता एजेंट/i);
      // the visit-counting paragraph before it and the applications paragraph after it are untouched
      expect(body[4].startsWith("**")).toBe(true);
      expect(body[6]).not.toBe(p);
      expect(legal.privacyUpdated).not.toMatch(/october|outubro|octubre|octobre|oktober|ottobre|अक्टूबर/i);
    });
  }
});
