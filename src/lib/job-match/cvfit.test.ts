import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { signupSrc } from "@/lib/app/signup-src";
import { matchLevel } from "@/lib/app/onda-a";
import { MATCH_LOCALES } from "./copy";
import { CVFIT_COPY } from "./cvfit-copy";
import { CVFIT_GAPS_MAX, CVFIT_SRC, cvFitLevel, cvFitRegisterHref, toCvFit } from "./cvfit";
import type { MatchResponse } from "./run";

const keysOf = (o: unknown, prefix = ""): string[] =>
  o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => keysOf(v, `${prefix}${k}.`)) : [prefix.slice(0, -1)];

describe("cvFitLevel", () => {
  it("uses the App's free bands: ≥85 strong, 70–84 good, below weak", () => {
    expect(cvFitLevel(100)).toBe("strong");
    expect(cvFitLevel(85)).toBe("strong");
    expect(cvFitLevel(84)).toBe("good");
    expect(cvFitLevel(70)).toBe("good");
    expect(cvFitLevel(69)).toBe("weak");
    expect(cvFitLevel(0)).toBe("weak");
    expect(cvFitLevel(Number.NaN)).toBe("weak");
  });
  it("matches lib/app/onda-a matchLevel for every score", () => {
    for (let n = 0; n <= 100; n++) expect(cvFitLevel(n)).toBe(matchLevel(n));
  });
  it("a role the visitor cannot apply to is weak whatever the %", () => {
    expect(cvFitLevel(95, true)).toBe("weak");
  });
});

describe("toCvFit", () => {
  const res: MatchResponse = {
    ok: true,
    percent: 88,
    blocked: false,
    reasons: [{ k: "field" }],
    gaps: [{ k: "field_other" }, { k: "role_different" }, { k: "country_unknown" }, { k: "words_missing", words: ["a", "b"] }],
    more: { n: 12, capped: false },
    cv: "secret cv text",
  };
  it("keeps the level and at most 3 gaps, never the %, reasons, count or CV text", () => {
    const out = toCvFit(res);
    expect(out).toEqual({ ok: true, level: "strong", gaps: res.ok ? res.gaps.slice(0, CVFIT_GAPS_MAX) : [] });
    const json = JSON.stringify(out);
    expect(json).not.toContain("88");
    expect(json).not.toContain("percent");
    expect(json).not.toContain("secret");
    expect(json).not.toContain("reasons");
    expect(json).not.toContain("more");
  });
  it("passes errors through", () => {
    expect(toCvFit({ ok: false, error: "scanned" })).toEqual({ ok: false, error: "scanned" });
  });
});

describe("cvFitRegisterHref", () => {
  it("pt and es are prefixed, en has no prefix, other site languages go to the English App", () => {
    expect(cvFitRegisterHref("pt", "mercor-role")).toBe("/pt/app/register?src=cvfit&job=mercor-role");
    expect(cvFitRegisterHref("es", "mercor-role")).toBe("/es/app/register?src=cvfit&job=mercor-role");
    expect(cvFitRegisterHref("en", "mercor-role")).toBe("/app/register?src=cvfit&job=mercor-role");
    expect(cvFitRegisterHref("fr", "mercor-role")).toBe("/app/register?src=cvfit&job=mercor-role");
  });
  it("drops a job reference that is not a slug", () => {
    expect(cvFitRegisterHref("pt", "bad slug&x=1")).toBe("/pt/app/register?src=cvfit");
  });
  it("the sign-up keeps the src value", () => {
    expect(signupSrc(CVFIT_SRC)).toBe("cvfit");
  });
});

describe("cvfit copy", () => {
  it("has every live site language with the same keys", () => {
    expect(Object.keys(CVFIT_COPY).sort()).toEqual([...MATCH_LOCALES].sort());
    const ref = keysOf(CVFIT_COPY.en).sort();
    for (const [l, c] of Object.entries(CVFIT_COPY)) {
      expect(keysOf(c).sort(), l).toEqual(ref);
      for (const v of keysOf(c).map((k) => k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], c))) {
        expect(String(v).trim(), l).not.toBe("");
        // Icons draw the arrows; the free level never shows a number.
        expect(String(v), l).not.toMatch(/[→←]|\d+\s?%/);
      }
    }
  });
});

describe("site copy: no arrow glyphs in UI strings", () => {
  it("alerts.customizeCta carries no arrow in any language (the component draws it)", () => {
    for (const l of MATCH_LOCALES) {
      const json = JSON.parse(readFileSync(join(process.cwd(), "src/messages", `${l}.json`), "utf8")) as { alerts?: { customizeCta?: string } };
      const cta = json.alerts?.customizeCta;
      expect(cta, l).toBeTruthy();
      expect(cta, l).not.toMatch(/[→←]/);
    }
  });
});

describe("cvfit through the match handler (anonymous, no AI)", () => {
  it("a pasted CV gets a level and gaps, without the %", async () => {
    const { handleMatch } = await import("./handle");
    const { createRateLimiter } = await import("@/lib/rate-limit");
    const { CV } = await import("./fixtures");
    const job = { title: "UX/UI Product Designer", description: "Design product flows in Figma with research and prototyping.", location: "Remote", remote: true, categories: [], languages: [], officeCodes: [] };
    const result = (text: string) => ({ text, pages: 1, imageCount: 0, firstPageImages: [], hasTextLayer: true, producer: null, urls: [], flags: [] });
    const fd = new FormData();
    fd.set("section", "ai");
    fd.set("slug", "real-job");
    fd.set("text", CV);
    const { status, body } = await handleMatch(new Headers({ "sec-fetch-site": "same-origin" }), async () => fd, {
      enabled: async () => true,
      techOn: async () => true,
      sender: () => "1.2.3.4",
      geo: () => "",
      loadJob: async () => job,
      pool: async () => null,
      extractor: async () => ({ extractFile: async () => result(CV), extractPasted: (raw: string) => result(raw.trim()) }),
      done: async () => {},
      limits: {
        probes: createRateLimiter({ limit: 30, windowMs: 60_000 }),
        checks: createRateLimiter({ limit: 10, windowMs: 60_000 }),
        files: createRateLimiter({ limit: 4, windowMs: 60_000 }),
      },
    });
    expect(status).toBe(200);
    const out = toCvFit(body);
    expect(out.ok).toBe(true);
    if (out.ok) {
      expect(["strong", "good", "weak"]).toContain(out.level);
      expect(out.gaps.length).toBeLessThanOrEqual(CVFIT_GAPS_MAX);
    }
    expect(JSON.stringify(out)).not.toContain("percent");
  });
});
