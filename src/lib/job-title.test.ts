import { describe, expect, it } from "vitest";
import { compactPay, jobPageTitle, slugBucket, titleB } from "./job-title";

const job = { slug: "registered-nurse-ai", title: "Registered Nurse, AI Evaluation", company: "Micro1", remote: true, salaryMin: 40, salaryMax: 60, salaryCurrency: "USD", where: "Worldwide" };

describe("job page titles (P4, experiment e8)", () => {
  it("B names remote, pay and where", () => {
    expect(titleB(job, "en")).toBe("Remote Registered Nurse, AI Evaluation — $40–60/h, Worldwide (Micro1)");
    expect(titleB({ ...job, title: "Enfermeiro", where: "Todo o mundo" }, "pt")).toBe("Enfermeiro, remoto — $40–60/h, Todo o mundo (Micro1)");
    expect(titleB({ ...job, salaryMin: null, salaryMax: null }, "en")).toBe("Remote Registered Nurse, AI Evaluation — Worldwide (Micro1)");
    expect(titleB({ ...job, title: "Remote Tutor" }, "en")).toBe("Remote Tutor — $40–60/h, Worldwide (Micro1)");
    expect(titleB({ ...job, remote: false, where: "Austin, TX" }, "en")).toBe("Registered Nurse, AI Evaluation — $40–60/h, Austin, TX (Micro1)");
  });
  it("avoids a second dash when the role title has one", () => {
    expect(titleB({ ...job, title: "Senior Software Engineer — AI Trainer", where: "United States" }, "en")).toBe("Remote Senior Software Engineer — AI Trainer · $40–60/h, United States (Micro1)");
  });
  it("compact pay", () => {
    expect(compactPay(110, 110, "USD")).toBe("$110/h");
    expect(compactPay(null, 50, "EUR")).toBe("EUR 50/h");
    expect(compactPay(null, null, "USD")).toBeNull();
  });
  it("splits pages by slug, not by visitor, and stays on A while the experiment is off", () => {
    expect(slugBucket("abc")).toBe(slugBucket("abc"));
    expect(jobPageTitle(job, "en", { on: false, split: 100 })).toBe("Registered Nurse, AI Evaluation (Micro1)");
    expect(jobPageTitle(job, "en", { on: true, split: 100 })).toContain("Remote ");
    expect(jobPageTitle(job, "en", { on: true, split: 0 })).toBe("Registered Nurse, AI Evaluation (Micro1)");
    const share = Array.from({ length: 2000 }, (_, i) => slugBucket(`job-${i}`) < 50).filter(Boolean).length / 2000;
    expect(share).toBeGreaterThan(0.45);
    expect(share).toBeLessThan(0.55);
  });
});
