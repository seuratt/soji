import { describe, expect, it } from "vitest";
import { pickForYou } from "./for-you-pick";

const row = (slug: string, score: number | null, matched: boolean, status: "ok" | "check" | "no" | null) => ({ slug, score, matched, elig: status ? { status } : null });

describe("For you (the week's picks)", () => {
  it("keeps the 10 best fits, never a role the ad rules the person out of, never an unmatched one", () => {
    const rows = [
      row("a", 90, true, "ok"), row("b", 99, true, "no"), row("c", 70, true, "check"), row("d", 95, false, "ok"),
      ...Array.from({ length: 12 }, (_, i) => row(`x${i}`, 60 + i, true, "ok")),
    ];
    const picks = pickForYou(rows).map((r) => r.slug);
    expect(picks).toHaveLength(10);
    expect(picks[0]).toBe("a");
    expect(picks).not.toContain("b");
    expect(picks).not.toContain("d");
  });
});
