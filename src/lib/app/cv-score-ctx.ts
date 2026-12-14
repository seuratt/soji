import { appDb } from "@/lib/app/db";
import type { Contact } from "@/lib/cv/render";
import { scoreCtxFrom, safeScore, type ScoreCtx } from "./cv-score";
import type { CvDoc } from "@/lib/cv/render";

/** Profile context for scoring a version (same derivation as the app CV check). */
export async function loadScoreCtx(accountId: string): Promise<ScoreCtx> {
  const p = await appDb().proProfile.findUnique({ where: { accountId }, select: { targetField: true, country: true, targetRoles: true } });
  return scoreCtxFrom(p);
}

/** Score fields to write on a CvVersion. The contact used is the account's (name + e-mail), as on export. */
export async function scoreFields(account: { id: string; name: string | null; email: string }, doc: CvDoc, docLocale: string, ctx?: ScoreCtx, contact?: Contact) {
  const score = safeScore(doc, contact ?? { name: account.name || undefined, email: account.email }, docLocale, ctx ?? (await loadScoreCtx(account.id)));
  return { score, scoreAt: score === null ? null : new Date() };
}
