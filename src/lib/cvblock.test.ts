import { describe, expect, it } from "vitest";
import { cvBlock, renderDigest } from "./newsletter-templates";

describe("CV check line in newsletters", () => {
  it("builds a quiet line with a tracked link in every language", () => {
    for (const l of ["en", "pt", "es", "fr", "de", "it", "hi"]) {
      const b = cvBlock(l, "welcome");
      expect(b.html).toContain("src=email-newsletter");
      expect(b.html).toContain("utm_campaign=welcome");
      expect(b.text).toContain("/cv-review");
    }
    expect(cvBlock("pt", "x").text).toMatch(/O teu CV está pronto para candidaturas\?/);
  });
  it("sits before the jobs in the weekly digest", () => {
    const mail = renderDigest({ locale: "pt", jobs: [{ slug: "a", title: "A", company: "B", pay: "", where: "" }], unsubscribeUrl: "https://x/u", manageUrl: "https://x/m" } as never);
    expect(mail.html.indexOf("cv-review")).toBeLessThan(mail.html.indexOf("jobs/a"));
    expect(mail.text.indexOf("cv-review")).toBeLessThan(mail.text.indexOf("jobs/a"));
  });
});
