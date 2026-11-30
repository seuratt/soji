import { describe, expect, it } from "vitest";
import { ARTICLE_MERGES, mergedInto } from "./article-merges";

describe("article merges (P4)", () => {
  it("the two test merges (Alignerr, Handshake AI) are active with a start date", () => {
    expect(ARTICLE_MERGES.filter((m) => m.active).map((m) => m.from)).toEqual(["is-alignerr-legit-pay-and-alternatives", "is-handshake-ai-legit-pay-and-alternatives"]);
    for (const m of ARTICLE_MERGES) {
      expect(m.since).toBe("2026-11-26");
      expect(mergedInto(m.from)).toBe(m.to);
    }
  });
  it("redirects an active merge, and never in a loop", () => {
    const list = [{ from: "a", to: "b", active: true }, { from: "c", to: "d", active: false }];
    expect(mergedInto("a", list)).toBe("b");
    expect(mergedInto("b", list)).toBeNull();
    expect(mergedInto("c", list)).toBeNull();
    for (const m of ARTICLE_MERGES) expect(ARTICLE_MERGES.some((x) => x.from === m.to)).toBe(false);
  });
});
