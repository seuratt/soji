import { createHmac, timingSafeEqual } from "node:crypto";
import { appDb } from "@/lib/app/db";
import { consentProviders, cvAiConsentProviders, prepKind } from "@/lib/app/job-prep/core";
import { codexConsentOn } from "@/lib/app/settings";
import { recordAiUsage, type AiQueue, type AiUsageKind, type WorkerUsage } from "./cost";

/**
 * APP-556 fix round 1 · the worker's bookkeeping calls, independent of the item's state:
 * - usage is recorded on its own call (and first, by the result/fail routes) so a 409, a 410, a network error or a crash
 *   right after the model answered never loses what the provider billed (I2);
 * - the lease is extended before every model call (I5), so a slow item is never handed to a second runner.
 */
/**
 * R3-I2 · claim token, issued by the server with every claimed item: `<issued ms, base36>.<HMAC>` over queue, item and
 * time. The usage key is token + call index, so a later claim of the same item (new token) never collides with an earlier
 * one, and a repeated report of the same call is stored once. Self-verifying: nothing to store.
 */
const claimSecret = () => process.env.AI_CLAIM_SECRET?.trim() || process.env.APP_AGENT_API_KEY?.trim() || "soji-dev-claim-secret";
const mac = (queue: AiQueue, id: string, t: string) => createHmac("sha256", claimSecret()).update(`${queue}:${id}:${t}`).digest("base64url").slice(0, 22);
export function issueClaimToken(queue: AiQueue, id: string, now = new Date()): string {
  const t = now.getTime().toString(36);
  return `${t}.${mac(queue, id, t)}`;
}
export function verifyClaimToken(queue: AiQueue, id: string, token: unknown): { issuedAt: Date } | null {
  if (typeof token !== "string" || !/^[0-9a-z]{6,12}\.[\w-]{22}$/.test(token)) return null;
  const [t, given] = token.split(".") as [string, string];
  const want = mac(queue, id, t);
  if (!timingSafeEqual(Buffer.from(given), Buffer.from(want))) return null;
  return { issuedAt: new Date(parseInt(t, 36)) };
}
/** A claim lives at most 6 model calls × a 30-minute lease; usage for it is accepted for 30 minutes more (billing happened). */
export const CLAIM_MAX_LIFE_MS = 6 * 30 * 60_000;
export const USAGE_GRACE_MS = 30 * 60_000;

export async function recordWorkerUsage(queue: AiQueue, id: string, calls: WorkerUsage[], opts: { claimToken?: unknown; kindHint?: string } = {}, now = new Date()): Promise<{ recorded: number; status: number; breach?: boolean }> {
  if (!calls.length) return { recorded: 0, status: 200 };
  const row =
    queue === "JOB_PREP"
      ? await appDb().jobPrep.findUnique({ where: { id }, select: { accountId: true, kind: true, status: true, leaseUntil: true } })
      : await appDb().aiCvRequest.findUnique({ where: { id }, select: { accountId: true, kind: true, status: true, leaseUntil: true } });
  if (!row) return { recorded: 0, status: 404 };
  const leased = row.status === (queue === "JOB_PREP" ? "RUNNING" : "CLAIMED") && !!row.leaseUntil && row.leaseUntil >= now;
  const claim = opts.claimToken === undefined ? null : verifyClaimToken(queue, id, opts.claimToken);
  if (opts.claimToken !== undefined && !claim) return { recorded: 0, status: 403 };
  // With a valid token: recorded while the item is leased, and for 30 minutes after the longest a claim can live, whatever
  // the item's state now (the call was billed). Without a token (older callers): only while leased, no idempotency key.
  const inWindow = !!claim && claim.issuedAt.getTime() >= now.getTime() - CLAIM_MAX_LIFE_MS - USAGE_GRACE_MS && claim.issuedAt.getTime() <= now.getTime() + 60_000;
  if (!leased && !inWindow) return { recorded: 0, status: 409 };
  // R2-i2 · Codex runs ("codex-*") are accepted only for items whose consent allows Codex now (switch on + the new text):
  // a record that says otherwise is refused (403 = the worker stops the item), never stored as if it were fine.
  // R4-L1/worker QA 3 · the paid (non-Codex) calls of the same report are still stored, so the € cap never undercounts;
  // only the Codex runs are refused, and the caller treats it as a consent breach (item FAILED, logged, 403).
  let toStore = calls;
  let breach = false;
  if (calls.some((c) => c.model.startsWith("codex-")) && !(await codexAllowed(queue, row.accountId, row.kind))) {
    breach = true;
    toStore = calls.filter((c) => !c.model.startsWith("codex-"));
  }
  // Round 9 · the verifier's calls are recorded as their own kind ("VERIFY"); every other kind comes from the row.
  const fromRow: AiUsageKind = opts.kindHint === "VERIFY" ? "VERIFY" : queue === "JOB_PREP" ? (prepKind(row.kind) === "FULL" ? "JOB_PREP" : (prepKind(row.kind) as AiUsageKind)) : (row.kind as AiUsageKind);
  const r = toStore.length ? await recordAiUsage({ kind: fromRow, queue, itemId: id.slice(0, 191), learnerId: row.accountId }, toStore, now, claim ? String(opts.claimToken) : undefined) : { recorded: 0 };
  return breach ? { recorded: r.recorded, status: 403, breach: true } : { recorded: r.recorded, status: 200 };
}

/** Whether this item's account may have its data sent to Codex: the switch "ai_codex_consent" and the item's own consent. */
async function codexAllowed(queue: AiQueue, accountId: string, kind: string | null): Promise<boolean> {
  const on = await codexConsentOn();
  if (!on) return false;
  const acc = await appDb().academyLearner.findUnique({ where: { id: accountId }, select: { jobPrepConsentAt: true, jobPrepConsentVersion: true, cvAiConsentAt: true, cvAiConsentVersion: true } });
  const providers = queue === "JOB_PREP" ? consentProviders(acc, on) : cvAiConsentProviders(kind ?? "", acc, on);
  return providers.includes("codex");
}

/**
 * R4-L3 / R5 · whether a paid (non-Codex) provider call was recorded for THIS claim: the Claude fallback or the Haiku
 * verifier. Matched exactly, by the claim token the server issued with the claim (same `now` as `claimedAt`, so it can be
 * rebuilt here): usage keys are `<token>:<call>`. A call of an earlier claim, even a late report, never counts. No claim
 * time (rows claimed before the column existed) → false, as before.
 */
export async function paidUsageInClaim(queue: AiQueue, id: string, claimedAt: Date | null | undefined): Promise<boolean> {
  if (!claimedAt) return false;
  const token = issueClaimToken(queue, id, claimedAt);
  const n = await appDb().aiUsage.count({ where: { queue, itemId: id.slice(0, 191), callKey: { startsWith: `${token}:` }, NOT: { model: { startsWith: "codex-" } } } });
  return n > 0;
}

export const LEASE_EXTEND_MS = 30 * 60_000;

/**
 * Extends a lease that is still held (not expired) by 30 minutes. 409 when it is gone or already expired: another runner
 * may have it, so the caller must stop (round 2: any non-200 answer stops the worker).
 */
export async function extendLease(queue: AiQueue, id: string, now = new Date(), ms = LEASE_EXTEND_MS): Promise<{ ok: boolean; status: number }> {
  const until = new Date(now.getTime() + ms);
  const n =
    queue === "JOB_PREP"
      ? await appDb().jobPrep.updateMany({ where: { id, status: "RUNNING", leaseUntil: { gte: now } }, data: { leaseUntil: until } })
      : await appDb().aiCvRequest.updateMany({ where: { id, status: "CLAIMED", leaseUntil: { gte: now } }, data: { leaseUntil: until } });
  return n.count ? { ok: true, status: 200 } : { ok: false, status: 409 };
}
