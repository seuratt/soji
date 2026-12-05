import { describe, expect, it } from "vitest";
import { jobFit } from "./job-fit";

const CV = "Maria Silva\nSenior Accountant\nAcme Ltd 2019 - Present Senior Accountant\n- Led month-end close and bank reconciliations for 12 entities\n- Prepared audit schedules and tax filings";
const base = {
  job: { title: "Accounting Expert", description: "Design grading criteria for accounting deliverables. Review reconciliations and accounting audit work. Accounting judgement, reconciliations, forecasting, forecasting models.", location: "Worldwide", remote: true, categories: ["finance-accounting"], languages: [] as string[] },
  cvText: CV,
  cvLanguage: "en",
  country: "PT",
  targetField: "finance_accounting",
};

describe("jobFit", () => {
  it("worldwide role is open; a role listing other countries is closed", () => {
    expect(jobFit(base).country.state).toBe("open");
    expect(jobFit({ ...base, job: { ...base.job, location: "United States" } }).country.state).toBe("closed");
    expect(jobFit({ ...base, job: { ...base.job, location: "United States, Portugal" } }).country.state).toBe("open");
  });
  it("on-site roles say nothing about the country", () => {
    expect(jobFit({ ...base, job: { ...base.job, remote: false, location: "Lisbon" } }).country.state).toBe("unknown");
  });
  it("splits the posting's repeated words by whether the CV uses them", () => {
    const t = jobFit(base).terms;
    expect(t?.present.join(" ")).toMatch(/reconciliation/);
    expect(t?.missing.join(" ")).toMatch(/forecast/);
  });
  it("gives no word list for a CV that is not in English", () => {
    expect(jobFit({ ...base, cvLanguage: "pt" }).terms).toBeNull();
  });
  it("a required language the person did not list is missing; no list to compare is a check", () => {
    const job = { ...base.job, languages: ["german"] };
    expect(jobFit({ ...base, job }).language).toEqual({ state: "check", codes: ["de"] });
  });
  it("flags a role from a different profession", () => {
    expect(jobFit({ ...base, targetField: "other_expert", job: { ...base.job, categories: ["legal"], title: "Legal Expert" } }).field.state).toBe("other");
    expect(jobFit(base).field.state).toBe("ok");
  });
});

describe("jobFit company words", () => {
  it("leaves the company's own name out of the posting's repeated words", () => {
    const job = { ...base.job, company: "Palantir Technologies", description: `${base.job.description} Palantir builds software. At Palantir you will work with Palantir teams.` };
    const t = jobFit({ ...base, job }).terms;
    expect([...(t?.present ?? []), ...(t?.missing ?? [])].join(" ")).not.toMatch(/palantir/);
  });
});
