import { describe, expect, it } from "vitest";
import { startBlock } from "../interview/interview-screens";
import { reviewErrors } from "../human-review/human-review-screen";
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
