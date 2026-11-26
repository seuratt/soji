import { describe, expect, it } from "vitest";
import { splitBeforeH2 } from "./content";

const md = ["Intro line one.", "", "Intro line two.", "", "## First", "- item", "- item", "", "## Second", "text", ""].join("\n");

describe("splitBeforeH2", () => {
  it("cuts right before the nth '## ' heading, so nothing lands inside a list", () => {
    const [intro, rest] = splitBeforeH2(md, 1);
    expect(intro).toBe("Intro line one.\n\nIntro line two.\n\n");
    expect(rest.startsWith("## First")).toBe(true);
    const [a, b] = splitBeforeH2(md, 2);
    expect(a.endsWith("- item\n\n")).toBe(true);
    expect(b.startsWith("## Second")).toBe(true);
  });

  it("keeps everything in the first part when there is no such heading", () => {
    expect(splitBeforeH2("Only text.\n### small", 1)).toEqual(["Only text.\n### small", ""]);
  });
});
