import { describe, expect, it } from "vitest";
import { appleDoc, jobCard, link } from "./apple-extra";

describe("apple-extra", () => {
  it("drops the hidden preheader when there is none and keeps it when given", () => {
    expect(appleDoc({ lang: "en", rows: [] })).not.toContain("display:none");
    expect(appleDoc({ lang: "en", preheader: "Hi <there>", rows: [] })).toContain("Hi &lt;there&gt;");
  });
  it("adds an escaped title and keeps the light-only, 640 px shell", () => {
    const html = appleDoc({ lang: "pt", title: "A & B", rows: [] });
    expect(html).toContain("<title>A &amp; B</title>");
    expect(html).toContain('content="light only"');
    expect(html).toContain("max-width:640px");
  });
  it("escapes hrefs", () => {
    expect(link('https://x/?a=1&b="2"', "x")).toContain('href="https://x/?a=1&amp;b=&quot;2&quot;"');
    expect(jobCard({ href: "https://x/?a=1&b=2", titleHtml: "T" })).not.toContain("a=1&b=2");
  });
});
