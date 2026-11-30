import { describe, expect, it } from "vitest";
import { aiOption, aiUsable, applyReminderDue, applyStage, extractApplyEmail, mailtoHref, prepSteps, rankCvChoices, shouldAskApplied } from "./apply-flow";

const prep = (o: Partial<{ enabled: boolean; paid: boolean; status: "QUEUED" | "RUNNING" | "READY" | "FAILED" | null; left: number }> = {}) => ({ enabled: true, paid: true, status: null, left: 5, ...o });

describe("aiOption (APP-552)", () => {
  it("free plan: locked, trial or Pro invite", () => {
    expect(aiOption({ paid: false, elig: null, prep: undefined, trialAvailable: true })).toBe("trial");
    expect(aiOption({ paid: false, elig: null, prep: undefined, trialAvailable: false })).toBe("pro");
  });
  it("paid: switched off or not loaded hides the option", () => {
    expect(aiOption({ paid: true, elig: "ok", prep: undefined, trialAvailable: false })).toBe("off");
    expect(aiOption({ paid: true, elig: "ok", prep: prep({ enabled: false }), trialAvailable: false })).toBe("off");
  });
  it("read-only paid account behaves like the free plan", () => {
    expect(aiOption({ paid: true, elig: "ok", prep: prep({ paid: false }), trialAvailable: false })).toBe("pro");
  });
  it("not eligible wins over quota; quota over a failed one", () => {
    expect(aiOption({ paid: true, elig: "no", prep: prep({ left: 0 }), trialAvailable: false })).toBe("no");
    expect(aiOption({ paid: true, elig: "ok", prep: prep({ left: 0, status: "FAILED" }), trialAvailable: false })).toBe("quota");
    expect(aiOption({ paid: true, elig: "ok", prep: prep({ status: "FAILED" }), trialAvailable: false })).toBe("retry");
  });
  it("check and ok are usable, the locked kinds are not", () => {
    expect(aiOption({ paid: true, elig: "check", prep: prep(), trialAvailable: false })).toBe("check");
    expect(aiOption({ paid: true, elig: "ok", prep: prep(), trialAvailable: false })).toBe("ok");
    expect(["ok", "check", "retry"].every((k) => aiUsable(k as never))).toBe(true);
    expect(["no", "quota", "trial", "pro", "off"].some((k) => aiUsable(k as never))).toBe(false);
  });
});

describe("applyStage", () => {
  const base = { data: "ok" as const, prepLoading: false, prepStatus: null, appStatus: null };
  it("data states first", () => {
    expect(applyStage({ ...base, data: "closed" })).toBe("closed");
    expect(applyStage({ ...base, data: "error" })).toBe("error");
    expect(applyStage({ ...base, data: "loading" })).toBe("loading");
    expect(applyStage({ ...base, prepLoading: true })).toBe("loading");
  });
  it("already applied shows the state, even with a ready preparation", () => {
    expect(applyStage({ ...base, appStatus: "APPLIED", prepStatus: "READY" })).toBe("applied");
    expect(applyStage({ ...base, appStatus: "INTERVIEW" })).toBe("applied");
    expect(applyStage({ ...base, appStatus: "SAVED" })).toBe("apply");
  });
  it("preparing and review follow the real queue", () => {
    expect(applyStage({ ...base, prepStatus: "QUEUED" })).toBe("preparing");
    expect(applyStage({ ...base, prepStatus: "RUNNING" })).toBe("preparing");
    expect(applyStage({ ...base, prepStatus: "READY" })).toBe("review");
    expect(applyStage({ ...base, prepStatus: "FAILED" })).toBe("apply");
  });
});

describe("prepSteps (no fake progress)", () => {
  it("maps the queue states", () => {
    expect(prepSteps("QUEUED")).toEqual({ queued: "active", running: "todo", ready: "todo" });
    expect(prepSteps("RUNNING")).toEqual({ queued: "done", running: "active", ready: "todo" });
    expect(prepSteps("READY")).toEqual({ queued: "done", running: "done", ready: "done" });
  });
});

describe("shouldAskApplied", () => {
  const t0 = new Date("2026-11-30T10:00:00Z");
  const t1 = new Date("2026-11-30T10:05:00Z");
  it("asks once after the listing was opened from the flow", () => {
    expect(shouldAskApplied({ status: "SAVED", listingOpenedAt: t0, applyAskedAt: null })).toBe(true);
    expect(shouldAskApplied({ status: "SAVED", listingOpenedAt: t0, applyAskedAt: t1 })).toBe(false);
  });
  it("asks again only after the listing is opened again", () => {
    expect(shouldAskApplied({ status: "SAVED", listingOpenedAt: t1, applyAskedAt: t0 })).toBe(true);
  });
  it("never without an opening, nor once applied", () => {
    expect(shouldAskApplied({ status: "SAVED", listingOpenedAt: null, applyAskedAt: null })).toBe(false);
    expect(shouldAskApplied({ status: "APPLIED", listingOpenedAt: t0, applyAskedAt: null })).toBe(false);
    expect(shouldAskApplied(null)).toBe(false);
  });
  it("reads ISO strings from the client", () => {
    expect(shouldAskApplied({ status: "SAVED", listingOpenedAt: t0.toISOString(), applyAskedAt: null })).toBe(true);
  });
});

describe("applyReminderDue", () => {
  const now = new Date("2026-12-05T09:00:00Z");
  const days = (n: number) => new Date(now.getTime() - n * 86_400_000);
  it("2 days after 'Ainda não', while Guardada", () => {
    expect(applyReminderDue({ status: "SAVED", applyLaterAt: days(2), applyReminderDoneAt: null }, now)).toBe(true);
    expect(applyReminderDue({ status: "SAVED", applyLaterAt: days(1.9), applyReminderDoneAt: null }, now)).toBe(false);
  });
  it("once per role, never after applying, and it leaves Hoje after 14 more days", () => {
    expect(applyReminderDue({ status: "SAVED", applyLaterAt: days(3), applyReminderDoneAt: days(1) }, now)).toBe(false);
    expect(applyReminderDue({ status: "APPLIED", applyLaterAt: days(3), applyReminderDoneAt: null }, now)).toBe(false);
    expect(applyReminderDue({ status: "SAVED", applyLaterAt: days(16), applyReminderDoneAt: null }, now)).toBe(false);
    expect(applyReminderDue({ status: "SAVED", applyLaterAt: null, applyReminderDoneAt: null }, now)).toBe(false);
  });
});

describe("rankCvChoices", () => {
  const c = (key: string, at: string, score: number | null = null, forThisJob = false) => ({ key, kind: "version" as const, id: key, label: key, source: "MANUAL", at, score, forThisJob });
  it("suggests the one prepared for this role first", () => {
    const r = rankCvChoices([c("a", "2026-11-01", 90), c("b", "2026-11-02", 50, true)]);
    expect(r.map((x) => [x.key, x.best])).toEqual([["b", true], ["a", false]]);
  });
  it("else the best score, else the newest", () => {
    expect(rankCvChoices([c("a", "2026-11-01", 90), c("b", "2026-11-03", 70), c("x", "2026-11-04")])[0]!.key).toBe("a");
    expect(rankCvChoices([c("a", "2026-11-01"), c("b", "2026-11-03")])[0]!.key).toBe("b");
    expect(rankCvChoices([])).toEqual([]);
  });
  it("a CV made for another role is suggested only when nothing else exists", () => {
    const other = { ...c("o", "2026-11-05", 99), forOtherJob: true };
    expect(rankCvChoices([other, c("a", "2026-11-01")])[0]!.key).toBe("a");
    expect(rankCvChoices([other])[0]!.key).toBe("o");
  });
});

describe("extractApplyEmail (conservative, never invented)", () => {
  it("finds the address in a sentence that asks for the CV", () => {
    expect(extractApplyEmail("To apply, send your CV and cover letter to jobs@acme.io.")).toBe("jobs@acme.io");
    expect(extractApplyEmail("Envia o teu CV para recrutamento@empresa.pt até sexta.")).toBe("recrutamento@empresa.pt");
    expect(extractApplyEmail("Envía tu currículum a talento@empresa.es")).toBe("talento@empresa.es");
    expect(extractApplyEmail("Interested? [Email us your resume](mailto:hiring@startup.dev)")).toBe("hiring@startup.dev");
  });
  it("uses a mailto: apply link", () => {
    expect(extractApplyEmail("", "mailto:apply@x.co?subject=Hi")).toBe("apply@x.co");
  });
  it("ignores accommodations, privacy, questions and agencies", () => {
    expect(extractApplyEmail("If you need an accommodation during the application process, email accommodations@acme.com.")).toBeNull();
    expect(extractApplyEmail("Questions about your application? Write to people@acme.com.")).toBeNull();
    expect(extractApplyEmail("For privacy requests about your application data, contact dpo@acme.com.")).toBeNull();
    expect(extractApplyEmail("If there is an error with your submission, please email careers@acme.io with your resume.")).toBeNull();
    expect(extractApplyEmail("Si vous avez besoin d’aide pour présenter votre candidature, contactez recruiting@acme.com.")).toBeNull();
    expect(extractApplyEmail("Recruitment agencies: please do not send CVs to hr@acme.com.")).toBeNull();
  });
  it("needs both a send verb and an application document", () => {
    expect(extractApplyEmail("Contact us at hello@acme.com.")).toBeNull();
    expect(extractApplyEmail("Our CV builder is great. hello@acme.com")).toBeNull();
  });
  it("two different addresses are ambiguous; placeholders and no-reply never count", () => {
    expect(extractApplyEmail("Send your CV to a@acme.com. Or send your resume to b@acme.com.")).toBeNull();
    expect(extractApplyEmail("Send your CV to name@example.com.")).toBeNull();
    expect(extractApplyEmail("Send your CV to noreply@acme.com.")).toBeNull();
    expect(extractApplyEmail(null)).toBeNull();
  });
});

describe("mailtoHref", () => {
  it("encodes subject and body; no body when empty", () => {
    expect(mailtoHref("jobs@acme.io", "Candidatura: QA", "Olá & obrigado")).toBe("mailto:jobs@acme.io?subject=Candidatura%3A%20QA&body=Ol%C3%A1%20%26%20obrigado");
    expect(mailtoHref("jobs@acme.io", "S", "  ")).toBe("mailto:jobs@acme.io?subject=S");
  });
});
