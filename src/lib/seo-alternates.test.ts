import { describe, expect, it } from "vitest";
import { indexAlternates } from "./seo";

describe("alternates for pages that may be noindex (QA final F-16)", () => {
  it("gives an indexed page canonical + hreflang for every language and x-default", () => {
    const a = indexAlternates("pt", "pay/brazil", true);
    expect(a.canonical).toBe("/pt/pay/brazil");
    expect(Object.keys((a as { languages: Record<string, string> }).languages)).toEqual(expect.arrayContaining(["en", "pt", "es", "x-default"]));
  });
  it("gives a noindex page its self-canonical and no hreflang", () => {
    expect(indexAlternates("en", "tools/can-i-apply/united-kingdom", false)).toEqual({ canonical: "/tools/can-i-apply/united-kingdom" });
    expect(indexAlternates("hi", "jobs/category/legal", false)).toEqual({ canonical: "/hi/jobs/category/legal" });
  });
});
