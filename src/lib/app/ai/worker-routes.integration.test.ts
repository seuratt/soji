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
const cap = vi.hoisted(() => ({ eur: 0 }));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, getAppSettings: async () => ({ ...real.parseAppSettings(() => undefined), jobPrepEnabled: true, cvAiEnabled: true, aiMonthlyCapEur: cap.eur }) };
});

import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";
import { createRequest } from "@/lib/app/cv-ai/service";
import { CODEX_SEEN_KEY } from "@/lib/app/ai/cost";
import { JOB_PREP_CONSENT_VERSION } from "@/lib/app/job-prep/core";
import { MAX_FREE_RETRIES } from "@/lib/app/ai/routing";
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
    cap.eur = 0;
    await prisma.appSetting.deleteMany({ where: { key: CODEX_SEEN_KEY } }).catch(() => undefined);
    for (const t of ["aiUsage", "aiCvRequest", "jobPrep", "cvVersion", "appNotification"] as const) {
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

  // Codex provider (Pedro, 2026-12-08): consent versions route per item, technical failures use no attempt, the € cap stops
  // only Claude-billed calls.
  type Claimed = { items: { id: string; providers?: string[] }[] };
  const claimIds = async (body: object) => ((await (await call(claimCv, { limit: 5, ...body })).json()) as Claimed).items;
  const newAccount = async (tag: string, consentVersion: string | null) => {
    const a = await prisma.academyLearner.create({
      data: { email: `${TAG}-${tag}@example.test`, name: "Codex", locale: "pt", plan: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 20 * 86_400_000), ...(consentVersion ? { jobPrepConsentAt: new Date("2026-12-01T10:00:00Z"), jobPrepConsentVersion: consentVersion } : {}) },
    });
    ids.push(a.id);
    const v = await prisma.cvVersion.create({ data: { accountId: a.id, label: "CV", source: "MANUAL", locale: "pt", doc } });
    return { id: a.id, versionId: v.id };
  };
  const drain = async (...reqIds: string[]) => {
    await prisma.aiCvRequest.updateMany({ where: { id: { in: reqIds } }, data: { status: "FAILED", leaseUntil: null, finishedAt: new Date() } });
  };

  it("consent versions: old (Anthropic-only) items never reach Codex; new ones go Codex first; the stored consent is not rewritten", async () => {
    const oldAcc = await newAccount("old", "2026-11-30");
    const newAcc = await newAccount("new", JOB_PREP_CONSENT_VERSION);
    const o = await createRequest({ id: oldAcc.id }, { versionId: oldAcc.versionId, kind: "REVIEW" }, new Date());
    const n = await createRequest({ id: newAcc.id }, { versionId: newAcc.versionId, kind: "REVIEW" }, new Date());
    if (!o.ok || !n.ok) return expect.fail("requests not created");
    // A Codex-only worker: the new-consent item, Codex only; the old one stays queued (not leased, nothing counted).
    const codexOnly = await claimIds({ providers: ["codex"], holdCodex: false });
    expect(codexOnly.find((i) => i.id === n.id)?.providers).toEqual(["codex"]);
    expect(codexOnly.some((i) => i.id === o.id)).toBe(false);
    const oldRow = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: o.id } });
    expect([oldRow.status, oldRow.attempts, oldRow.leaseUntil]).toEqual(["QUEUED", 0, null]);
    // A technical failure (Codex timeout): back to the queue, no attempt used.
    const f = await call(fail, { queue: "CV_AI", id: n.id, reason: "codex_timeout", retry: true, free: true });
    expect(await f.json()).toMatchObject({ ok: true, state: "QUEUED", free: true });
    const after = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: n.id } });
    expect([after.status, after.attempts, after.freeRetries]).toEqual(["QUEUED", 0, 1]);
    // Codex paused for an expired login (holdCodex): new-consent items wait, old-consent items go to the Claude API.
    const held = await claimIds({ providers: ["anthropic"], holdCodex: true });
    expect(held.some((i) => i.id === n.id)).toBe(false);
    expect(held.find((i) => i.id === o.id)?.providers).toEqual(["anthropic"]);
    // The old Claude-only worker (no offer): exactly as before, providers ["anthropic"].
    const legacy = await claimIds({});
    expect(legacy.find((i) => i.id === n.id)?.providers).toEqual(["anthropic"]);
    // Nothing rewrote the stored consents.
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id: oldAcc.id } })).jobPrepConsentVersion).toBe("2026-11-30");
    await drain(o.id, n.id);
  });

  it("free failures are capped: past MAX_FREE_RETRIES a technical failure counts like a normal retry", async () => {
    const acc = await newAccount("cap-free", JOB_PREP_CONSENT_VERSION);
    const r = await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "REVIEW" }, new Date());
    if (!r.ok) return expect.fail("request not created");
    await prisma.aiCvRequest.update({ where: { id: r.id }, data: { freeRetries: MAX_FREE_RETRIES } });
    expect((await claimIds({ providers: ["codex", "anthropic"], holdCodex: false })).some((i) => i.id === r.id)).toBe(true);
    const f = await call(fail, { queue: "CV_AI", id: r.id, reason: "codex_error", retry: true, free: true });
    expect(((await f.json()) as { free?: boolean }).free).toBeUndefined();
    const row = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: r.id } });
    expect([row.status, row.attempts, row.freeRetries]).toEqual(["QUEUED", 1, MAX_FREE_RETRIES]);
    // A lost lease (the worker crashed) is free too while the free retries last.
    await prisma.aiCvRequest.update({ where: { id: r.id }, data: { status: "CLAIMED", leaseUntil: new Date(Date.now() - 60_000), freeRetries: 0 } });
    await claimIds({ providers: [], holdCodex: false }); // nothing offered: no sweep, nothing claimed
    expect((await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: r.id } })).status).toBe("CLAIMED");
    await claimIds({ providers: ["anthropic"], holdCodex: true }); // sweeps; the new-consent item is held, so it stays queued
    const swept = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: r.id } });
    expect([swept.status, swept.attempts, swept.freeRetries]).toEqual(["QUEUED", 1, 1]);
    await drain(r.id);
  });

  it("job preparations: a technical failure goes back free; past the cap it counts", async () => {
    const acc = await newAccount("prep", JOB_PREP_CONSENT_VERSION);
    const prep = await prisma.jobPrep.create({ data: { accountId: acc.id, jobRef: "codex-test", jobTitle: "T", company: "C", versionId: acc.versionId, status: "RUNNING", weekOf: new Date("2026-12-07T00:00:00Z"), leaseUntil: new Date(Date.now() + 60_000) } });
    const f = await call(fail, { queue: "JOB_PREP", id: prep.id, reason: "codex_auth", retry: true, free: true });
    expect(await f.json()).toMatchObject({ state: "QUEUED", free: true });
    let row = await prisma.jobPrep.findUniqueOrThrow({ where: { id: prep.id } });
    expect([row.status, row.attempts, row.freeRetries]).toEqual(["QUEUED", 0, 1]);
    // Held (Codex paused for a login): the new-consent preparation is not leased.
    expect((await (await call(claimPrep, { limit: 5, providers: ["anthropic"], holdCodex: true })).json()) as Claimed).toMatchObject({ items: expect.not.arrayContaining([expect.objectContaining({ id: prep.id })]) });
    expect((await prisma.jobPrep.findUniqueOrThrow({ where: { id: prep.id } })).status).toBe("QUEUED");
    await prisma.jobPrep.update({ where: { id: prep.id }, data: { status: "RUNNING", freeRetries: MAX_FREE_RETRIES } });
    await call(fail, { queue: "JOB_PREP", id: prep.id, reason: "codex_auth", retry: true, free: true });
    row = await prisma.jobPrep.findUniqueOrThrow({ where: { id: prep.id } });
    expect([row.status, row.attempts]).toEqual(["QUEUED", 1]);
    await prisma.jobPrep.update({ where: { id: prep.id }, data: { status: "FAILED" } });
  });

  it("€ cap: Claude-only claims get nothing; a Codex offer still gets work (providers [codex]); new requests wait only without a Codex worker", async () => {
    const acc = await newAccount("cap", JOB_PREP_CONSENT_VERSION);
    const r = await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "REVIEW" }, new Date());
    if (!r.ok) return expect.fail("request not created");
    cap.eur = 1;
    await prisma.aiUsage.create({ data: { kind: "REVIEW", queue: "CV_AI", itemId: r.id, learnerId: acc.id, model: "claude-opus-5-5", outcome: "ok", costMicroUsd: 50_000_000 } });
    await prisma.appSetting.deleteMany({ where: { key: CODEX_SEEN_KEY } });
    // No Codex worker seen: new requests get "paused" (nothing stored).
    expect(await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "LANGUAGE", targetLocale: "en" }, new Date())).toEqual({ ok: false, error: "paused" });
    expect(await claimIds({})).toEqual([]);
    expect(await claimIds({ providers: ["anthropic"], holdCodex: false })).toEqual([]);
    const codex = await claimIds({ providers: ["codex", "anthropic"], holdCodex: false });
    expect(codex.find((i) => i.id === r.id)?.providers).toEqual(["codex"]);
    await drain(r.id); // one pending request per account
    // A Codex worker just claimed: new requests are taken again.
    const next = await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "LANGUAGE", targetLocale: "en" }, new Date());
    expect(next).toMatchObject({ ok: true });
    cap.eur = 0;
    if (next.ok) await drain(next.id);
  });
});
