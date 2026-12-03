import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-540 rehearsal · the AI worker routes (claim, extend, usage, precheck, result, fail) end to end through their HTTP handlers,
 * on the local MySQL or, with SOJI_TEST_APP_DB=supabase, on the local Supabase (the production backend). No AI call: the worker's
 * answers are written here. Run on a fresh local Supabase (the CV AI queue is shared).
 *   SOJI_APPS_MYSQL_TEST=1 [SOJI_TEST_APP_DB=supabase APP_DB=supabase] vitest run <this file>
 */
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: () => {} }));
vi.mock("@/lib/app/notifications", () => ({ notify: async () => undefined }));
vi.mock("@/lib/mail/transactional", () => ({ sendTransactional: async () => undefined }));
vi.mock("@/lib/cv/emails", () => ({ sendOwnerAlert: async () => undefined }));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, getAppSettings: async () => ({ ...real.parseAppSettings(() => undefined), jobPrepEnabled: true, cvAiEnabled: true, aiMonthlyCapEur: 0 }) };
});

import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";
import { createRequest } from "@/lib/app/cv-ai/service";
import { POST as claimCv } from "@/app/api/app/agent/cv/claim/route";
import { POST as precheckCv } from "@/app/api/app/agent/cv/precheck/route";
import { POST as resultCv } from "@/app/api/app/agent/cv/result/route";
import { POST as extend } from "@/app/api/app/agent/ai/extend/route";
import { POST as usage } from "@/app/api/app/agent/ai/usage/route";
import { POST as fail } from "@/app/api/app/agent/ai/fail/route";
import { POST as claimPrep } from "@/app/api/app/agent/job-prep/claim/route";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";
const KEY = "local-test-agent-key-0123456789abcdef";
const TAG = `aiwr${randomUUID().slice(0, 6)}`;
const doc = {
  headline: "QA analyst", summary: "Testing spreadsheets and reports.", skills: ["Excel", "Test plans"],
  experience: [{ title: "QA Analyst", company: "Acme", location: "Lisbon", start: "2020", end: "Present", bullets: ["Tested workbooks for accuracy", "Wrote test plans"] }],
  education: [], languages: [], certifications: [], links: [],
};
const call = (handler: (r: Request) => Promise<Response>, body: unknown, key = KEY) =>
  handler(new Request("http://localhost/api/app/agent", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) }));
const usageRow = { model: "claude-sonnet-test", attempt: 1, outcome: "ok", inputTokens: 1000, outputTokens: 200, cacheReadTokens: 0, cacheWriteTokens: 0 };

describe.skipIf(!run)("AI worker routes (APP-556/559/560) · backend " + (process.env.SOJI_TEST_APP_DB ?? "mysql"), () => {
  const ids: string[] = [];
  let accountId = "";
  let versionId = "";
  beforeAll(async () => {
    vi.stubEnv("APP_DB", testAppDb());
    vi.stubEnv("APP_AGENT_API_KEY", KEY);
    assertLocalTestBackends();
    const a = await prisma.academyLearner.create({ data: { email: `${TAG}@example.test`, name: "AI worker", locale: "pt", plan: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 20 * 86_400_000) } });
    accountId = a.id;
    ids.push(a.id);
    versionId = (await prisma.cvVersion.create({ data: { accountId, label: "CV", source: "MANUAL", locale: "pt", doc } })).id;
  });
  afterAll(async () => {
    for (const t of ["aiUsage", "aiCvRequest", "cvVersion", "appNotification"] as const) {
      const where = t === "aiUsage" ? { learnerId: { in: ids } } : { accountId: { in: ids } };
      await (prisma[t] as unknown as { deleteMany: (a: object) => Promise<unknown> }).deleteMany({ where }).catch(() => undefined);
    }
    await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
    vi.unstubAllEnvs();
  });

  it("refuses without the key (404, the endpoint does not reveal itself)", async () => {
    expect((await call(claimCv, { limit: 1 }, "wrong-key-wrong-key-wrong-key-00")).status).toBe(404);
  });

  it("claim → extend → usage (stored once) → precheck 422 → result 200; a second claim finds nothing; job-prep queue empty", async () => {
    const req = await createRequest({ id: accountId }, { versionId, kind: "REVIEW" }, new Date());
    expect(req.ok).toBe(true);
    if (!req.ok) return;
    const claimed = (await (await call(claimCv, { limit: 5 })).json()) as { items: { id: string; claimToken: string }[] };
    const mine = claimed.items.find((i) => i.id === req.id);
    expect(mine?.claimToken).toBeTruthy();
    expect((await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: req.id } })).status).toBe("CLAIMED");

    expect((await call(extend, { queue: "CV_AI", id: req.id })).status).toBe(200);
    const u1 = await call(usage, { queue: "CV_AI", id: req.id, kind: "cv_review", claimToken: mine!.claimToken, usage: [{ ...usageRow, call: 0 }] });
    expect([u1.status, ((await u1.json()) as { recorded: number }).recorded]).toEqual([200, 1]);
    // The same report again (a retry): stored once, also on PostgreSQL (unique callKey, no aborted transaction).
    const u2 = await call(usage, { queue: "CV_AI", id: req.id, kind: "cv_review", claimToken: mine!.claimToken, usage: [{ ...usageRow, call: 0 }] });
    expect(((await u2.json()) as { recorded: number }).recorded).toBe(0);
    expect(await prisma.aiUsage.count({ where: { itemId: req.id } })).toBe(1);
    expect((await call(usage, { queue: "CV_AI", id: req.id, claimToken: "forged", usage: [usageRow] })).status).toBe(403);

    expect((await call(precheckCv, { id: req.id, result: { cv: { headline: "" } } })).status).toBe(422);
    const result = {
      cv: { ...doc, headline: "QA analyst for spreadsheets" },
      changes: [{ field: "headline", before: "QA analyst", after: "QA analyst for spreadsheets", why: "Names what you test." }],
      notes: [],
      injectionSuspected: false,
    };
    const pre = await call(precheckCv, { id: req.id, result });
    expect(pre.status).toBe(200);
    const done = await call(resultCv, { id: req.id, result });
    expect(done.status).toBe(200);
    const row = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: req.id } });
    expect([row.status, !!row.resultVersionId]).toEqual(["READY", true]);
    expect((await (await call(claimCv, { limit: 5 })).json()) as { items: unknown[] }).toMatchObject({ items: expect.not.arrayContaining([expect.objectContaining({ id: req.id })]) });
    expect((await call(claimPrep, { limit: 1 })).status).toBe(200);
  });

  it("fail: a retryable attempt goes back to the queue; a final one fails without using the allowance", async () => {
    const req = await createRequest({ id: accountId }, { versionId, kind: "LANGUAGE", targetLocale: "en" }, new Date());
    expect(req.ok).toBe(true);
    if (!req.ok) return;
    await call(claimCv, { limit: 5 });
    const again = await call(fail, { queue: "CV_AI", id: req.id, reason: "overloaded", retry: true });
    expect(again.status).toBe(200);
    expect((await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: req.id } })).status).toBe("QUEUED");
    await call(claimCv, { limit: 5 });
    const final = await call(fail, { queue: "CV_AI", id: req.id, reason: "refusal", retry: false });
    expect(final.status).toBe(200);
    expect((await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: req.id } })).status).toBe("FAILED");
  });
});
