import { describe, expect, it } from "vitest";
import { htmlToText } from "./text";

describe("htmlToText", () => {
  it("keeps the whole posting, not just the introduction", () => {
    const html = `<p>${"Company intro. ".repeat(80)}</p><h3>Requirements</h3><p>Five years of product design.</p>`;
    expect(htmlToText(html)).toContain("Five years of product design.");
  });
  it("decodes double-escaped HTML as Greenhouse sends it", () => {
    expect(htmlToText("&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;")).toBe("Hello & welcome");
  });
});
