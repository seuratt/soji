import { describe, expect, it } from "vitest";
import { parsePersonioAll, parseRecruiteeAll, parseTeamtailor } from "./ats-readers";

describe("world ATS readers (every work mode)", () => {
  it("Personio: every position, company from subcompany, hybrid and on-site kept", () => {
    const xml = `<?xml version="1.0"?><workzag-jobs>
      <position><id>1</id><subcompany>1. FC Köln GmbH &amp; Co. KGaA</subcompany><office>Köln</office><name>Buchhalter (m/w/d)</name>
        <jobDescriptions><jobDescription><name>Aufgaben</name><value><![CDATA[<p>Bücher führen</p>]]></value></jobDescription></jobDescriptions><createdAt>2026-11-20T09:06:48+00:00</createdAt></position>
      <position><id>2</id><office>Berlin (Hybrid)</office><name>Data Analyst</name><jobDescriptions></jobDescriptions></position>
    </workzag-jobs>`;
    const r = parsePersonioAll("effzeh", xml);
    expect(r.jobs.map((j) => [j.id, j.company, j.workplace])).toEqual([["personio:effzeh:1", "1. FC Köln GmbH & Co. KGaA", "onsite"], ["personio:effzeh:2", "Effzeh", "hybrid"]]);
    expect(r.html.get("effzeh:1")).toContain("Bücher führen");
    expect(() => parsePersonioAll("x", "<html>not found</html>")).toThrow();
  });
  it("Recruitee: work mode from the flags, closed offers left out", () => {
    const data = { offers: [
      { id: 7, title: "3D Animator", status: "published", hybrid: true, remote: false, on_site: false, location: "Warszawa, Mazowieckie, Poland", country_code: "PL", company_name: "11 bit studios", careers_url: "https://11bitstudios.recruitee.com/o/animator", description: "<p>Animate</p>" },
      { id: 8, title: "Old", status: "closed", careers_url: "https://x.recruitee.com/o/old" },
      { id: 9, title: "Store Lead", status: "published", on_site: true, city: "Lisbon", country: "Portugal", careers_url: "https://x.recruitee.com/o/lead" },
    ] };
    const r = parseRecruiteeAll("11bitstudios", data);
    expect(r.jobs.map((j) => [j.title, j.workplace, j.countries])).toEqual([["3D Animator", "hybrid", ["PL"]], ["Store Lead", "onsite", ["PT"]]]);
    expect(() => parseRecruiteeAll("x", { error: "not found" })).toThrow();
  });
  it("Teamtailor: RSS items with locations, remote status and the full ad", () => {
    const xml = `<?xml version="1.0"?><rss version="2.0" xmlns:tt="https://teamtailor.com/locations"><channel><title>1KOMMA5° Sverige</title><link>https://x</link>
      <item><title>Koordinator i Malmö</title><description>&lt;p&gt;Välkommen&lt;/p&gt;</description><pubDate>Tue, 24 Nov 2026 09:10:23 +0100</pubDate>
        <link>https://jobb.1komma5.com/jobs/8786141-koordinator</link><remoteStatus>none</remoteStatus><guid>a471</guid>
        <tt:locations><tt:location><tt:name>Malmö</tt:name><tt:city>Malmö</tt:city><tt:country>Sweden</tt:country></tt:location></tt:locations><tt:department>Operations</tt:department></item>
      <item><title>Engineer</title><description>x</description><link>https://jobb.1komma5.com/jobs/99-engineer</link><remoteStatus>hybrid</remoteStatus><guid>b</guid></item>
    </channel></rss>`;
    const r = parseTeamtailor("1komma5", xml);
    expect(r.jobs.map((j) => [j.id, j.company, j.workplace, j.location])).toEqual([
      ["teamtailor:1komma5:8786141", "1KOMMA5° Sverige", "onsite", "Malmö, Sweden"], ["teamtailor:1komma5:99", "1KOMMA5° Sverige", "hybrid", ""]]);
    expect(r.jobs[0].countries).toEqual(["SE"]);
    expect(r.jobs[0].postedAt).toBe("2026-11-24T08:10:23.000Z");
    expect(r.html.get("1komma5:8786141")).toContain("<p>Välkommen</p>");
  });
});
