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


describe("approved story of 2026-12-01", () => {
  const s = STORIES.find((x) => x.edition === "2026-12-01");
  it("is loaded, valid and in EN/PT/ES", () => {
    expect(s).toBeDefined();
    expect(storyProblems(s!)).toEqual([]);
    for (const l of ["en", "pt", "es"]) expect(storyFor("2026-12-01", l)).not.toBeNull();
  });
  it("speaks to the PT reader as tu", () => {
    const pt = s!.pt!;
    const all = [pt.subject, pt.preheader, pt.title, pt.body, pt.cvLead].join(" ");
    expect(all).toContain("o teu currículo");
    expect(all).toContain("Vê ");
    expect(all).not.toMatch(/\bo seu\b|\bVeja\b/);
  });
  it("renders in every language with its subject, title and next read", () => {
    for (const l of ["en", "pt", "es"] as const) {
      const st = storyFor("2026-12-01", l)!;
      const m = renderDigest({ ...base, locale: l, story: st, edition: new Date("2026-12-01T10:00:00Z") });
      expect(m.subject).toBe(st.subject);
      expect(m.html).toContain(st.title.replace(/&/g, "&amp;"));
      expect(m.html).toContain(`blog/${st.nextRead!.slug}`);
      expect(m.text).toContain(st.body);
    }
  });
});

describe("readers without preferences (T2/T4)", () => {
  it("invites them to set field and country, tagged set-prefs, above the jobs", () => {
    const m = renderDigest({ ...base, locale: "pt", byReach: true, askPrefs: true });
    expect(m.html).toContain("Recebe só vagas da tua área e do teu país");
    expect(m.html).toContain("https://x/m?utm_source=newsletter&amp;utm_medium=email&amp;utm_campaign=weekly-digest&amp;utm_content=set-prefs".replace(/&amp;/g, "&"));
    expect(m.html.indexOf("set-prefs")).toBeLessThan(m.html.indexOf("job-1"));
    expect(m.html).toContain(TEXTS.pt.newKickerReach);
    expect(m.text).toContain("utm_content=set-prefs");
  });
  it("shows neither for readers with an alert", () => {
    const m = renderDigest({ ...base, locale: "en", alertSummary: "Legal · Portugal" });
    expect(m.html).not.toContain("set-prefs");
    expect(m.html).toContain(TEXTS.en.newKicker);
  });
  it("every language has the new texts", () => {
    for (const l of Object.keys(TEXTS)) expect(TEXTS[l].setPrefs && TEXTS[l].newKickerReach).toBeTruthy();
  });
});

describe("story link (T3)", () => {
  it("renders the optional link tagged utm_content=story inside the story card", () => {
    const st = { ...story.en, link: { path: "jobs/inpatient-facility-coder-icd-10-drg-review", label: "See the role" } };
    const m = renderDigest({ ...base, promo: "cv", locale: "pt", story: st });
    expect(m.html).toContain("/pt/jobs/inpatient-facility-coder-icd-10-drg-review?utm_source=newsletter&amp;utm_medium=email&amp;utm_campaign=weekly-digest&amp;utm_content=story".replace(/&amp;/g, "&"));
    expect(m.html.indexOf("utm_content=story")).toBeLessThan(m.html.indexOf("cv-card"));
    expect(m.text).toContain("See the role: https://");
    expect(storyProblems({ ...story, en: st })).toEqual([]);
    expect(storyProblems({ ...story, en: { ...st, link: { path: "https://evil.com", label: "x" } } })).not.toEqual([]);
  });
});
