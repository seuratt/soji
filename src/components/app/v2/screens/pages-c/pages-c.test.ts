import { describe, expect, it } from "vitest";
import { fitAnswers, startBlock } from "../interview/interview-screens";
import { readFileSync } from "node:fs";
import path from "node:path";
import { reviewErrors, reviewPayload } from "../human-review/human-review-screen";
import { scamSummary } from "../scam-check/scam-check-screen";
import { appToolsCopy } from "@/lib/tools/copy";
import { feedbackErrors } from "../match-feedback/match-feedback-screen";
import { PAGES_C_V2_COPY, fillC } from "@/lib/app/copy-pages-c-v2";

const v = PAGES_C_V2_COPY.pt;

describe("APP-532 C · interview startBlock", () => {
  it("limit first, then missing title", () => {
    expect(startBlock({ canStart: false, fromApp: true, title: "" }, v.interview)).toBe(v.interview.limitReason);
    expect(startBlock({ canStart: true, fromApp: false, title: "  " }, v.interview)).toBe(v.interview.titleNeeded);
    expect(startBlock({ canStart: true, fromApp: true, title: "" }, v.interview)).toBeNull();
    expect(startBlock({ canStart: true, fromApp: false, title: "Rater" }, v.interview)).toBeNull();
  });
});

describe("APP-532 C · reviewErrors (same rules as requestHumanReview)", () => {
  it("CV needs a version", () => {
    expect(reviewErrors({ kind: "CV", cv: "", hasCvs: false, url: "" }, v.review).cv).toBe(v.review.cvNeeded);
    expect(reviewErrors({ kind: "CV", cv: "x", hasCvs: true, url: "" }, v.review)).toEqual({});
  });
  it("link must be https", () => {
    expect(reviewErrors({ kind: "APPLICATION", cv: "", hasCvs: false, url: "http://a.com" }, v.review).url).toBe(v.review.urlInvalid);
    expect(reviewErrors({ kind: "APPLICATION", cv: "", hasCvs: false, url: "https://a.com" }, v.review)).toEqual({});
    expect(reviewErrors({ kind: "APPLICATION", cv: "", hasCvs: false, url: "" }, v.review)).toEqual({});
  });
});

describe("APP-532 C · feedbackErrors (same rules as saveMatchFeedback)", () => {
  const base = { confirm: false, persist: false, minimum: "", currency: "EUR" };
  it("applied needs the confirmation", () => {
    expect(feedbackErrors("applied", base, v.feedback).confirm).toBe(v.feedback.confirmNeeded);
    expect(feedbackErrors("applied", { ...base, confirm: true }, v.feedback)).toEqual({});
  });
  it("rate with persist needs a whole minimum 1..100000 and a 3-letter currency", () => {
    expect(feedbackErrors("rate", { ...base, persist: true, minimum: "0" }, v.feedback).minimum).toBe(v.feedback.minimumInvalid);
    expect(feedbackErrors("rate", { ...base, persist: true, minimum: "12.5" }, v.feedback).minimum).toBe(v.feedback.minimumInvalid);
    expect(feedbackErrors("rate", { ...base, persist: true, minimum: "100001" }, v.feedback).minimum).toBe(v.feedback.minimumInvalid);
    expect(feedbackErrors("rate", { ...base, persist: true, minimum: "25", currency: "EU" }, v.feedback).currency).toBe(v.feedback.currencyInvalid);
    expect(feedbackErrors("rate", { ...base, persist: true, minimum: "25", currency: "usd" }, v.feedback)).toEqual({});
    expect(feedbackErrors("rate", base, v.feedback)).toEqual({});
  });
  it("country and area have no client rules", () => {
    expect(feedbackErrors("country", base, v.feedback)).toEqual({});
    expect(feedbackErrors("area", base, v.feedback)).toEqual({});
  });
});

describe("APP-532 C · copy", () => {
  it("fills placeholders", () => {
    expect(fillC(v.interview.newMeta, { n: 2, total: 3 })).toBe("2 de 3 esta semana");
  });
  it("promises no turnaround time and no e-mail (R8)", () => {
    for (const l of ["en", "pt", "es"] as const) {
      const all = JSON.stringify(PAGES_C_V2_COPY[l]);
      expect(all).not.toMatch(/hora|hour|días? (úteis|laborables)|working days|e-?mail|correo/i);
    }
  });
});

describe("APP-532 C QA", () => {
  it("I1: hidden fields are not validated or sent", () => {
    expect(reviewErrors({ kind: "CV", cv: "x", hasCvs: true, url: "http://old" }, v.review)).toEqual({});
    expect(reviewPayload({ kind: "CV", cv: "x", url: "https://old", note: " n " })).toEqual({ kind: "CV", cvVersionId: "x", jobUrl: null, note: "n" });
    expect(reviewPayload({ kind: "APPLICATION", cv: "", url: " https://a.com ", note: "" })).toEqual({ kind: "APPLICATION", cvVersionId: null, jobUrl: "https://a.com", note: null });
  });
  it("I2: the prose variant that keeps line breaks and the full-description header exist in the CSS", () => {
    const css = readFileSync(path.resolve("src/app/(app)/app-v2.css"), "utf8");
    expect(css).toMatch(/\.v2-prose--pre\s*\{\s*white-space:\s*pre-line/);
    expect(css).toMatch(/\.v2-ph--wrapdesc \.v2-ph-desc\s*\{[^}]*line-clamp:\s*unset/);
  });
  it("M6: saved answers are fitted to the questions", () => {
    expect(fitAnswers(null, 3)).toEqual(["", "", ""]);
    expect(fitAnswers(["a"], 3)).toEqual(["a", "", ""]);
    expect(fitAnswers(["a", 2, "c", "d"], 3)).toEqual(["a", "", "c"]);
  });
  it("M4: short live summary", () => {
    const c = appToolsCopy("pt").scam;
    expect(scamSummary({ level: "none", signals: [] }, c, v.scam)).toBe(`${c.levels.none} · sem avisos`);
    expect(scamSummary({ level: "low", signals: [{ id: "crypto", severity: "medium", match: "x", source: "ftc" }] as never }, c, v.scam)).toBe(`${c.levels.low} · 1 aviso`);
  });
  it("M5: the review intro names no one", () => {
    for (const l of ["en", "pt", "es"] as const) expect(PAGES_C_V2_COPY[l].review.intro).not.toMatch(/Pedro/);
  });
});
