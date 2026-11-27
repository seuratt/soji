import { describe, expect, it } from "vitest";
import { htmlToStructuredText, toBlocks, wordCount } from "./text";
import { lisbonWeekKey } from "./week";
import { applyState } from "./apply";
import { isRealRole, techSlug } from "./crawl";
import { descriptionHtml } from "./queries";
import { groupOf } from "@/lib/sitemap-groups";

describe("Tech & Startups text", () => {
  it("keeps paragraphs and lists, decodes Greenhouse's escaped HTML and never cuts the text", () => {
    const html = "&lt;p&gt;About us&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Remote&lt;/li&gt;&lt;li&gt;Async &amp;amp; calm&lt;/li&gt;&lt;/ul&gt;&lt;p&gt;Apply now&lt;/p&gt;";
    const text = htmlToStructuredText(html);
    expect(text).toBe("About us\n\n• Remote\n• Async & calm\n\nApply now");
    expect(toBlocks(text)).toEqual([{ kind: "p", lines: ["About us"] }, { kind: "list", lines: ["Remote", "Async & calm"] }, { kind: "p", lines: ["Apply now"] }]);
    const long = `<p>${"word ".repeat(3000)}</p>`;
    expect(wordCount(htmlToStructuredText(long))).toBe(3000);
  });
  it("drops scripts and escapes the JobPosting HTML", () => {
    expect(htmlToStructuredText("<p>Hi</p><script>alert(1)</script>")).toBe("Hi");
    expect(descriptionHtml("Use <b> & \"quotes\"\n\n• one")).toBe("<p>Use &lt;b&gt; &amp; &quot;quotes&quot;</p><ul><li>one</li></ul>");
  });
});

describe("Lisbon ISO week", () => {
  it("starts on Monday 00:00 Lisbon time, also across years", () => {
    expect(lisbonWeekKey(new Date("2026-11-25T12:00:00Z"))).toBe("2026-W48");
    expect(lisbonWeekKey(new Date("2026-11-29T23:30:00Z"))).toBe("2026-W48"); // Sunday 23:30 Lisbon (winter = UTC)
    expect(lisbonWeekKey(new Date("2026-11-30T00:00:00Z"))).toBe("2026-W49");
    expect(lisbonWeekKey(new Date("2026-06-28T23:30:00Z"))).toBe("2026-W27"); // Monday 00:30 Lisbon in summer (UTC+1)
    expect(lisbonWeekKey(new Date("2027-01-01T12:00:00Z"))).toBe("2026-W53");
  });
});

describe("soft weekly limit (spec §15)", () => {
  it("never limits Pro, limits anonymous at 3 and free accounts at 5, only while the counter is on", () => {
    expect(applyState("pro", 99, false, true, false)).toMatchObject({ limit: null, showLimit: false });
    expect(applyState("anon", 2, false, true, false).showLimit).toBe(false);
    expect(applyState("anon", 3, false, true, false).showLimit).toBe(true);
    expect(applyState("free", 4, false, true, false).showLimit).toBe(false);
    expect(applyState("free", 5, false, true, false).showLimit).toBe(true);
    expect(applyState("free", 5, false, false, false).showLimit).toBe(false); // counter off
    expect(applyState("free", 5, true, true, false).showLimit).toBe(false); // same role again
    expect(applyState("free", 9, false, true, true).showLimit).toBe(false); // chose to continue: the link still opens
  });
});

describe("slugs and sitemap groups", () => {
  it("builds stable, distinct slugs and files role pages under their own sitemap group", () => {
    expect(techSlug("Senior Engineer (Remote)", "GitLab", "greenhouse:gitlab:1")).toMatch(/^senior-engineer-remote-gitlab-[a-f0-9]{6}$/);
    expect(techSlug("Engineer", "GitLab", "greenhouse:gitlab:1")).not.toBe(techSlug("Engineer", "GitLab", "greenhouse:gitlab:2"));
    expect(groupOf("https://hiring.sojistudio.com/jobs/tech-startups/engineer-gitlab-abc123")).toBe("tech-en");
    expect(groupOf("https://hiring.sojistudio.com/pt/jobs/tech-startups")).toBe("lists-pt");
    expect(groupOf("https://hiring.sojistudio.com/jobs/some-referral-job")).toBe("jobs-en");
  });
});

describe("real roles only", () => {
  it("drops talent pools and open applications", () => {
    for (const t of ["Your Chance to Join Our Talent Community!", "Oyster Talent Community Sign Up", "Account Executive – Future Opportunities", "General Application", "Don't see a role that fits?", "Initiativbewerbung (m/w/d)", "Candidature spontanée"]) expect(isRealRole(t), t).toBe(false);
    for (const t of ["Senior Backend Engineer", "Talent Acquisition Partner", "Community Manager"]) expect(isRealRole(t), t).toBe(true);
  });
});

describe("filters (area and region)", () => {
  it("classifies titles and countries", async () => {
    const { areaOf, regionsOf } = await import("./classify");
    expect(areaOf("Senior Data Engineer")).toBe("data");
    expect(areaOf("Product Security Engineer")).toBe("engineering");
    expect(areaOf("Senior Product Designer")).toBe("product");
    expect(areaOf("Account Executive, Enterprise")).toBe("sales");
    expect(areaOf("Payroll Specialist (France)")).toBe("operations");
    expect(areaOf("Technical Support Engineer")).toBe("support");
    expect(areaOf("Chief of Staff")).toBe("other");
    expect(regionsOf(["worldwide"])).toBe(",WW,");
    expect(regionsOf(["PT", "DE", "US"])).toBe(",EU,NA,");
    expect(regionsOf(["BR"])).toBe(",LATAM,");
    expect(regionsOf([])).toBe("");
  });
});

describe("Personio and Recruitee readers", () => {
  it("keeps remote Personio roles with the full description and a link to the company's Personio page", async () => {
    const { parsePersonio } = await import("./sources/extra");
    const xml = `<?xml version="1.0"?><workzag-jobs>
      <position><id>11</id><office>Remote (Europe)</office><department>Engineering</department><name>Backend Engineer (m/f/d)</name><createdAt>2026-11-20T10:00:00+00:00</createdAt>
        <jobDescriptions><jobDescription><name>Your role</name><value><![CDATA[<p>Build APIs.</p><ul><li>Go</li></ul>]]></value></jobDescription></jobDescriptions></position>
      <position><id>12</id><office>Berlin</office><name>Office Manager</name><jobDescriptions></jobDescriptions></position>
    </workzag-jobs>`;
    const r = parsePersonio("acme", xml);
    expect(r.jobs).toHaveLength(1);
    expect(r.jobs[0]).toMatchObject({ id: "personio:acme:11", title: "Backend Engineer (m/f/d)", url: "https://acme.jobs.personio.de/job/11", workplace: "remote" });
    expect(r.html.get("acme:11")).toContain("Build APIs.");
  });
  it("keeps remote Recruitee offers and uses the country code when the text has none", async () => {
    const { parseRecruitee } = await import("./sources/extra");
    const r = parseRecruitee("acme", { offers: [
      { id: 1, title: "Product Designer", remote: true, location: "Lisbon", country_code: "PT", careers_url: "https://acme.recruitee.com/o/designer", description: "<p>Design.</p>", published_at: "2026-11-20 10:00:00 UTC", status: "published" },
      { id: 2, title: "Barista", remote: false, location: "Amsterdam", careers_url: "https://acme.recruitee.com/o/barista", description: "<p>Coffee.</p>" },
    ] });
    expect(r.jobs.map((j) => j.title)).toEqual(["Product Designer"]);
    expect(r.jobs[0].countries).toEqual(["PT"]);
  });
});

describe("highlight of roles open beyond the US (traffic plan P1)", async () => {
  const { highlightRank } = await import("./queries");
  it("ranks anywhere, then Latin America, then Europe; others are not highlighted", () => {
    expect(highlightRank(",WW,")).toBe(0);
    expect(highlightRank(",NA,LATAM,")).toBe(1);
    expect(highlightRank(",EU,NA,")).toBe(2);
    expect(highlightRank(",NA,")).toBeNull();
    expect(highlightRank("")).toBeNull();
  });
});
