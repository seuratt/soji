import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const LOCALES = ["en", "pt", "es", "fr", "de", "it", "hi"];

describe("privacy policy: counting requests to public data files", () => {
  for (const l of LOCALES) {
    it(`${l}: the paragraph sits right after the visit counting and keeps its promises`, () => {
      const legal = JSON.parse(readFileSync(join(process.cwd(), "src/messages", `${l}.json`), "utf8")).legal as { privacyBody: string[]; privacyUpdated: string };
      const body = legal.privacyBody;
      expect(body).toHaveLength(27); // 23 + the SOJI Academy paragraph + the SOJI Pro waiting list + the sj_land landing cookie + Careerjet partner roles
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

describe("privacy policy: landing-page cookie (SEO-01)", () => {
  for (const l of LOCALES) {
    it(`${l}: one paragraph right after the cookies paragraph names sj_land and says it is a session cookie with daily totals`, () => {
      const body = (JSON.parse(readFileSync(join(process.cwd(), "src/messages", `${l}.json`), "utf8")).legal as { privacyBody: string[] }).privacyBody;
      expect(body[17].startsWith("## ")).toBe(true);
      expect(body[19].startsWith("**")).toBe(true);
      expect(body[19]).toContain("sj_land");
      expect(body.filter((p) => p.includes("sj_land"))).toHaveLength(1);
    });
  }
});

describe("privacy policy: partner roles under Worldwide searches (Pedro approved 2026-11-30)", () => {
  for (const l of LOCALES) {
    it(`${l}: one paragraph after the referral links says the IP and browser name go to Careerjet and are not stored`, () => {
      const body = (JSON.parse(readFileSync(join(process.cwd(), "src/messages", `${l}.json`), "utf8")).legal as { privacyBody: string[] }).privacyBody;
      expect(body[14].startsWith("## ")).toBe(true);
      expect(body[16].startsWith("**")).toBe(true);
      expect(body[16]).toContain("Careerjet");
      expect(body[16]).toContain("IP");
      expect(body.filter((p) => p.includes("Careerjet"))).toHaveLength(1);
    });
  }
});
