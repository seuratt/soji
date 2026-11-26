import { describe, expect, it } from "vitest";
import { ARTICLE_MERGES, mergedInto } from "./article-merges";

describe("article merges (P4)", () => {
  it("does nothing while no merge is active (the shipped state)", () => {
    expect(ARTICLE_MERGES.every((m) => !m.active)).toBe(true);
    for (const m of ARTICLE_MERGES) expect(mergedInto(m.from)).toBeNull();
  });
  it("redirects an active merge, and never in a loop", () => {
    const list = [{ from: "a", to: "b", active: true }, { from: "c", to: "d", active: false }];
    expect(mergedInto("a", list)).toBe("b");
    expect(mergedInto("b", list)).toBeNull();
    expect(mergedInto("c", list)).toBeNull();
    for (const m of ARTICLE_MERGES) expect(ARTICLE_MERGES.some((x) => x.from === m.to)).toBe(false);
  });
});
