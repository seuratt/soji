import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed "undo" tokens for the App v2 (APP-519). Moving or deleting an application answers with a token that carries
 * what is needed to put things back (the previous fields, or the whole deleted row with its history). The token is
 * held by the browser only for the life of the "Desfazer" toast and sent back to the inverse action, which trusts it
 * only when:
 * - the HMAC matches (nobody can forge or edit the snapshot),
 * - it was issued to the same account,
 * - it is for the same kind of undo,
 * - it has not expired (15 minutes; the toast lives 5 s).
 * No schema change and nothing kept on the server.
 */
export const UNDO_TTL_MS = 15 * 60_000;

function secret() {
  const s = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? process.env.CRON_SECRET;
  if (!s) throw new Error("No signing secret configured");
  return s;
}

const sign = (body: string) => createHmac("sha256", `${secret()}:app-undo`).update(body).digest("base64url");

type Envelope<T> = { k: string; a: string; e: number; p: T };

export function signUndo<T>(kind: string, accountId: string, payload: T, now = Date.now()): string {
  const env: Envelope<T> = { k: kind, a: accountId, e: now + UNDO_TTL_MS, p: payload };
  const body = Buffer.from(JSON.stringify(env)).toString("base64url");
  return `${body}.${sign(body)}`;
}

/** The payload, or null when the token is malformed, forged, for another account or kind, or expired. */
export function verifyUndo<T>(token: unknown, kind: string, accountId: string, now = Date.now()): T | null {
  if (typeof token !== "string" || token.length > 400_000) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const good = Buffer.from(sign(body));
  const given = Buffer.from(sig);
  if (good.length !== given.length || !timingSafeEqual(good, given)) return null;
  try {
    const env = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Envelope<T>;
    if (env.k !== kind || env.a !== accountId || typeof env.e !== "number" || env.e < now) return null;
    return env.p;
  } catch {
    return null;
  }
}
