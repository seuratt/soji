import { describe, expect, it } from "vitest";
import { AUTHOR, AUTHOR_PATH, authorPerson } from "./authors";
import { articleUnderTest } from "./platform-article-facts";

describe("author (SEO-17)", () => {
  it("describes Pedro as a schema.org Person with his page as url", () => {
    const p = authorPerson("pt", "Fundador, SOJI");
    expect(p).toMatchObject({ "@type": "Person", name: "Pedro Serra", url: "https://hiring.sojistudio.com/pt/about/pedro-serra", jobTitle: "Fundador, SOJI" });
    expect(p.worksFor).toEqual({ "@type": "Organization", name: "SOJI", url: "https://hiring.sojistudio.com" });
    expect(authorPerson("en", "Founder, SOJI").url).toBe("https://hiring.sojistudio.com/about/pedro-serra");
    expect(AUTHOR_PATH).toBe("about/pedro-serra");
  });
  it("claims no photo until one is added", () => {
    expect(AUTHOR.photo).toBeNull();
    expect("image" in authorPerson("en", "x")).toBe(false);
    expect(AUTHOR.initials).toBe("PS");
  });
  it("leaves the articles of the running merge/control tests with their old byline", () => {
    expect(articleUnderTest("is-alignerr-legit")).toBe(true);
    expect(articleUnderTest("is-micro1-legit-what-to-check-before-you-apply")).toBe(false);
  });
});
