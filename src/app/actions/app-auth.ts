"use server";

import { isSupportPilotIntakeOpen, lockSupportPilotIntake } from "@/lib/app/settings";
import { entrySlug } from "@/lib/app/preparation";
import { redirect } from "next/navigation";
import { finishSupabaseRecovery, loginWithSupabase, requestSupabaseRecovery, signUpWithSupabase, supabasePasswordProblem, usingSupabaseAuth } from "@/lib/app/supabase-auth";
import { usingAppPostgres } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";
import { createRateLimiter } from "@/lib/rate-limit";
import { hashPassword, hashToken, newSecret, passwordProblem, verifyPassword } from "@/lib/academy/crypto";
import { endSession, getLearner, resolveSessionLearner, revokeAllSessions, senderIp, startSession } from "@/lib/academy/session";
import { appVisible } from "@/lib/app/gate";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { safeNext } from "@/lib/app/auth-helpers";
import { sendTransactional } from "@/lib/mail/transactional";
import { renderAppEmail } from "@/lib/mail/layout";
import { clearAppHint, setAppHint } from "@/lib/app/hint-cookie";
import { importSavedJobs } from "@/lib/app/saved-import";

/**
 * Sign-in for the SOJI App (APP-030). Same account, password rules, lockout and session as the Academy
 * (src/app/actions/academy-auth.ts); the differences are the gate (app_enabled), where people land, and the e-mails
 * (transactional provider, links to /app/...). Keep the two files' security rules in step.
 */
/** `values` lets the form show again what the person typed after an error (QA B-06); never the password. */
export type AppAuthState = { error?: string; ok?: boolean; message?: string; values?: { name?: string; email?: string; terms?: boolean } };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;
const VERIFY_MS = 24 * 3_600_000;
const RESET_MS = 3_600_000;

const signupLimit = createRateLimiter({ limit: 5, windowMs: 3_600_000, globalLimit: 300 });
const loginLimit = createRateLimiter({ limit: 20, windowMs: 15 * 60_000, globalLimit: 3000 });
const forgotLimit = createRateLimiter({ limit: 5, windowMs: 3_600_000, globalLimit: 300 });

const clean = (v: FormDataEntryValue | null, max = 200) => String(v ?? "").trim().slice(0, max);
const firstName = (n: string) => n.split(" ")[0] || n;

async function issueToken(learnerId: string, purpose: "verify_email" | "reset_password") {
  const secret = newSecret();
  await prisma.academyAuthToken.updateMany({ where: { learnerId, purpose, usedAt: null }, data: { usedAt: new Date() } });
  await prisma.academyAuthToken.create({ data: { learnerId, purpose, tokenHash: hashToken(secret), expiresAt: new Date(Date.now() + (purpose === "verify_email" ? VERIFY_MS : RESET_MS)) } });
  return secret;
}

async function mail(to: string, locale: string, kind: "verify" | "reset", name: string, url: string) {
  const c = APP_AUTH_COPY[appLocale(locale)].mail;
  const { html, text } = renderAppEmail({
    locale,
    heading: kind === "verify" ? c.verifyHeading : c.resetHeading,
    body: (kind === "verify" ? c.verifyBody : c.resetBody).replace("{name}", firstName(name)),
    button: { label: kind === "verify" ? c.verifyButton : c.resetButton, href: url },
  });
  await sendTransactional({ to, subject: kind === "verify" ? c.verifySubject : c.resetSubject, html, text, tag: kind === "verify" ? "verify_email" : "reset_password", locale });
}

export async function sendAppVerification(learner: { id: string; email: string; name: string; locale: string }) {
  const l = appLocale(learner.locale);
  await mail(learner.email, l, "verify", learner.name, absoluteUrl(appPath(l, `/verify-email/${await issueToken(learner.id, "verify_email")}`)));
}

export async function appSignup(_prev: AppAuthState, fd: FormData): Promise<AppAuthState> {
  if (!(await appVisible())) return { error: "unavailable" };
  if (!(await isSupportPilotIntakeOpen())) return { error: "pilot_intake_paused" };
  if (clean(fd.get("website"))) return { ok: true }; // honeypot
  const name = clean(fd.get("name"), 120);
  const email = clean(fd.get("email"), 190).toLowerCase();
  const password = String(fd.get("password") ?? "");
  const locale = appLocale(clean(fd.get("locale"), 8));
  const entryJobSlug = entrySlug(fd.get("job"));
  const values = { name, email, terms: fd.get("terms") === "on" };
  if (name.length < 2) return { error: "invalid_input", values };
  if (!EMAIL_RE.test(email)) return { error: "invalid_email", values };
  const problem = usingSupabaseAuth() ? supabasePasswordProblem(password) : passwordProblem(password);
  if (problem) return { error: problem, values };
  if (!values.terms) return { error: "consent", values };
  // QA B-07: only well-formed attempts count against the limit, so typos do not lock people out.
  if (!signupLimit.check(await senderIp()).ok) return { error: "rate_limited", values };
  if (usingSupabaseAuth()) {
    const sent = await signUpWithSupabase({ email, password, name, locale, entryJobSlug, area: "app" });
    return sent ? { ok: true, message: (await import("@/lib/academy/copy-auth")).AUTH_COPY[locale].verify.sent } : { error: "generic", values };
  }
  if (usingAppPostgres()) return { error: "unavailable" };
  const passwordHash = hashPassword(password);
  const learner = await prisma.$transaction(async (tx) => {
    if (!(await lockSupportPilotIntake(tx))) return false;
    if (await tx.academyLearner.findUnique({ where: { email }, select: { id: true } })) return null;
    return tx.academyLearner.create({ data: { email, name, locale, passwordHash, src: "app", entryJobSlug } });
  });
  if (learner === false) return { error: "pilot_intake_paused", values };
  if (!learner) return { error: "exists", values };
  await sendAppVerification(learner);
  await startSession(learner.id);
  await setAppHint();
  redirect(appPath(locale, entryJobSlug ? "/prepare" : "/onboarding"));
}

export async function appLogin(_prev: AppAuthState, fd: FormData): Promise<AppAuthState> {
  if (!(await appVisible())) return { error: "unavailable" };
  if (!loginLimit.check(await senderIp()).ok) return { error: "rate_limited" };
  const email = clean(fd.get("email"), 190).toLowerCase();
  const password = String(fd.get("password") ?? "");
  const locale = appLocale(clean(fd.get("locale"), 8));
  if (usingSupabaseAuth()) {
    const account = await loginWithSupabase(email, password, locale, "app");
    if (!account) return { error: "bad_login", values: { email } };
    await setAppHint();
    await importSavedJobs(account).catch(() => console.error("[app] saved import failed"));
    redirect(safeNext(clean(fd.get("next"), 300)) ?? appPath(appLocale(account.locale)));
  }
  const learner = EMAIL_RE.test(email) ? await prisma.academyLearner.findUnique({ where: { email } }) : null;
  if (learner?.lockedUntil && learner.lockedUntil.getTime() > Date.now()) return { error: "locked", values: { email } };
  // verifyPassword always does the work, so an unknown e-mail takes as long as a wrong password.
  const ok = verifyPassword(password, learner?.deletedAt ? null : learner?.passwordHash);
  if (!learner || learner.deletedAt || !ok) {
    if (learner && !learner.deletedAt) {
      const fails = learner.failedLogins + 1;
      await prisma.academyLearner.update({ where: { id: learner.id }, data: fails >= MAX_FAILS ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } : { failedLogins: fails } });
    }
    return { error: "bad_login", values: { email } };
  }
  const account = await resolveSessionLearner(learner);
  if (!account) return { error: "bad_login", values: { email } };
  await prisma.academyLearner.update({ where: { id: learner.id }, data: { failedLogins: 0, lockedUntil: null } });
  await startSession(learner.id);
  await setAppHint();
  // Jobs bookmarked on the site before having an account become "Saved" applications (paid plans only; idempotent).
  await importSavedJobs(account).catch((e) => console.error("[app] saved import failed", e instanceof Error ? e.message : e));
  redirect(safeNext(clean(fd.get("next"), 300)) ?? appPath(appLocale(account.locale ?? locale)));
}

export async function appLogout() {
  const l = await getLearner();
  await endSession();
  await clearAppHint();
  redirect(appPath(appLocale(l?.locale), "/login"));
}

export async function appForgot(_prev: AppAuthState, fd: FormData): Promise<AppAuthState> {
  if (!forgotLimit.check(await senderIp()).ok) return { error: "rate_limited" };
  const email = clean(fd.get("email"), 190).toLowerCase();
  const locale = appLocale(clean(fd.get("locale"), 8));
  if (usingSupabaseAuth()) {
    await requestSupabaseRecovery(email, locale, "app");
    return { ok: true, message: (await import("@/lib/academy/copy-auth")).AUTH_COPY[locale].forgot.sent };
  }
  const learner = EMAIL_RE.test(email) ? await prisma.academyLearner.findUnique({ where: { email } }) : null;
  if (learner && !learner.deletedAt) {
    const l = appLocale(learner.locale);
    await mail(learner.email, l, "reset", learner.name, absoluteUrl(appPath(l, `/reset/${await issueToken(learner.id, "reset_password")}`)));
  }
  // Same answer whether or not the account exists.
  return { ok: true, message: (await import("@/lib/academy/copy-auth")).AUTH_COPY[locale].forgot.sent };
}

export async function appReset(token: string, _prev: AppAuthState, fd: FormData): Promise<AppAuthState> {
  const password = String(fd.get("password") ?? "");
  const problem = usingSupabaseAuth() ? supabasePasswordProblem(password) : passwordProblem(password);
  if (problem) return { error: problem };
  if (usingSupabaseAuth()) {
    const account = token === "auth" && await finishSupabaseRecovery(password);
    if (!account) return { error: "invalid_input" };
    await clearAppHint();
    redirect(`${appPath(appLocale(account.locale), "/login")}?reset=1`);
  }
  if (!/^[a-f0-9]{64}$/.test(token)) return { error: "invalid_input" };
  const t = await prisma.academyAuthToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { learner: true } });
  if (!t || t.purpose !== "reset_password" || t.usedAt || t.expiresAt.getTime() < Date.now() || t.learner.deletedAt) return { error: "invalid_input" };
  await prisma.$transaction([
    prisma.academyAuthToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    prisma.academyLearner.update({ where: { id: t.learnerId }, data: { passwordHash: hashPassword(password), failedLogins: 0, lockedUntil: null, emailVerifiedAt: t.learner.emailVerifiedAt ?? new Date() } }),
  ]);
  await revokeAllSessions(t.learnerId); // every device must sign in again with the new password
  redirect(`${appPath(appLocale(t.learner.locale), "/login")}?reset=1`);
}

/** Confirms an e-mail from the link. Returns whether it worked (the page shows the result). */
export async function appConfirmEmail(token: string): Promise<boolean> {
  if (usingSupabaseAuth() || !/^[a-f0-9]{64}$/.test(token)) return false;
  const t = await prisma.academyAuthToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!t || t.purpose !== "verify_email" || t.usedAt || t.expiresAt.getTime() < Date.now()) return false;
  await prisma.$transaction([
    prisma.academyAuthToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    prisma.academyLearner.update({ where: { id: t.learnerId }, data: { emailVerifiedAt: new Date() } }),
  ]);
  return true;
}
