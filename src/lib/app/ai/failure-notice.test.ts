import { beforeEach, describe, expect, it, vi } from "vitest";

const bells: { accountId: string; kind: string; title: string; href: string | null; createdAt: Date }[] = [];
const mails: { to: string; subject: string; text: string; tag: string }[] = [];
let prep: Record<string, unknown> | null;
let learner: Record<string, unknown> | null;
vi.mock("@/lib/app/db", () => ({
  appDb: () => ({
    jobPrep: { findUnique: async () => prep },
    aiCvRequest: { findUnique: async () => prep },
    academyLearner: { findUnique: async () => learner },
    appNotification: {
      findFirst: async ({ where }: { where: { accountId: string; href: string; title: string; createdAt: { gte: Date } } }) => bells.find((b) => b.accountId === where.accountId && b.href === where.href && b.title === where.title && b.createdAt >= where.createdAt.gte) ?? null,
    },
  }),
}));
vi.mock("@/lib/app/notifications", () => ({
  notify: async (accountId: string, kind: string, title: string, o: { href?: string }) => void bells.push({ accountId, kind, title, href: o.href ?? null, createdAt: new Date() }),
}));
vi.mock("@/lib/mail/transactional", () => ({ sendTransactional: async (m: { to: string; subject: string; text: string; tag: string }) => (mails.push(m), { ok: true }) }));

import { noticeAiFailed } from "./failure-notice";

const row = (o: Record<string, unknown> = {}) => ({ accountId: "a1", status: "FAILED", kind: null, error: "invalid: schema [summary:too_big<=600]", createdAt: new Date(Date.now() - 60_000), attempts: 3, jobRef: "job-1", jobTitle: "QA", company: "Acme", ...o });

beforeEach(() => {
  bells.length = 0;
  mails.length = 0;
  prep = row();
  learner = { id: "a1", email: "x@example.com", locale: "pt", deletedAt: null };
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("F0.2 failure notice", () => {
  it("sends one bell and one plain e-mail to the job, in the account language", async () => {
    expect(await noticeAiFailed("JOB_PREP", "p1")).toBe("sent");
    expect(bells).toHaveLength(1);
    expect(bells[0]).toMatchObject({ kind: "SYSTEM", href: "/pt/app/jobs?job=job-1" });
    expect(mails[0]!.text).toContain("não gastou nenhuma das tuas preparações");
    expect(mails[0]!.text).toContain("/pt/app/jobs?job=job-1");
    expect(mails[0]!.tag).toBe("job_prep_failed");
  });
  it("is idempotent: a second call for the same request sends nothing", async () => {
    await noticeAiFailed("JOB_PREP", "p1");
    expect(await noticeAiFailed("JOB_PREP", "p1")).toBe("skipped");
    expect(bells).toHaveLength(1);
    expect(mails).toHaveLength(1);
  });
  it("English text and a CV AI request pointing at the CVs", async () => {
    learner = { id: "a1", email: "x@example.com", locale: "en", deletedAt: null };
    prep = { ...row(), jobRef: undefined };
    await noticeAiFailed("CV_AI", "c1");
    expect(mails[0]!.text).toContain("We could not prepare this CV and it did not use any of your preparations. Try again or reply to this email.");
    expect(bells[0]!.href).toBe("/app/profile#cvs");
  });
  it("does nothing while the request is not FAILED, or for a deleted account", async () => {
    prep = row({ status: "RUNNING" });
    expect(await noticeAiFailed("JOB_PREP", "p1")).toBe("skipped");
    prep = row();
    learner = { id: "a1", email: "x@example.com", locale: "en", deletedAt: new Date() };
    expect(await noticeAiFailed("JOB_PREP", "p1")).toBe("skipped");
    expect(bells).toHaveLength(0);
    expect(mails).toHaveLength(0);
  });
  it("logs the failure code only, never text", async () => {
    await noticeAiFailed("JOB_PREP", "p1");
    const line = String((console.warn as unknown as { mock: { calls: string[][] } }).mock.calls[0]![0]);
    expect(JSON.parse(line)).toMatchObject({ evt: "ai_request_failed", queue: "JOB_PREP", code: "invalid" });
  });
});
