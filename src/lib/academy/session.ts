import { endSupabaseSession, getSupabaseLearner, revokeSupabaseSessions, usingSupabaseAuth } from "@/lib/app/supabase-auth";
import type { AcademyLearner } from "@prisma/client";
import { cookies, headers } from "next/headers";
import { appDb, usingAppPostgres } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { hashToken, newSecret } from "./crypto";
import { ipHash } from "@/lib/cv/tokens";
import { trustedClientIp } from "@/lib/client-ip";

export const SESSION_COOKIE = "acad_s";
export const MAX_SESSIONS = 2;
const SESSION_DAYS = 90;
const TOUCH_MS = 10 * 60_000;

export async function senderIp() {
  const h = await headers();
  return trustedClientIp(h);
}

async function senderCountry() {
  const h = await headers();
  for (const k of ["cf-ipcountry", "x-vercel-ip-country", "x-country-code", "x-hcdn-country"]) {
    const v = h.get(k)?.trim().toUpperCase();
    if (v && /^[A-Z]{2}$/.test(v)) return v;
  }
  return null;
}

/** Signs the learner in: a random cookie value (only its hash is stored). More than MAX_SESSIONS active ones: the oldest is revoked. */
export async function startSession(learnerId: string) {
  const secret = newSecret();
  const now = new Date();
  await prisma.academySession.create({ data: { learnerId, tokenHash: hashToken(secret), country: await senderCountry(), ipHash: ipHash(await senderIp(), now) } });
  const active = await prisma.academySession.findMany({ where: { learnerId, revokedAt: null }, orderBy: { createdAt: "desc" }, select: { id: true } });
  const extra = active.slice(MAX_SESSIONS).map((s) => s.id);
  if (extra.length) await prisma.academySession.updateMany({ where: { id: { in: extra } }, data: { revokedAt: now } });
  (await cookies()).set(SESSION_COOKIE, secret, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400 });
}

export async function endSession() {
  if (usingSupabaseAuth()) return endSupabaseSession();
  const jar = await cookies();
  const v = jar.get(SESSION_COOKIE)?.value;
  if (v) await prisma.academySession.updateMany({ where: { tokenHash: hashToken(v), revokedAt: null }, data: { revokedAt: new Date() } }).catch(() => {});
  jar.delete(SESSION_COOKIE);
}

/** Revokes every session of a learner (after a password reset, a refund-abuse alert, or account deletion). */
export const revokeAllSessions = (learnerId: string) => usingSupabaseAuth()
  ? revokeSupabaseSessions(learnerId)
  : prisma.academySession.updateMany({ where: { learnerId, revokedAt: null }, data: { revokedAt: new Date() } });

/** The signed-in learner, or null. Reads only; the cookie is never trusted beyond its hash lookup. */
export async function getLearner() {
  if (usingSupabaseAuth()) return getSupabaseLearner();
  const v = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!v || !/^[a-f0-9]{64}$/.test(v)) return null;
  const s = await prisma.academySession.findUnique({ where: { tokenHash: hashToken(v) }, include: { learner: true } }).catch(() => null);
  if (!s || s.revokedAt || s.learner.deletedAt) return null;
  if (Date.now() - s.createdAt.getTime() > SESSION_DAYS * 86400_000) return null;
  if (Date.now() - s.lastSeenAt.getTime() > TOUCH_MS) await prisma.academySession.update({ where: { id: s.id }, data: { lastSeenAt: new Date() } }).catch(() => {});
  return resolveSessionLearner(s.learner);
}

export async function resolveSessionLearner(legacy: AcademyLearner) {
  if (!usingAppPostgres()) return legacy;
  // Local fixtures must match by both id and e-mail. This is not Supabase Auth.
  const account = await appDb().academyLearner.findUnique({ where: { id: legacy.id } });
  if (!account || account.deletedAt || account.email.toLowerCase() !== legacy.email.toLowerCase()) return null;
  return account;
}

export type Learner = NonNullable<Awaited<ReturnType<typeof getLearner>>>;
