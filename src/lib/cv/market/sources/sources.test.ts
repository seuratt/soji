import { describe, expect, it } from "vitest";
import { parseAshby } from "./ashby";
import { parseGreenhouse } from "./greenhouse";
import { parseLever } from "./lever";

describe("ATS normalisers", () => {
  it("greenhouse: keeps remote roles, decodes escaped html, skips bad items", () => {
    const jobs = parseGreenhouse("gitlab", {
      jobs: [
        { id: 1, title: "Designer", company_name: "GitLab", absolute_url: "https://job-boards.greenhouse.io/gitlab/jobs/1", location: { name: "Remote, United States" }, content: "&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;", first_published: "2026-10-01T10:00:00-04:00" },
        { id: 2, title: "On-site", absolute_url: "https://x.com/2", location: { name: "Berlin" } },
        null,
        { id: 3, title: "No url", location: { name: "Remote" } },
      ],
    });
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ id: "greenhouse:gitlab:1", countries: ["US"], remote: true, company: "GitLab" });
    expect(jobs[0].description).toBe("Hello & welcome");
  });

  it("greenhouse: a bare Remote takes its countries from the offices; Europe text is eligible for Portugal", () => {
    const jobs = parseGreenhouse("acme", {
      jobs: [
        { id: 1, title: "Product Designer", absolute_url: "https://job-boards.greenhouse.io/acme/jobs/1", location: { name: "Remote" }, offices: [{ name: "Lisbon", location: "Lisbon, Portugal" }] },
        { id: 2, title: "UX Designer", absolute_url: "https://job-boards.greenhouse.io/acme/jobs/2", location: { name: "Remote - EMEA" }, offices: [] },
        { id: 3, title: "Designer", absolute_url: "https://job-boards.greenhouse.io/acme/jobs/3", location: { name: "Remote" }, offices: [] },
      ],
    });
    expect(jobs.map((j) => j.countries)).toEqual([["PT"], expect.arrayContaining(["PT", "ZA"]), []]);
  });

  it("lever: only fully remote, falls back to the posting country for a bare Remote", () => {
    const jobs = parseLever("aircall", [
      { id: "a", text: "Support", hostedUrl: "https://jobs.lever.co/aircall/a", workplaceType: "remote", country: "PT", categories: { location: "Remote", allLocations: ["Remote"] } },
      { id: "b", text: "Hybrid", hostedUrl: "https://jobs.lever.co/aircall/b", workplaceType: "hybrid", categories: { location: "Paris" } },
    ]);
    expect(jobs.map((j) => j.id)).toEqual(["lever:aircall:a"]);
    expect(jobs[0].countries).toEqual(["PT"]);
  });

  it("lever: Europe text and allLocations", () => {
    const jobs = parseLever("x", [{ id: "e", text: "Designer", hostedUrl: "https://jobs.lever.co/x/e", workplaceType: "remote", categories: { location: "Remote - Europe", allLocations: ["Lisbon", "Berlin"] } }]);
    expect(jobs[0].countries).toEqual(expect.arrayContaining(["PT", "DE", "FR"]));
  });

  it("ashby: a bare Remote falls back to the address country; Anywhere is worldwide", () => {
    const jobs = parseAshby("x", {
      jobs: [
        { id: "1", title: "A", jobUrl: "https://jobs.ashbyhq.com/x/1", workplaceType: "Remote", location: "Remote", address: { postalAddress: { addressCountry: "Portugal" } } },
        { id: "2", title: "B", jobUrl: "https://jobs.ashbyhq.com/x/2", workplaceType: "Remote", location: "Anywhere" },
        { id: "3", title: "C", jobUrl: "https://jobs.ashbyhq.com/x/3", workplaceType: "Remote", location: "Remote" },
      ],
    });
    expect(jobs.map((j) => j.countries)).toEqual([["PT"], "worldwide", []]);
  });

  it("ashby: workplaceType decides remote (isRemote is also true for hybrid), secondary locations add countries", () => {
    const jobs = parseAshby("ramp", {
      jobs: [
        { id: "1", title: "Eng", jobUrl: "https://jobs.ashbyhq.com/ramp/1", workplaceType: "Remote", isRemote: true, location: "Remote - European Union", secondaryLocations: [{ location: "Norway", address: { postalAddress: { addressCountry: "Norway" } } }] },
        { id: "2", title: "Hybrid", jobUrl: "https://jobs.ashbyhq.com/ramp/2", workplaceType: "Hybrid", isRemote: true, location: "New York" },
        { id: "3", title: "Unlisted", jobUrl: "https://jobs.ashbyhq.com/ramp/3", workplaceType: "Remote", isListed: false, location: "Remote" },
      ],
    });
    expect(jobs.map((j) => j.id)).toEqual(["ashby:ramp:1"]);
    expect(jobs[0].countries).toEqual(expect.arrayContaining(["PT", "NO"]));
  });

  it("hybrid and on-site roles are kept only when asked for, with the country of the office", () => {
    const lever = [
      { id: "a", text: "Remote one", hostedUrl: "https://jobs.lever.co/x/a", workplaceType: "remote", country: "PT", categories: { location: "Remote" } },
      { id: "b", text: "Hybrid one", hostedUrl: "https://jobs.lever.co/x/b", workplaceType: "hybrid", categories: { location: "Lisbon, Portugal" } },
      { id: "c", text: "Office one", hostedUrl: "https://jobs.lever.co/x/c", workplaceType: "on-site", categories: { location: "Porto, Portugal" } },
      { id: "d", text: "Unknown", hostedUrl: "https://jobs.lever.co/x/d", workplaceType: "unspecified", categories: { location: "Madrid, Spain" } },
    ];
    expect(parseLever("x", lever).map((j) => j.id)).toEqual(["lever:x:a"]);
    const all = parseLever("x", lever, ["remote", "hybrid", "onsite"]);
    expect(all.map((j) => `${j.id}:${j.workplace}:${j.remote}`)).toEqual(["lever:x:a:remote:true", "lever:x:b:hybrid:false", "lever:x:c:onsite:false"]);
    expect(all[1].countries).toEqual(["PT"]);
    const gh = parseGreenhouse("g", { jobs: [{ id: 1, title: "A", absolute_url: "https://x.com/1", location: { name: "Berlin, Germany" } }, { id: 2, title: "B", absolute_url: "https://x.com/2", location: { name: "London (Hybrid)" } }] }, ["hybrid", "onsite"]);
    expect(gh.map((j) => j.workplace)).toEqual(["onsite", "hybrid"]);
    const ashby = parseAshby("a", { jobs: [{ id: "1", title: "A", jobUrl: "https://jobs.ashbyhq.com/a/1", workplaceType: "OnSite", location: "Lisbon, Portugal" }] }, ["onsite"]);
    expect(ashby[0]).toMatchObject({ workplace: "onsite", remote: false, countries: ["PT"] });
  });
});
