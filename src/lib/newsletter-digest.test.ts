import { describe, expect, it } from "vitest";
import { renderDigest, TEXTS } from "./newsletter-templates";
import { STORIES, storyFor, storyProblems, type Story, type StoryLocale } from "./newsletter-stories";

const jobs = [
  { slug: "a-job", title: "Legal <Expert>", company: "Acme & Co", pay: "$60-80 / h", where: "Worldwide" },
  { slug: "b-job", title: "Reviewer", company: "Beta", pay: null, where: "" },
];
const base = { jobs, unsubscribeUrl: "https://x/u", manageUrl: "https://x/m", edition: new Date("2026-11-03T10:00:00Z") };
const body = Array.from({ length: 70 }, (_, i) => `word${i}`).join(" ");
const loc: StoryLocale = { subject: "A short subject", preheader: "A short preheader", kicker: "The story this week", title: "A title", body, cvLead: "Which line would a recruiter skip?", nextRead: { slug: "some-post", label: "Read this" } };
const story: Story = { edition: "2026-11-03", format: "x", type: "illustrative", en: { ...loc, note: "Illustrative example." } };

describe("weekly digest layout", () => {
  it("orders story, CV card, jobs, all-jobs, next read, footer", () => {
    const m = renderDigest({ ...base, promo: "cv", locale: "en", story: story.en });
    const at = (s: string) => m.html.indexOf(s);
    expect([at("A title"), at("utm_content=cv-card"), at("utm_content=job-1"), at("utm_content=all-jobs"), at("utm_content=next-read"), at("Listed rates")].every((n) => n > 0)).toBe(true);
    const order = [at("A title"), at("utm_content=cv-card"), at("utm_content=job-1"), at("utm_content=all-jobs"), at("utm_content=next-read"), at("Listed rates")];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const t = m.text;
    const tt = ["A title", "utm_content=cv-card", "utm_content=job-1", "utm_content=all-jobs", "utm_content=next-read", "Listed rates"].map((s) => t.indexOf(s));
    expect(tt.every((n) => n >= 0)).toBe(true);
    expect([...tt].sort((a, b) => a - b)).toEqual(tt);
    expect(t).toContain("Illustrative example.");
    expect(m.subject).toBe("A short subject");
  });
  it("without a story: valid, CV card first, default subject", () => {
    const m = renderDigest({ ...base, promo: "cv", locale: "pt" });
    expect(m.html).toContain("utm_content=cv-card");
    expect(m.html).not.toContain("<h1");
    expect(m.html).not.toContain("next-read");
    expect(m.subject).toBe(TEXTS.pt.subject(2));
    expect(m.html.indexOf("cv-card")).toBeLessThan(m.html.indexOf("job-1"));
  });
  it("gives every language the CV card and a localized pill", () => {
    for (const l of Object.keys(TEXTS)) {
      const m = renderDigest({ ...base, promo: "cv", locale: l });
      expect(m.html).toContain(`lang="${l}"`);
      expect(m.html).toContain(TEXTS[l].cvCta);
      expect(m.html).toContain(TEXTS[l].weekly);
    }
  });
  it("escapes data and story text", () => {
    const m = renderDigest({ ...base, locale: "en", story: { ...story.en, title: "<script>x</script>" } });
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("Legal &lt;Expert&gt;");
    expect(m.html).toContain("Acme &amp; Co");
  });
  it("tags every link with the weekly-digest campaign", () => {
    const m = renderDigest({ ...base, promo: "cv", locale: "en", story: story.en });
    for (const u of m.html.match(/https:\/\/hiring\.sojistudio\.com[^"]+/g) ?? []) if (!u.includes("/privacy")) expect(u).toContain("utm_campaign=weekly-digest");
  });
});

describe("stories", () => {
  it("finds a story only for its edition and a language it has", () => {
    expect(storyFor("2026-11-03", "en", [story])).toBe(story.en);
    expect(storyFor("2026-11-03", "pt", [story])).toBeNull();
    expect(storyFor("2026-11-03", "fr", [story])).toBeNull();
    expect(storyFor("2026-11-10", "en", [story])).toBeNull();
  });
  it("accepts a good story and rejects bad ones", () => {
    expect(storyProblems(story)).toEqual([]);
    expect(storyProblems({ ...story, en: { ...story.en, subject: "x".repeat(46) } })).not.toEqual([]);
    expect(storyProblems({ ...story, en: { ...story.en, preheader: "x".repeat(111) } })).not.toEqual([]);
    expect(storyProblems({ ...story, en: { ...story.en, body: "too short" } })).not.toEqual([]);
    expect(storyProblems({ ...story, en: { ...story.en, note: "" } })).not.toEqual([]);
    expect(storyProblems({ ...story, en: { ...story.en, nextRead: { slug: "Bad Slug", label: "x" } } })).not.toEqual([]);
  });
  it("every approved story in STORIES is valid", () => {
    for (const s of STORIES) expect(storyProblems(s)).toEqual([]);
  });
});

describe("weekly digest product card", () => {
  const b = { jobs, unsubscribeUrl: "https://x/u" };
  it("shows SOJI Pro instead of CV Review when asked, linking to /pro", () => {
    const m = renderDigest({ ...b, locale: "pt", promo: "pro" });
    expect(m.html).toContain("Ver o SOJI Pro");
    expect(m.html).toContain("/pt/pro?src=newsletter");
    expect(m.html).not.toContain("Verificar o meu CV");
  });
  it("alternates by ISO week of the edition", () => {
    const odd = renderDigest({ ...b, locale: "en", edition: new Date("2026-11-10T00:00:00Z") }); // ISO week 46
    const even = renderDigest({ ...b, locale: "en", edition: new Date("2026-11-17T00:00:00Z") }); // ISO week 47
    expect([odd.html.includes("See SOJI Pro"), even.html.includes("See SOJI Pro")].sort()).toEqual([false, true]);
  });
});

