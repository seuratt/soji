import { describe, expect, it } from "vitest";
import { extractTenant } from "./cc-discover";

describe("Common Crawl board ids", () => {
  it("path-based ATS", () => {
    expect(extractTenant("greenhouse", "https://boards.greenhouse.io/Acme/jobs/123")).toBe("acme");
    expect(extractTenant("greenhouse", "https://boards.greenhouse.io/embed/job_board?for=beta")).toBe("beta");
    expect(extractTenant("lever", "https://jobs.lever.co/foo/abc-123")).toBe("foo");
    expect(extractTenant("workable", "https://apply.workable.com/j/559918F2F2")).toBeNull();
    expect(extractTenant("workable", "https://apply.workable.com/1000heads/j/559918F2F2/")).toBe("1000heads");
    expect(extractTenant("smartrecruiters", "https://jobs.smartrecruiters.com/Visa/7440-engineer")).toBe("Visa");
  });
  it("host-based ATS, ATS pages left out", () => {
    expect(extractTenant("personio", "https://effzeh.jobs.personio.de/job/1")).toBe("effzeh");
    expect(extractTenant("teamtailor", "https://www.teamtailor.com/en/")).toBeNull();
    expect(extractTenant("bamboohr", "https://acme.bamboohr.com/careers/28")).toBe("acme");
    expect(extractTenant("bamboohr", "https://acme.bamboohr.com/login.php")).toBeNull();
  });
  it("Paylocity board GUID", () => {
    expect(extractTenant("paylocity", "https://recruiting.paylocity.com/Recruiting/Jobs/All/96BE65CE-a51e-4c4e-8db5-091703033567?x=1")).toBe("96be65ce-a51e-4c4e-8db5-091703033567");
    expect(extractTenant("paylocity", "https://recruiting.paylocity.com/Recruiting/Jobs/Details/4679567")).toBeNull();
  });
});
