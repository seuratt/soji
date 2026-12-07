import type { AiProvider } from "@/lib/app/job-prep/core";

/**
 * Codex provider (Pedro, 2026-12-08) · which provider may run which item. Pure, so it is tested without a database.
 *
 * The worker says on every claim what it can run right now (`providers`), and whether items Codex may run must wait for
 * Codex (`holdCodex`: Codex is paused for an expired login, a missing binary or a failed start-up check, so those items
 * must not burn attempts or go to the Claude API). A worker that says nothing is the Claude-only worker from before:
 * `["anthropic"]`, exactly the old behaviour.
 *
 * Per item, the allowed providers are the ones its consent names (the 2026-11-30 text: Anthropic only; the 2026-12-08 text:
 * Anthropic and OpenAI), that the worker offers, and, once the monthly € cap is reached, never the Claude API (the cap
 * only stops Claude-billed calls: the fallback and the Haiku verifier). An empty list = the item waits in the queue.
 */
/**
 * `aware` (R4-L2): the claim came from a provider-aware worker (it sent `providers`). Only items claimed that way get the
 * free lease-expiry retry with back-off; an old worker's lost lease behaves exactly as in production (attempt +1, requeued now).
 */
export type ClaimOffer = { providers: AiProvider[]; holdCodex: boolean; aware?: boolean };
export const LEGACY_OFFER: ClaimOffer = { providers: ["anthropic"], holdCodex: false, aware: false };

export function parseClaimOffer(body: unknown): ClaimOffer {
  const b = (body && typeof body === "object" ? body : {}) as { providers?: unknown; holdCodex?: unknown };
  if (!Array.isArray(b.providers)) return LEGACY_OFFER;
  const providers = (["codex", "anthropic"] as const).filter((p) => (b.providers as unknown[]).includes(p));
  return { providers, holdCodex: b.holdCodex === true, aware: true };
}

/** Allowed providers for one item, Codex first; [] = leave it queued (not leased, nothing counted). */
export function itemProviders(consent: AiProvider[], offer: ClaimOffer, capReached: boolean): AiProvider[] {
  if (offer.holdCodex && consent.includes("codex")) return [];
  return (["codex", "anthropic"] as const).filter((p) => consent.includes(p) && offer.providers.includes(p) && !(capReached && p === "anthropic"));
}

/** Whether a claim can return anything at all: with the cap reached, only a worker that offers Codex gets work. */
export const claimOpen = (offer: ClaimOffer, capReached: boolean) => offer.providers.length > 0 && (!capReached || offer.providers.includes("codex"));

/** Technical failures given back to the queue without using an attempt, per item; past this they count like before. */
export const MAX_FREE_RETRIES = 8;

/**
 * R2-m1 · after a free return the item is not claimed again before this: 1 min, doubling per free retry, at most 1 h. A
 * repeatedly failing item no longer sits at the head of the queue in front of the others.
 */
export const FREE_RETRY_BASE_MS = 60_000;
export const FREE_RETRY_MAX_MS = 60 * 60_000;
/**
 * R4-L2 · what a lost lease does to an item. Provider-aware claim: free while the free retries last (with the back-off),
 * then an attempt. Old worker: exactly production (attempt +1 and requeued now, FAILED at the third).
 */
export function leaseExpiry(e: { providerAware?: boolean | null; freeRetries?: number | null; attempts: number }, maxAttempts: number, paidSinceClaim = false): "free" | "requeue" | "fail" {
  // R5 · a paid (non-Codex) call in this claim (Claude fallback, Haiku verifier) makes a lost lease count, as in production:
  // otherwise a crash after a Claude fallback could rerun the item on Claude for free up to MAX_FREE_RETRIES times.
  if (e.providerAware && !paidSinceClaim && (e.freeRetries ?? 0) < MAX_FREE_RETRIES) return "free";
  return e.attempts + 1 >= maxAttempts ? "fail" : "requeue";
}
export function freeRetryAfter(now: Date, freeRetriesSoFar: number): Date {
  const n = Math.max(0, Math.min(freeRetriesSoFar, 20));
  return new Date(now.getTime() + Math.min(FREE_RETRY_BASE_MS * 2 ** n, FREE_RETRY_MAX_MS));
}
