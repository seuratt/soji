"use server";

import { deleteAccountInvitations } from "@/lib/app/invitation-data";
import { deleteAccountSupport } from "@/lib/app/account-data";

import { redirect } from "next/navigation";
import { finishSupabaseRecovery, loginWithSupabase, requestSupabaseRecovery, signUpWithSupabase, supabasePasswordProblem, usingSupabaseAuth } from "@/lib/app/supabase-auth";
import { deleteMyAccount } from "@/app/actions/app-settings";
import { usingAppPostgres } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";
import { createRateLimiter } from "@/lib/rate-limit";
import { getAcademySettings } from "@/lib/academy/settings";
import { hashPassword, hashToken, newSecret, passwordProblem, verifyPassword } from "@/lib/academy/crypto";
import { endSession, getLearner, resolveSessionLearner, revokeAllSessions, senderIp, startSession } from "@/lib/academy/session";
import { academyLocale, academyPath, fill } from "@/lib/academy/locale";
import { AUTH_COPY } from "@/lib/academy/copy-auth";
import { sendAcademyMail } from "@/lib/academy/mail";

export type AuthState = { error?: string; ok?: boolean; message?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;
const VERIFY_MS = 24 * 3_600_000;
const RESET_MS = 3_600_000;

const signupLimit = createRateLimiter({ limit: 5, windowMs: 3_600_000, globalLimit: 300 });
const loginLimit = createRateLimiter({ limit: 20, windowMs: 15 * 60_000, globalLimit: 3000 });
const forgotLimit = createRateLimiter({ limit: 5, windowMs: 3_600_000, globalLimit: 300 });

const clean = (v: FormDataEntryValue | null, max = 200) => String(v ?? "").trim().slice(0, max);
const cleanSrc = (v: FormDataEntryValue | null) => String(v ?? "").toLowerCase().replace(/[^a-z0-9._:/-]/g, "").slice(0, 80) || null;

async function issueToken(learnerId: string, purpose: "verify_email" | "reset_password") {
  const secret = newSecret();
  await prisma.academyAuthToken.updateMany({ where: { learnerId, purpose, usedAt: null }, data: { usedAt: new Date() } });
  await prisma.academyAuthToken.create({ data: { learnerId, purpose, tokenHash: hashToken(secret), expiresAt: new Date(Date.now() + (purpose === "verify_email" ? VERIFY_MS : RESET_MS)) } });
  return secret;
}

export async function sendVerification(learner: { id: string; email: string; name: string; locale: string }) {
  const l = academyLocale(learner.locale);
  const c = AUTH_COPY[l].mail;
  const url = absoluteUrl(academyPath(l, `/academy/verify-email/${await issueToken(learner.id, "verify_email")}`));
  await sendAcademyMail({ to: learner.email, subject: c.verifySubject, text: fill(c.verifyBody, { name: learner.name.split(" ")[0] || learner.name, url }) });
}

export async function signup(_prev: AuthState, fd: FormData): Promise<AuthState> {
  if (!(await getAcademySettings()).enabled && !(await isAdmin())) return { error: "unavailable" };
  if (clean(fd.get("website"))) return { ok: true }; // honeypot
  if (!signupLimit.check(await senderIp()).ok) return { error: "rate_limited" };
  const name = clean(fd.get("name"), 120);
  const email = clean(fd.get("email"), 190).toLowerCase();
  const password = String(fd.get("password") ?? "");
  const locale = academyLocale(clean(fd.get("locale"), 8));
  if (name.length < 2) return { error: "invalid_input" };
  if (!EMAIL_RE.test(email)) return { error: "invalid_email" };
  const problem = usingSupabaseAuth() ? supabasePasswordProblem(password) : passwordProblem(password);
  if (problem) return { error: problem };
  if (fd.get("terms") !== "on") return { error: "consent" };

  if (usingSupabaseAuth()) {
    const sent = await signUpWithSupabase({ email, password, name, locale, area: "academy", newsletter: fd.get("newsletter") === "on" });
    return sent ? { ok: true, message: AUTH_COPY[locale].verify.sent } : { error: "generic" };
  }
  if (usingAppPostgres()) return { error: "unavailable" };
  const existing = await prisma.academyLearner.findUnique({ where: { email }, select: { id: true } });
  if (existing) return { error: "exists" };
  const learner = await prisma.academyLearner.create({
    data: { email, name, locale, passwordHash: hashPassword(password), newsletterOptIn: fd.get("newsletter") === "on", src: cleanSrc(fd.get("src")) },
  });
  await sendVerification(learner).catch((e) => console.error("academy verify mail failed", e instanceof Error ? e.message : e));
  await startSession(learner.id);
  redirect(academyPath(locale, "/academy/me?welcome=1"));
}

export async function login(_prev: AuthState, fd: FormData): Promise<AuthState> {
  if (!(await getAcademySettings()).enabled && !(await isAdmin())) return { error: "unavailable" };
  if (!loginLimit.check(await senderIp()).ok) return { error: "rate_limited" };
  const email = clean(fd.get("email"), 190).toLowerCase();
  const password = String(fd.get("password") ?? "");
  const locale = academyLocale(clean(fd.get("locale"), 8));
  if (usingSupabaseAuth()) {
    const account = await loginWithSupabase(email, password, locale, "academy");
    if (!account) return { error: "bad_login" };
    redirect(academyPath(academyLocale(account.locale), "/academy/me"));
  }
  const learner = EMAIL_RE.test(email) ? await prisma.academyLearner.findUnique({ where: { email } }) : null;
  if (learner?.lockedUntil && learner.lockedUntil.getTime() > Date.now()) return { error: "locked" };
  // verifyPassword always does the work, so an unknown e-mail takes as long as a wrong password.
  const ok = verifyPassword(password, learner?.deletedAt ? null : learner?.passwordHash);
  if (!learner || learner.deletedAt || !ok) {
    if (learner && !learner.deletedAt) {
      const fails = learner.failedLogins + 1;
      await prisma.academyLearner.update({ where: { id: learner.id }, data: fails >= MAX_FAILS ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } : { failedLogins: fails } });
    }
    return { error: "bad_login" };
  }
  const account = await resolveSessionLearner(learner);
  if (!account) return { error: "bad_login" };
  await prisma.academyLearner.update({ where: { id: learner.id }, data: { failedLogins: 0, lockedUntil: null } });
  await startSession(learner.id);
  redirect(academyPath(academyLocale(account.locale ?? locale), "/academy/me"));
}

export async function logout() {
  const l = await getLearner();
  await endSession();
  redirect(academyPath(academyLocale(l?.locale), "/academy"));
}

export async function forgotPassword(_prev: AuthState, fd: FormData): Promise<AuthState> {
  if (!forgotLimit.check(await senderIp()).ok) return { error: "rate_limited" };
  const email = clean(fd.get("email"), 190).toLowerCase();
  const locale = academyLocale(clean(fd.get("locale"), 8));
  if (usingSupabaseAuth()) {
    await requestSupabaseRecovery(email, locale, "academy");
    return { ok: true, message: AUTH_COPY[locale].forgot.sent };
  }
  const learner = EMAIL_RE.test(email) ? await prisma.academyLearner.findUnique({ where: { email } }) : null;
  if (learner && !learner.deletedAt) {
    const l = academyLocale(learner.locale);
    const c = AUTH_COPY[l].mail;
    const url = absoluteUrl(academyPath(l, `/academy/reset/${await issueToken(learner.id, "reset_password")}`));
    await sendAcademyMail({ to: learner.email, subject: c.resetSubject, text: fill(c.resetBody, { name: learner.name.split(" ")[0] || learner.name, url }) }).catch((e) => console.error("academy reset mail failed", e instanceof Error ? e.message : e));
  }
  // Same answer whether or not the account exists.
  return { ok: true, message: AUTH_COPY[locale].forgot.sent };
}

export async function resetPassword(token: string, _prev: AuthState, fd: FormData): Promise<AuthState> {
  const password = String(fd.get("password") ?? "");
  const problem = usingSupabaseAuth() ? supabasePasswordProblem(password) : passwordProblem(password);
  if (problem) return { error: problem };
  if (usingSupabaseAuth()) {
    const account = token === "auth" && await finishSupabaseRecovery(password);
    if (!account) return { error: "invalid_input" };
    redirect(academyPath(academyLocale(account.locale), "/academy/login?reset=1"));
  }
  if (!/^[a-f0-9]{64}$/.test(token)) return { error: "invalid_input" };
  const t = await prisma.academyAuthToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { learner: true } });
  if (!t || t.purpose !== "reset_password" || t.usedAt || t.expiresAt.getTime() < Date.now() || t.learner.deletedAt) return { error: "invalid_input" };
  await prisma.$transaction([
    prisma.academyAuthToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    prisma.academyLearner.update({ where: { id: t.learnerId }, data: { passwordHash: hashPassword(password), failedLogins: 0, lockedUntil: null, emailVerifiedAt: t.learner.emailVerifiedAt ?? new Date() } }),
  ]);
  await revokeAllSessions(t.learnerId); // every device must log in again with the new password
  redirect(academyPath(academyLocale(t.learner.locale), "/academy/login?reset=1"));
}

/** Confirms an e-mail from the link. Returns whether it worked (the page shows the result). */
export async function confirmEmail(token: string): Promise<boolean> {
  if (usingSupabaseAuth() || !/^[a-f0-9]{64}$/.test(token)) return false;
  const t = await prisma.academyAuthToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!t || t.purpose !== "verify_email" || t.usedAt || t.expiresAt.getTime() < Date.now()) return false;
  await prisma.$transaction([
    prisma.academyAuthToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    prisma.academyLearner.update({ where: { id: t.learnerId }, data: { emailVerifiedAt: new Date() } }),
  ]);
  return true;
}

export async function resendVerification(): Promise<AuthState> {
  const l = await getLearner();
  if (!l || l.emailVerifiedAt) return { ok: true };
  if (!forgotLimit.check(`v:${l.id}`).ok) return { error: "rate_limited" };
  await sendVerification(l).catch((e) => console.error("academy verify mail failed", e instanceof Error ? e.message : e));
  return { ok: true, message: AUTH_COPY[academyLocale(l.locale)].verify.sent };
}

/** Deletes the account the way the spec says: anonymise the person, keep what accounts and invoices need, keep issued certificates valid without a name. */
export async function deleteAccount(): Promise<void> {
  const l = await getLearner();
  if (!l) return;
  if (usingSupabaseAuth()) {
    await deleteMyAccount(l.email);
    return;
  }
  if (usingAppPostgres()) return;
  await prisma.$transaction(async (tx) => {
    const result = await tx.academyLearner.updateMany({
      where: { id: l.id, deletedAt: null },
      data: { email: `deleted-${l.id}@deleted.invalid`, name: "", passwordHash: null, deletedAt: new Date(), newsletterOptIn: false, src: null },
    });
    if (!result.count) return;
    await deleteAccountSupport(tx, l.id);
    await deleteAccountInvitations(tx, l);
    await tx.academyCertificate.updateMany({ where: { learnerId: l.id }, data: { displayName: null } });
    await tx.academyAuthToken.deleteMany({ where: { learnerId: l.id } });
    await tx.academyAttempt.updateMany({ where: { learnerId: l.id }, data: { answers: null } });
  }, { timeout: 20_000 });
  await revokeAllSessions(l.id);
  await endSession();
  redirect(academyPath(academyLocale(l.locale), "/academy"));
}

async function isAdmin() {
  try {
    const { auth } = await import("@/auth");
    return !!(await auth())?.user;
  } catch {
    return false;
  }
}
