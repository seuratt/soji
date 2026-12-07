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
const cap = vi.hoisted(() => ({ eur: 0, codexOn: true }));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, getAppSettings: async () => ({ ...real.parseAppSettings(() => undefined), jobPrepEnabled: true, cvAiEnabled: true, aiMonthlyCapEur: cap.eur, aiCodexConsent: cap.codexOn }), codexConsentOn: async () => cap.codexOn };
});

import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";
import { createRequest } from "@/lib/app/cv-ai/service";
import { CODEX_SEEN_KEY } from "@/lib/app/ai/cost";
import { CV_AI_CONSENT_V2, JOB_PREP_CONSENT_V2 as JOB_PREP_CONSENT_VERSION } from "@/lib/app/job-prep/core";
import { MAX_FREE_RETRIES } from "@/lib/app/ai/routing";
import { POST as claimCv } from "@/app/api/app/agent/cv/claim/route";
import { POST as precheckCv } from "@/app/api/app/agent/cv/precheck/route";
import { POST as resultCv } from "@/app/api/app/agent/cv/result/route";
import { POST as extend } from "@/app/api/app/agent/ai/extend/route";
import { POST as usage } from "@/app/api/app/agent/ai/usage/route";
import { POST as fail } from "@/app/api/app/agent/ai/fail/route";
import { POST as claimPrep } from "@/app/api/app/agent/job-prep/claim/route";
import { POST as resultPrep } from "@/app/api/app/agent/job-prep/result/route";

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
  type Claimed = { items: { id: string; providers?: string[]; claimToken?: string }[] };
  const claimIds = async (body: object) => ((await (await call(claimCv, { limit: 5, ...body })).json()) as Claimed).items;
  // The new job-prep text also brings the new CV-AI text (REVIEW/LANGUAGE follow the CV-AI consent), unless `cv` says otherwise.
  const newAccount = async (tag: string, consentVersion: string | null, cv: "new" | "old" | null = consentVersion === JOB_PREP_CONSENT_VERSION ? "new" : consentVersion ? "old" : null) => {
    const a = await prisma.academyLearner.create({
      data: {
        email: `${TAG}-${tag}@example.test`, name: "Codex", locale: "pt", plan: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 20 * 86_400_000),
        ...(consentVersion ? { jobPrepConsentAt: new Date("2026-12-01T10:00:00Z"), jobPrepConsentVersion: consentVersion } : {}),
        ...(cv ? { cvAiConsentAt: new Date("2026-12-01T10:00:00Z"), cvAiConsentVersion: cv === "new" ? CV_AI_CONSENT_V2 : null } : {}),
      },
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
    // R2-m1 · a back-off of about a minute before it can be claimed again.
    expect(after.retryAfter!.getTime() - Date.now()).toBeGreaterThan(30_000);
    expect((await claimIds({ providers: ["codex"], holdCodex: false })).some((i) => i.id === n.id)).toBe(false);
    await prisma.aiCvRequest.update({ where: { id: n.id }, data: { retryAfter: new Date(Date.now() - 1000) } });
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

  // QA round 2 (2026-12-08): the switch, the CV-AI consent version, the SQL claim filter, the usage refusal.
  it("switch ai_codex_consent OFF: nothing goes to Codex, whatever the consent; the cap pauses new requests even with a Codex worker", async () => {
    cap.codexOn = false;
    try {
      const acc = await newAccount("off", JOB_PREP_CONSENT_VERSION);
      const r = await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "REVIEW" }, new Date());
      if (!r.ok) return expect.fail("request not created");
      expect((await claimIds({ providers: ["codex"], holdCodex: false })).some((i) => i.id === r.id)).toBe(false);
      expect((await claimIds({ providers: ["codex", "anthropic"], holdCodex: false })).find((i) => i.id === r.id)?.providers).toEqual(["anthropic"]);
      // Even a forged Codex usage record for it is refused.
      const tok = (await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: r.id } })).status;
      expect(tok).toBe("CLAIMED");
      expect((await call(usage, { queue: "CV_AI", id: r.id, usage: [{ ...usageRow, model: "codex-gpt-6.1-sol" }] })).status).toBe(403);
      await drain(r.id);
      // Under the cap with a Codex worker seen: still paused (this account's items are Claude-only).
      cap.eur = 1;
      await prisma.aiUsage.create({ data: { kind: "REVIEW", queue: "CV_AI", itemId: r.id, learnerId: acc.id, model: "claude-opus-5-5", outcome: "ok", costMicroUsd: 50_000_000 } });
      await claimIds({ providers: ["codex"], holdCodex: false }); // a Codex worker claims (marker)
      expect(await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "LANGUAGE", targetLocale: "en" }, new Date())).toEqual({ ok: false, error: "paused" });
    } finally {
      cap.codexOn = true;
      cap.eur = 0;
    }
  });

  it("CV-AI consent version: REVIEW goes to Codex only with the 2026-12-08 CV-AI text; the job-prep consent no longer counts", async () => {
    const acc = await newAccount("cv-old", JOB_PREP_CONSENT_VERSION, "old");
    const r = await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "REVIEW" }, new Date());
    if (!r.ok) return expect.fail("request not created");
    expect((await claimIds({ providers: ["codex"], holdCodex: false })).some((i) => i.id === r.id)).toBe(false);
    const claimed = await claimIds({ providers: ["codex", "anthropic"], holdCodex: false });
    expect(claimed.find((i) => i.id === r.id)?.providers).toEqual(["anthropic"]);
    // R2-i2 · a Codex usage record for an item whose consent does not allow Codex is refused; a Claude one is fine.
    expect((await call(usage, { queue: "CV_AI", id: r.id, usage: [usageRow] })).status).toBe(200);
    expect((await call(usage, { queue: "CV_AI", id: r.id, usage: [{ ...usageRow, model: "codex-gpt-6.1-sol" }] })).status).toBe(403);
    // R4-L1 · and the item is closed as a consent breach (never requeued).
    expect(await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: r.id } })).toMatchObject({ status: "FAILED", error: "consent_breach" });
    await drain(r.id);
    const ok = await newAccount("cv-new", JOB_PREP_CONSENT_VERSION, "new");
    const r2 = await createRequest({ id: ok.id }, { versionId: ok.versionId, kind: "REVIEW" }, new Date());
    if (!r2.ok) return expect.fail("request not created");
    expect((await claimIds({ providers: ["codex"], holdCodex: false })).find((i) => i.id === r2.id)?.providers).toEqual(["codex"]);
    expect((await call(usage, { queue: "CV_AI", id: r2.id, usage: [{ ...usageRow, model: "codex-gpt-6.1-sol" }] })).status).toBe(200);
    await drain(r2.id);
  });

  it("R2-m2: the claim filters by consent in SQL: 210 old-consent items ahead never starve a new-consent item behind them", async () => {
    const old = await newAccount("starve-old", "2026-11-30");
    const weekOf = new Date("2026-12-07T00:00:00Z");
    const t0 = Date.now() - 3_600_000;
    await prisma.aiCvRequest.createMany({ data: Array.from({ length: 210 }, (_, i) => ({ accountId: old.id, versionId: old.versionId, kind: "REVIEW", status: "QUEUED", weekOf, createdAt: new Date(t0 + i) })) });
    const fresh = await newAccount("starve-new", JOB_PREP_CONSENT_VERSION);
    const r = await createRequest({ id: fresh.id }, { versionId: fresh.versionId, kind: "REVIEW" }, new Date());
    if (!r.ok) return expect.fail("request not created");
    const got = await claimIds({ providers: ["codex"], holdCodex: false });
    expect(got.map((i) => i.id)).toContain(r.id);
    expect(await prisma.aiCvRequest.count({ where: { accountId: old.id, status: "QUEUED" } })).toBe(210);
    await drain(r.id);
    await prisma.aiCvRequest.updateMany({ where: { accountId: old.id }, data: { status: "FAILED" } });
  });

  it("R2-m2/m1 on job preparations: old-consent items are skipped in SQL; an item in its back-off is not claimed", async () => {
    const old = await newAccount("prep-old", "2026-11-30");
    const fresh = await newAccount("prep-new", JOB_PREP_CONSENT_VERSION);
    const weekOf = new Date("2026-12-07T00:00:00Z");
    const mk = (acc: { id: string; versionId: string }, ref: string, extra: object = {}) =>
      prisma.jobPrep.create({ data: { accountId: acc.id, jobRef: ref, jobTitle: "T", company: "C", versionId: acc.versionId, status: "QUEUED", weekOf, createdAt: new Date(Date.now() - 600_000), ...extra } });
    const a = await mk(old, "old-1");
    const b = await mk(fresh, "new-waiting", { retryAfter: new Date(Date.now() + 600_000) });
    const res = (await (await call(claimPrep, { limit: 5, providers: ["codex"], holdCodex: false })).json()) as Claimed;
    expect(res.items.some((i) => i.id === a.id || i.id === b.id)).toBe(false);
    expect((await prisma.jobPrep.findUniqueOrThrow({ where: { id: a.id } })).status).toBe("QUEUED");
    expect((await prisma.jobPrep.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("QUEUED");
    await prisma.jobPrep.updateMany({ where: { id: { in: [a.id, b.id] } }, data: { status: "FAILED" } });
  });

  it("R4-L2: a lost lease is free only on a provider-aware claim; the old worker's lost lease is exactly production (attempt +1, now)", async () => {
    const acc = await newAccount("l2", "2026-11-30");
    const oldReq = await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "REVIEW" }, new Date());
    if (!oldReq.ok) return expect.fail("request not created");
    // The old worker sends no providers.
    expect((await claimIds({})).some((i) => i.id === oldReq.id)).toBe(true);
    expect((await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: oldReq.id } })).providerAware).toBe(false);
    await prisma.aiCvRequest.update({ where: { id: oldReq.id }, data: { leaseUntil: new Date(Date.now() - 60_000) } });
    await claimIds({ holdCodex: true, providers: ["codex"] }); // sweeps (an offer that cannot run the item)
    let row = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: oldReq.id } });
    expect([row.status, row.attempts, row.freeRetries, row.retryAfter]).toEqual(["QUEUED", 1, 0, null]);
    // A provider-aware claim of the same item: the lost lease is free, with the back-off.
    expect((await claimIds({ providers: ["anthropic"], holdCodex: false })).some((i) => i.id === oldReq.id)).toBe(true);
    expect((await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: oldReq.id } })).providerAware).toBe(true);
    await prisma.aiCvRequest.update({ where: { id: oldReq.id }, data: { leaseUntil: new Date(Date.now() - 60_000) } });
    await claimIds({ holdCodex: true, providers: ["codex"] });
    row = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: oldReq.id } });
    expect([row.status, row.attempts, row.freeRetries]).toEqual(["QUEUED", 1, 1]);
    expect(row.retryAfter).not.toBeNull();
    await drain(oldReq.id);
    // Job preparations: the same rule.
    const weekOf = new Date("2026-12-07T00:00:00Z");
    const p = await prisma.jobPrep.create({ data: { accountId: acc.id, jobRef: "l2-prep", jobTitle: "T", company: "C", versionId: acc.versionId, status: "RUNNING", providerAware: false, weekOf, leaseUntil: new Date(Date.now() - 60_000) } });
    const q = await prisma.jobPrep.create({ data: { accountId: acc.id, jobRef: "l2-prep2", jobTitle: "T", company: "C", versionId: acc.versionId, status: "RUNNING", providerAware: true, weekOf, leaseUntil: new Date(Date.now() - 60_000) } });
    await call(claimPrep, { limit: 1, providers: ["codex"], holdCodex: true });
    const [pr, qr] = await Promise.all([prisma.jobPrep.findUniqueOrThrow({ where: { id: p.id } }), prisma.jobPrep.findUniqueOrThrow({ where: { id: q.id } })]);
    expect([pr.status, pr.attempts, pr.freeRetries, pr.retryAfter]).toEqual(["QUEUED", 1, 0, null]);
    expect([qr.status, qr.attempts, qr.freeRetries]).toEqual(["QUEUED", 0, 1]);
    await prisma.jobPrep.updateMany({ where: { id: { in: [p.id, q.id] } }, data: { status: "FAILED" } });
  });

  it("R4-L3: free:true is refused when this claim already recorded a paid (non-Codex) call", async () => {
    const acc = await newAccount("l3", JOB_PREP_CONSENT_VERSION);
    const r = await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "REVIEW" }, new Date());
    if (!r.ok) return expect.fail("request not created");
    expect((await claimIds({ providers: ["codex", "anthropic"], holdCodex: false })).some((i) => i.id === r.id)).toBe(true);
    // A Codex-only report, then free: free.
    let f = await call(fail, { queue: "CV_AI", id: r.id, reason: "codex_error", retry: true, free: true, usage: [{ ...usageRow, model: "codex-gpt-5.5-codex" }] });
    expect(await f.json()).toMatchObject({ state: "QUEUED", free: true });
    await prisma.aiCvRequest.update({ where: { id: r.id }, data: { retryAfter: null } });
    const b = (await claimIds({ providers: ["codex", "anthropic"], holdCodex: false })).find((i) => i.id === r.id);
    expect(b?.claimToken).toBeTruthy();
    // A paid (Claude) call in this claim (reported with its claim token, as the worker does), then free: counted like before.
    expect((await call(usage, { queue: "CV_AI", id: r.id, claimToken: b!.claimToken, usage: [usageRow] })).status).toBe(200);
    f = await call(fail, { queue: "CV_AI", id: r.id, reason: "claude_auth", retry: true, free: true });
    const body = (await f.json()) as { free?: boolean; state?: string };
    expect(body.free).toBeUndefined();
    const row = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: r.id } });
    expect([row.status, row.attempts, row.freeRetries]).toEqual(["QUEUED", 1, 1]);
    await drain(r.id);
  });

  it("R6-I1: free:true is ignored when the fail report itself carries a paid (non-Codex) call", async () => {
    const acc = await newAccount("i1", JOB_PREP_CONSENT_VERSION);
    const r = await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "REVIEW" }, new Date());
    if (!r.ok) return expect.fail("request not created");
    expect((await claimIds({ providers: ["codex", "anthropic"], holdCodex: false })).some((i) => i.id === r.id)).toBe(true);
    // A Codex call plus a Claude call in the same report, retry not set: counted like a retry, never free.
    const f = await call(fail, { queue: "CV_AI", id: r.id, reason: "claude_auth", free: true, usage: [{ ...usageRow, model: "codex-gpt-5.5-codex" }, usageRow] });
    const body = (await f.json()) as { free?: boolean; state?: string };
    expect(body.free).toBeUndefined();
    expect(body.state).toBe("QUEUED");
    const row = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: r.id } });
    expect([row.status, row.attempts, row.freeRetries]).toEqual(["QUEUED", 1, 0]);
    expect(await prisma.aiUsage.count({ where: { itemId: r.id } })).toBe(2);
    await drain(r.id);
  });

  it("R4-L1: Codex usage for an item without Codex consent → 403, never requeued or READY; the paid calls are stored", async () => {
    const acc = await newAccount("l1", "2026-11-30");
    const r = await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "REVIEW" }, new Date());
    if (!r.ok) return expect.fail("request not created");
    expect((await claimIds({ providers: ["anthropic"], holdCodex: false })).some((i) => i.id === r.id)).toBe(true);
    const codexRow = { ...usageRow, model: "codex-gpt-5.5-codex" };
    const f = await call(fail, { queue: "CV_AI", id: r.id, reason: "codex_error", retry: true, free: true, usage: [usageRow, codexRow] });
    expect(f.status).toBe(403);
    let row = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: r.id } });
    expect([row.status, row.error]).toEqual(["FAILED", "consent_breach"]);
    const stored = await prisma.aiUsage.findMany({ where: { itemId: r.id }, select: { model: true } });
    expect(stored.map((u) => u.model)).toEqual([usageRow.model]);
    // Result route: the result is not stored.
    const r2 = await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "LANGUAGE", targetLocale: "en" }, new Date());
    if (!r2.ok) return expect.fail("request not created");
    expect((await claimIds({ providers: ["anthropic"], holdCodex: false })).some((i) => i.id === r2.id)).toBe(true);
    const res = await call(resultCv, { id: r2.id, result: { doc, changes: [], notes: [] }, usage: [codexRow] });
    expect(res.status).toBe(403);
    row = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: r2.id } });
    expect([row.status, row.error, row.resultVersionId]).toEqual(["FAILED", "consent_breach", null]);
    // Job preparations: the result route too.
    const prep = await prisma.jobPrep.create({ data: { accountId: acc.id, jobRef: "l1-prep", jobTitle: "T", company: "C", versionId: acc.versionId, status: "RUNNING", weekOf: new Date("2026-12-07T00:00:00Z"), leaseUntil: new Date(Date.now() + 60_000) } });
    const pres = await call(resultPrep, { id: prep.id, result: {}, usage: [codexRow] });
    expect(pres.status).toBe(403);
    const prow = await prisma.jobPrep.findUniqueOrThrow({ where: { id: prep.id } });
    expect([prow.status, prow.error]).toEqual(["FAILED", "consent_breach"]);
  });

  it("R5: a lost lease after a paid call in a provider-aware claim counts (no free Claude reruns)", async () => {
    const acc = await newAccount("r5", "2026-11-30");
    const r = await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "REVIEW" }, new Date());
    if (!r.ok) return expect.fail("request not created");
    const a = (await claimIds({ providers: ["anthropic"], holdCodex: false })).find((i) => i.id === r.id);
    expect((await call(usage, { queue: "CV_AI", id: r.id, claimToken: a!.claimToken, usage: [usageRow] })).status).toBe(200);
    await prisma.aiCvRequest.update({ where: { id: r.id }, data: { leaseUntil: new Date(Date.now() - 60_000) } });
    await claimIds({ holdCodex: true, providers: ["codex"] });
    const row = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: r.id } });
    expect([row.status, row.attempts, row.freeRetries]).toEqual(["QUEUED", 1, 0]);
    await drain(r.id);
  });

  it("R4-1: a paid call counts only for its own claim: claim B right after claim A, and a late report from claim A, keep B's failure free", async () => {
    const acc = await newAccount("r41", JOB_PREP_CONSENT_VERSION);
    const r = await createRequest({ id: acc.id }, { versionId: acc.versionId, kind: "REVIEW" }, new Date());
    if (!r.ok) return expect.fail("request not created");
    const offer = { providers: ["codex", "anthropic"], holdCodex: false };
    const claim = async () => {
      await new Promise((ok) => setTimeout(ok, 5)); // a distinct claim time, so a distinct token
      const it = (await claimIds(offer)).find((i) => i.id === r.id);
      expect(it?.claimToken).toBeTruthy();
      return it!.claimToken!;
    };
    // 1 · claim A spends on Claude and is returned (counted, no back-off); claim B starts within 30 s.
    const tokA = await claim();
    expect((await call(usage, { queue: "CV_AI", id: r.id, claimToken: tokA, usage: [usageRow] })).status).toBe(200);
    await call(fail, { queue: "CV_AI", id: r.id, reason: "api_500", retry: true });
    await claim();
    let f = await call(fail, { queue: "CV_AI", id: r.id, reason: "codex_error", retry: true, free: true });
    expect(await f.json()).toMatchObject({ state: "QUEUED", free: true });
    // 2 · claim C, then a LATE report of claim A's Claude call: C's free failure stays free.
    await prisma.aiCvRequest.update({ where: { id: r.id }, data: { retryAfter: null } });
    await claim();
    expect((await call(usage, { queue: "CV_AI", id: r.id, claimToken: tokA, usage: [{ ...usageRow, call: 7 }] })).status).toBe(200);
    f = await call(fail, { queue: "CV_AI", id: r.id, reason: "codex_error", retry: true, free: true });
    expect(await f.json()).toMatchObject({ state: "QUEUED", free: true });
    const row = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: r.id } });
    expect([row.status, row.attempts, row.freeRetries]).toEqual(["QUEUED", 1, 2]);
    // 3 · the same rule for a lost lease: claim D, late report from A, lease lost → free.
    await prisma.aiCvRequest.update({ where: { id: r.id }, data: { retryAfter: null } });
    await claim();
    expect((await call(usage, { queue: "CV_AI", id: r.id, claimToken: tokA, usage: [{ ...usageRow, call: 8 }] })).status).toBe(200);
    await prisma.aiCvRequest.update({ where: { id: r.id }, data: { leaseUntil: new Date(Date.now() - 60_000) } });
    await claimIds({ holdCodex: true, providers: ["anthropic"] }); // sweeps; the item is held (Codex consent), stays queued
    const lost = await prisma.aiCvRequest.findUniqueOrThrow({ where: { id: r.id } });
    expect([lost.status, lost.attempts, lost.freeRetries]).toEqual(["QUEUED", 1, 3]);
    await drain(r.id);
  });
});

