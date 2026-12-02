import { describe, expect, it } from "vitest";
import { jobPostingOf, readBamboo, readBreezy, readPaylocity, readSmartRecruitersAll, readWorkableAccount } from "./ats-readers-detail";
import type { Load } from "@/lib/tech-jobs/sources/extra";

const fake = (routes: Record<string, unknown>) => {
  const calls: string[] = [];
  const load: Load = async (url) => {
    calls.push(url);
    if (!(url in routes)) throw new Error(`HTTP 404 ${url}`);
    return routes[url];
  };
  return { load, calls };
};
const ld = (desc: string, org = "Acme Clinic") => `<html><script type="application/ld+json">{"@context":"https://schema.org","@type":"JobPosting","title":"x","description":${JSON.stringify(desc)},"hiringOrganization":{"@type":"Organization","name":"${org}"},"datePosted":"2026-11-19"}</script></html>`;

describe("world readers with full-ad requests", () => {
  it("reads the JobPosting JSON-LD of an ad page", () => {
    expect(jobPostingOf(ld("<p>Care</p>"))).toEqual({ description: "<p>Care</p>", company: "Acme Clinic", datePosted: "2026-11-19T00:00:00.000Z" });
    expect(jobPostingOf("<html></html>")).toBeNull();
  });

  it("Workable widget: full ads in one request, remote from telecommuting", async () => {
    const { load, calls } = fake({ "https://apply.workable.com/api/v1/widget/accounts/1000heads?details=true": { name: "1000heads", jobs: [
      { title: "Account Director", shortcode: "559918F2F2", telecommuting: "False", url: "https://apply.workable.com/j/559918F2F2", application_url: "https://apply.workable.com/j/559918F2F2/apply", published_on: "2026-11-23", locations: [{ country: "United States", countryCode: "US", city: "New York", region: "New York" }], description: "<p>Lead accounts</p>" },
      { title: "Writer", shortcode: "AB12", telecommuting: true, url: "https://apply.workable.com/j/AB12", description: "<p>Write</p>", locations: [] },
    ] } });
    const r = await readWorkableAccount("1000heads", load);
    expect(calls).toHaveLength(1);
    expect(r.jobs.map((j) => [j.id, j.workplace, j.countries, j.location])).toEqual([
      ["workable:1000heads:559918F2F2", "onsite", ["US"], "New York, New York, United States"], ["workable:1000heads:AB12", "remote", [], ""]]);
  });

  it("BambooHR: full ad only for roles we do not hold; held roles come back as seen; cap respected", async () => {
    const { load, calls } = fake({
      "https://acme.bamboohr.com/careers/list": { result: [
        { id: "28", jobOpeningName: "Senior Coach ", location: { city: "Austin", state: "Texas" }, atsLocation: {}, locationType: "0" },
        { id: "29", jobOpeningName: "Remote Analyst", location: {}, atsLocation: { country: "Canada" }, isRemote: true },
        { id: "30", jobOpeningName: "Nurse", location: { city: "Lisbon" }, atsLocation: { country: "Portugal" }, locationType: "2" },
      ] },
      "https://acme.bamboohr.com/careers/28/detail": { result: { jobOpening: { description: "<p>Coach people</p>" } } },
      "https://acme.bamboohr.com/careers/30/detail": { result: { jobOpening: { description: "<p>Care</p>" } } },
    });
    const r = await readBamboo("acme", load, { known: new Set(["bamboohr:acme:29"]), name: "Acme Inc", detailCap: 1 });
    expect(r.seen).toEqual(["bamboohr:acme:29"]);
    expect(r.jobs.map((j) => [j.title, j.company, j.workplace])).toEqual([["Senior Coach", "Acme Inc", "onsite"]]);
    expect(calls.filter((c) => c.includes("/detail"))).toEqual(["https://acme.bamboohr.com/careers/28/detail"]);
    expect(r.html.get("acme:28")).toContain("Coach people");
  });

  it("SmartRecruiters: work mode flags, posting URL from the full ad", async () => {
    const { load } = fake({
      "https://api.smartrecruiters.com/v1/companies/Acme/postings?limit=100&offset=0": { content: [
        { id: "1", name: "Chauffeur", company: { name: "Aadvanced Limousines" }, releasedDate: "2026-11-01T00:00:00.000Z", location: { country: "us", remote: false, hybrid: true, fullLocation: "Indianapolis, IN, United States" } },
      ] },
      "https://api.smartrecruiters.com/v1/companies/Acme/postings/1": { postingUrl: "https://jobs.smartrecruiters.com/Acme/1-chauffeur", jobAd: { sections: { jobDescription: { text: "<p>Drive</p>" } } } },
    });
    const r = await readSmartRecruitersAll("Acme", load, { known: new Set() });
    expect(r.jobs.map((j) => [j.company, j.workplace, j.countries, j.url])).toEqual([["Aadvanced Limousines", "hybrid", ["US"], "https://jobs.smartrecruiters.com/Acme/1-chauffeur"]]);
  });

  it("Paylocity: list from window.pageData, full ad and employer from the ad page", async () => {
    const page = `<script>window.pageData = {"ModuleTitle":"Axess Family Services","Jobs":[{"JobId":4679567,"JobTitle":"Pharmacy Manager","PublishedDate":"2026-11-19T13:25:03-06:00","IsInternal":false,"IsRemote":false,"JobLocation":{"City":"Warren","State":"OH","Country":"USA"}},{"JobId":5,"JobTitle":"Internal","IsInternal":true}]};\n</script>`;
    const { load } = fake({
      "https://recruiting.paylocity.com/Recruiting/Jobs/All/abc-123": page,
      "https://recruiting.paylocity.com/Recruiting/Jobs/Details/4679567": ld("<p>Run the pharmacy</p>", "AxessPointe"),
    });
    const r = await readPaylocity("abc-123", load, { known: new Set() });
    expect(r.jobs.map((j) => [j.title, j.company, j.location, j.countries])).toEqual([["Pharmacy Manager", "AxessPointe", "Warren, OH, US", ["US"]]]);
    await expect(readPaylocity("x", fake({ "https://recruiting.paylocity.com/Recruiting/Jobs/All/x": "<html>no</html>" }).load, { known: new Set() })).rejects.toThrow();
  });

  it("Breezy: list from /json, full ad from the ad page", async () => {
    const { load } = fake({
      "https://1-grid.breezy.hr/json": [{ id: "92e0", name: "Senior Engineer", url: "https://1-grid.breezy.hr/p/92e0-senior-engineer", published_date: "2026-11-27T09:37:58.764Z", location: { city: "Cape Town", country: { name: "South Africa", id: "ZA" }, is_remote: false } }],
      "https://1-grid.breezy.hr/p/92e0-senior-engineer": ld("<p>Build</p>", "1-grid"),
    });
    const r = await readBreezy("1-grid", load, { known: new Set() });
    expect(r.jobs.map((j) => [j.id, j.company, j.countries])).toEqual([["breezy:1-grid:92e0", "1-grid", ["ZA"]]]);
  });
});
