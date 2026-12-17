import { appDb } from "@/lib/app/db";
import { cvFirstAnswersSchema, cvFirstProfileSchema } from "@/lib/app/cv-first/core";

/**
 * The wizard's draft as the new account takes it: the profile read from the CV (no name or contact), the answers, the jobs
 * shown, the offered message and the origin job. Anything else in the browser draft (name, e-mail, step) is dropped.
 */
export const finishSchema = (raw: unknown) => {
  const o = (raw ?? {}) as Record<string, unknown>;
  const p = cvFirstProfileSchema.safeParse(o.profile);
  const a = o.answers == null ? null : cvFirstAnswersSchema.safeParse(o.answers);
  if (!p.success || (a && !a.success)) return null;
  const shown = Array.isArray(o.shown) ? o.shown.filter((s): s is string => typeof s === "string" && s.length <= 200).slice(0, 3) : [];
  return { profile: p.data, answers: a?.success ? a.data : null, shown, offerId: typeof o.offerId === "string" ? o.offerId.slice(0, 40) : null, origin: typeof o.origin === "string" ? o.origin.slice(0, 200) : null };
};
export type FinishDraft = NonNullable<ReturnType<typeof finishSchema>>;

/** Pedro 17/12: the draft waits 7 days for the confirmation link (same as the offered message). */
export const SERVER_DRAFT_MS = 7 * 86_400_000;
/** Largest draft accepted from the sign-up form (the profile of a long CV is a few KB). */
export const SERVER_DRAFT_MAX = 60_000;

/**
 * Sign-up with a password in the wizard: keeps the cleaned draft with the address until the link is opened, on any device.
 * One draft per address (a new sign-up replaces it). False when the draft is missing, too big or invalid.
 */
export async function storeServerDraft(email: string, raw: string, deviceHash: string | null, now: Date): Promise<boolean> {
  if (!raw || raw.length > SERVER_DRAFT_MAX) return false;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return false;
  }
  const d = finishSchema(parsed);
  if (!d) return false;
  const expiresAt = new Date(now.getTime() + SERVER_DRAFT_MS);
  const draft = d as unknown as object;
  await appDb().cvFirstDraft.upsert({ where: { email }, create: { email, draft, deviceHash, expiresAt }, update: { draft, deviceHash, expiresAt, createdAt: now } });
  return true;
}

/** The new account's kept draft (deleted as it is read), or null when there is none or it expired. */
export async function takeServerDraft(email: string, now: Date): Promise<{ draft: FinishDraft; deviceHash: string | null } | null> {
  const db = appDb();
  const row = await db.cvFirstDraft.findUnique({ where: { email } });
  if (!row) return null;
  await db.cvFirstDraft.deleteMany({ where: { id: row.id } });
  if (row.expiresAt <= now) return null;
  const draft = finishSchema(row.draft);
  return draft ? { draft, deviceHash: row.deviceHash } : null;
}

/** Drafts whose link was never opened go after 7 days. */
export async function cleanupServerDrafts(now: Date): Promise<number> {
  return (await appDb().cvFirstDraft.deleteMany({ where: { expiresAt: { lte: now } } })).count;
}
