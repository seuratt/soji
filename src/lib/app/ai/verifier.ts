import { z } from "zod";

/**
 * APP-556 round 9 (owner decision A) · second-pass verifier. After the deterministic checks pass, the VPS worker asks
 * Claude Haiku 5.5 (cheapest) to list every factual claim of the output that the source does not support, then submits
 * the result together with the verdict. The server applies the policy:
 * - an unsupported claim in a HARD category (employer, school, credential, number, date, language, seniority,
 *   leadership, tool, skill) → rejected like any other check (422 with the verifier's reasons; counts as an attempt);
 * - "other" → a SOFT flag (reason "verifier"), through the same `flags` contract;
 * - verifier failed (refusal, error) → the deterministic verdict stands, plus a "not verified" soft flag. Never blocks.
 * - verifier switched off on the worker ("skipped") or an older executor (no verdict) → nothing added.
 * The worker never sees anything but the redacted source and the output (both treated as data).
 */
export const VERIFIER_MODEL = "claude-haiku-5-5";
export const VERIFIER_CATEGORIES = ["employer", "school", "credential", "tool", "skill", "number", "date", "language", "seniority", "leadership", "other"] as const;
export type VerifierCategory = (typeof VERIFIER_CATEGORIES)[number];
export const HARD_VERIFIER_CATEGORIES = new Set<VerifierCategory>(["employer", "school", "credential", "number", "date", "language", "seniority", "leadership", "tool", "skill"]);

const itemSchema = z.object({ text: z.string().max(300), category: z.enum(VERIFIER_CATEGORIES), reason: z.string().max(300) });
/** What the verifier returns (structured output). */
export const verifierOutputSchema = z.object({ unsupported: z.array(itemSchema).max(30) });
export type VerifierItem = z.infer<typeof itemSchema>;

/** What the worker submits with a result. */
export const verificationSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("ok"), model: z.string().max(40).optional(), unsupported: z.array(itemSchema).max(30) }),
  z.object({ status: z.literal("error"), reason: z.string().max(120).optional() }),
  z.object({ status: z.literal("skipped") }),
]);
export type Verification = z.infer<typeof verificationSchema>;

export type VerifierFlag = { text: string; reason: "verifier" | "not_verified" };
export type VerifierVerdict = { reject: VerifierItem[]; flags: VerifierFlag[] };

/** Pure: the policy above. An unreadable verdict counts as an outage ("not verified"), never as a rejection. */
export function applyVerification(raw: unknown): VerifierVerdict {
  if (raw === undefined || raw === null) return { reject: [], flags: [] };
  const v = verificationSchema.safeParse(raw);
  if (!v.success) return { reject: [], flags: [{ text: "not verified", reason: "not_verified" }] };
  if (v.data.status === "skipped") return { reject: [], flags: [] };
  if (v.data.status === "error") return { reject: [], flags: [{ text: "not verified", reason: "not_verified" }] };
  const reject = v.data.unsupported.filter((u) => HARD_VERIFIER_CATEGORIES.has(u.category));
  const flags = v.data.unsupported.filter((u) => u.category === "other").map((u) => ({ text: u.text, reason: "verifier" as const }));
  return { reject, flags };
}
/** Issue codes for a rejection (the worker turns them into the re-ask note; the reasons go along). */
export const verifierIssues = (reject: VerifierItem[]) => [...new Set(reject.map((r) => `verifier_${r.category}`))];
export const verifierReasons = (reject: VerifierItem[]) => reject.slice(0, 10).map((r) => `${r.category}: "${r.text.slice(0, 80)}" (${r.reason.slice(0, 120)})`);

/** The verifier's input, built by the server from what the model saw (redacted) and what it wrote. */
export type VerifierInput = { kind: string; source: string; output: string };
