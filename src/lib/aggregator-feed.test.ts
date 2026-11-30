import { describe, expect, it } from "vitest";
import { aggregatorSource, aggregatorXml, eligibilityText } from "./aggregator-feed";
import type { FeedItem } from "./feed";

const item: FeedItem = {
  id: "nurse-ai",
  url: "https://hiring.sojistudio.com/jobs/nurse-ai",
  markdownUrl: "",
  title: "Registered Nurse <AI> & evaluation ]]>",
  summary: "Review medical answers.",
  platform: "Micro1",
  platformUrl: "",
  remote: true,
  location: "Worldwide",
  worldwide: true,
  eligibleCountries: [],
  contractType: "contract",
  pay: { min: 40, max: 60, currency: "USD", period: "hour" },
  fields: ["Healthcare & Medicine"],
  languagesRequired: [],
  postedAt: "2026-11-25T10:00:00.000Z",
  lastVerifiedAt: null,
  validThrough: null,
};

describe("aggregator feed", () => {
  it("only accepts known aggregators as utm_source", () => {
    expect(aggregatorSource("Jooble")).toBe("jooble");
    expect(aggregatorSource("evil")).toBe("aggregator");
    expect(aggregatorSource(null)).toBe("aggregator");
  });
  it("links to the SOJI page with aggregator tags, never to the platform", () => {
    const x = aggregatorXml([item], "jooble");
    expect(x).toContain("<url><![CDATA[https://hiring.sojistudio.com/jobs/nurse-ai?utm_source=jooble&utm_medium=aggregator&utm_campaign=job-feed]]></url>");
    expect(x).not.toMatch(/micro1\.ai|mercor\.com/);
    expect(x).toContain("<company><![CDATA[Micro1]]></company>");
    expect(x).toContain("<salary><![CDATA[$40-$60 per hour]]></salary>");
    expect(x).toContain("<jobtype><![CDATA[contract]]></jobtype>");
  });
  it("keeps the XML valid with any title", () => {
    const x = aggregatorXml([item], "jooble");
    expect(x).toContain("]]]]><![CDATA[>");
    expect(x.match(/<job>/g)?.length).toBe(1);
  });
  it("says who can apply", () => {
    expect(eligibilityText(item)).toBe("Remote, open to applicants in any country.");
    expect(eligibilityText({ ...item, worldwide: false, eligibleCountries: ["Brazil", "Mexico"] })).toBe("Remote, open to applicants in: Brazil, Mexico.");
    expect(eligibilityText({ ...item, remote: false, location: "Austin, TX" })).toBe("On-site: Austin, TX.");
  });
});
