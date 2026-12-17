"use server";

import { storeServerDraft } from "@/lib/app/cv-first/draft-store";
import { signupSrc } from "@/lib/app/signup-src";
import { clearInviteCookie, inviteCodeFromCookie, recordReferralSignup, signupDeviceHash } from "@/lib/app/invites/service";

import { isAppAdmissionsOpen, lockAppAdmissions } from "@/lib/app/settings";
import { entryJobRef } from "@/lib/app/preparation";
import { PLAN_INTENT_COOKIE, PLAN_INTENT_MAX_AGE, parsePlanIntent } from "@/lib/pro/plan-intent";
import { redirect } from "next/navigation";
import { finishSupabaseRecovery, loginWithSupabase, requestSupabaseRecovery, resendSignupWithSupabase, sendEmailCode, signUpWithSupabase, supabasePasswordProblem, usingSupabaseAuth, verifyEmailCode } from "@/lib/app/supabase-auth";
import { codeLanding, isOtp, nameFromEmail, normalizeOtp } from "@/lib/app/auth-otp";
import { inviteCodeFromMetadata, inviteDeviceFromMetadata } from "@/lib/app/gamification/invite-cookie";
import { usingAppPostgres } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { createRateLimiter } from "@/lib/rate-limit";
import { hashPassword, hashToken, passwordProblem, verifyPassword } from "@/lib/academy/crypto";
import { endSession, getLearner, resolveSessionLearner, revokeAllSessions, senderIp, startSession } from "@/lib/academy/session";
import { appVisible } from "@/lib/app/gate";
import { appLocale, appPath } from "@/lib/app/copy";
import { safeNext } from "@/lib/app/auth-helpers";
import { setupDone } from "@/lib/app/profile-wizard";
import { clearAppHint, setAppHint } from "@/lib/app/hint-cookie";
import { importSavedJobs } from "@/lib/app/saved-import";
import { sendAppReset, sendAppVerification } from "@/lib/app/auth-mail";
import { countLandingConversionFromRequest } from "@/lib/landing-conversion";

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

const signupLimit = createRateLimiter({ limit: 5, windowMs: 3_600_000, globalLimit: 300 });
const loginLimit = createRateLimiter({ limit: 20, windowMs: 15 * 60_000, globalLimit: 3000 });
const forgotLimit = createRateLimiter({ limit: 5, windowMs: 3_600_000, globalLimit: 300 });
const resendLimit = createRateLimiter({ limit: 4, windowMs: 3_600_000, globalLimit: 600 });
// Code sign-in (2026-12-13): sends per sender (sign-in and sign-up share it), checks per sender+address (6 digits).
const codeLimit = createRateLimiter({ limit: 10, windowMs: 3_600_000, globalLimit: 1000 });
const verifyLimit = createRateLimiter({ limit: 10, windowMs: 15 * 60_000, globalLimit: 3000 });

const clean = (v: FormDataEntryValue | null, max = 200) => String(v ?? "").trim().slice(0, max);

export async function appSignup(_prev: AppAuthState, fd: FormData): Promise<AppAuthState> {
  if (!(await appVisible())) return { error: "unavailable" };
  if (!(await isAppAdmissionsOpen())) return { error: "pilot_intake_paused" };
  if (clean(fd.get("website"))) return { ok: true }; // honeypot
  const name = clean(fd.get("name"), 120);
  const email = clean(fd.get("email"), 190).toLowerCase();
  const password = String(fd.get("password") ?? "");
  const locale = appLocale(clean(fd.get("locale"), 8));
  const entryJobSlug = entryJobRef(fd.get("job"));
  const values = { name, email, terms: fd.get("terms") === "on" };
  if (name.length < 2) return { error: "invalid_input", values };
  if (!EMAIL_RE.test(email)) return { error: "invalid_email", values };
  const problem = usingSupabaseAuth() ? supabasePasswordProblem(password) : passwordProblem(password);
  if (problem) return { error: problem, values };
  if (!values.terms) return { error: "consent", values };
  // QA B-07: only well-formed attempts count against the limit, so typos do not lock people out.
  if (!signupLimit.check(await senderIp()).ok) return { error: "rate_limited", values };
  await keepPlanIntent(fd.get("plan"));
  if (usingSupabaseAuth()) {
    // F2R2-M2: the invite goes into the pending account's metadata (read again when the e-mail is confirmed, on any device),
    // with the form's device id as its HMAC only (invite device fix 2026-12-07: same hash as the legacy path below).
    const ref = clean(fd.get("ref"), 16) || (await inviteCodeFromCookie());
    const deviceHash = ref ? signupDeviceHash(fd.get("dev")) : null;
    // CV-first wizard with a password (Pedro 17/12): its draft waits on the server for the link, on any device (7 days).
    const src = signupSrc(fd.get("src"));
    if (src === "cv-first" && typeof fd.get("cvDraft") === "string") {
      await storeServerDraft(email, String(fd.get("cvDraft")), signupDeviceHash(fd.get("dev")), new Date()).catch(() => false);
    }
    const sent = await signUpWithSupabase({ email, password, name, locale, entryJobSlug, signupSrc: src, area: "app", ref, deviceHash });
    if (sent) await countLandingConversionFromRequest("app_signup");
    return sent ? { ok: true, message: (await import("@/lib/academy/copy-auth")).AUTH_COPY[locale].verify.sent, values: { email } } : { error: "generic", values };
  }
  if (usingAppPostgres()) return { error: "unavailable" };
  const passwordHash = hashPassword(password);
  const learner = await prisma.$transaction(async (tx) => {
    if (!(await lockAppAdmissions(tx))) return false;
    if (await tx.academyLearner.findUnique({ where: { email }, select: { id: true } })) return null;
    return tx.academyLearner.create({ data: { email, name, locale, passwordHash, src: "app", entryJobSlug, signupSrc: signupSrc(fd.get("src")) } });
  });
  if (learner === false) return { error: "pilot_intake_paused", values };
  if (!learner) return { error: "exists", values };
  // Invites (APP-554 phase 2 backend, spec 2026-12-07) · account created from an invite (`?ref=`): linked to the inviter with hashed signals only.
  if (await recordReferralSignup(learner.id, clean(fd.get("ref"), 16) || (await inviteCodeFromCookie()), { ip: await senderIp(), device: clean(fd.get("dev"), 64) || null }).catch(() => false)) await clearInviteCookie();
  await sendAppVerification(learner);
  await countLandingConversionFromRequest("app_signup");
  await startSession(learner.id);
  await setAppHint();
  redirect(appPath(locale, entryJobSlug ? "/prepare" : "/onboarding"));
}

/**
 * Funnel audit F0.4: "Send the link again" on the check-your-email screen. Same answer whether or not the address has an
 * account (no account probing); limited per sender+address and globally.
 */
export async function appResendConfirmation(emailRaw: string, localeRaw: string): Promise<{ ok: boolean; wait?: boolean }> {
  if (!(await appVisible())) return { ok: false };
  const email = clean(emailRaw, 190).toLowerCase();
  if (!EMAIL_RE.test(email) || !usingSupabaseAuth()) return { ok: false };
  if (!resendLimit.check(`${await senderIp()}|${email}`).ok) return { ok: false, wait: true };
  await resendSignupWithSupabase(email, appLocale(clean(localeRaw, 8)), "app").catch(() => false);
  return { ok: true };
}

/**
 * Sign-in by e-mail code (Pedro 2026-12-13): one form, two steps. `intent=send|resend` asks Supabase for a code (and
 * creates the account for a new address while sign-ups are open); `intent=verify` checks it and lands like the e-mail
 * callback (invite attribution, App hint, saved jobs, /prepare or /onboarding for a new account). Same gate, honeypot and
 * per-sender limits as sign-up; sends are also limited per sender+address, checks per sender+address.
 * Terms: the footer line ("By continuing, you accept the Terms…") is shown next to the button; the form posts
 * `terms=notice` with it and the server refuses a send without it (same gate as the sign-up checkbox), and the time is
 * kept on the new Auth user (`termsAt`).
 */
export type AppCodeState = AppAuthState & { step?: "email" | "code"; sentAt?: number };

export async function appCodeAuth(prev: AppCodeState, fd: FormData): Promise<AppCodeState> {
  if (!(await appVisible())) return { error: "unavailable" };
  if (!usingSupabaseAuth()) return { error: "unavailable" };
  const intent = clean(fd.get("intent"), 10);
  const email = clean(fd.get("email"), 190).toLowerCase();
  if (clean(fd.get("website"))) return { ok: true, values: { email }, step: "code", sentAt: Date.now() }; // honeypot: looks sent
  const locale = appLocale(clean(fd.get("locale"), 8));
  const values = { email };
  if (!EMAIL_RE.test(email)) return { error: "invalid_email", values, step: "email" };
  const ip = await senderIp();

  if (intent === "verify") {
    const code = normalizeOtp(fd.get("code"));
    if (!isOtp(code)) return { error: "bad_code", values, step: "code", sentAt: prev.sentAt };
    if (!verifyLimit.check(`${ip}|${email}`).ok) return { error: "rate_limited", values, step: "code", sentAt: prev.sentAt };
    const started = Date.now();
    const done = await verifyEmailCode(email, code, locale, "app");
    if (!done) return { error: "bad_code", values, step: "code", sentAt: prev.sentAt };
    const { account, metadata } = done;
    // New = created by this check (a minute of slack for clocks): count the sign-up, attribute the invite.
    const isNew = account.createdAt.getTime() >= started - 60_000;
    if (isNew) {
      await countLandingConversionFromRequest("app_signup");
      const ref = (await inviteCodeFromCookie()) ?? inviteCodeFromMetadata(metadata);
      const attributed = await recordReferralSignup(account.id, ref, { ip, device: null, deviceHash: inviteDeviceFromMetadata(metadata) }).catch(() => false);
      if (attributed) await clearInviteCookie();
    }
    await setAppHint();
    await importSavedJobs(account).catch(() => console.error("[app] saved import failed"));
    const l = appLocale(account.locale ?? locale);
    redirect(codeLanding({
      next: safeNext(clean(fd.get("next"), 300)),
      isNew,
      entryJobSlug: account.entryJobSlug ?? null,
      setupDone: setupDone(account),
      home: appPath(l),
      onboarding: appPath(l, "/onboarding"),
      prepare: appPath(l, "/prepare"),
      cvFirst: fd.get("src") === "cv-first" ? appPath(l, "/start/finish") : null,
    }));
  }

  // send / resend
  if (fd.get("terms") !== "notice") return { error: "consent", values, step: "email" };
  if (!codeLimit.check(ip).ok || !resendLimit.check(`${ip}|${email}`).ok) return { error: "rate_limited", values, step: intent === "resend" ? "code" : "email", sentAt: prev.sentAt };
  await keepPlanIntent(fd.get("plan"));
  const ref = clean(fd.get("ref"), 16) || (await inviteCodeFromCookie());
  const sent = await sendEmailCode({
    email,
    locale,
    area: "app",
    create: await isAppAdmissionsOpen(),
    // CV-first wizard: the name read from the CV, as the person confirmed it (else from the address, as before).
    name: clean(fd.get("name"), 80).replace(/[<>]/g, "") || nameFromEmail(email),
    entryJobSlug: entryJobRef(fd.get("job")),
    signupSrc: signupSrc(fd.get("src")),
    ref,
    deviceHash: ref ? signupDeviceHash(fd.get("dev")) : null,
    termsAt: new Date().toISOString(),
  }).catch(() => false);
  if (sent === "rate_limited") return { error: "rate_limited", values, step: intent === "resend" ? "code" : "email", sentAt: prev.sentAt };
  if (!sent) return { error: "generic", values, step: intent === "resend" ? "code" : "email", sentAt: prev.sentAt };
  return { ok: true, values, step: "code", sentAt: Date.now() };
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
    redirect(safeNext(clean(fd.get("next"), 300)) ?? afterLogin(account, locale));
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
  redirect(safeNext(clean(fd.get("next"), 300)) ?? afterLogin(account, locale));
}

/** Where a sign-in lands without `next`: the setup wizard until it is finished (or the job being prepared), then Today. */
function afterLogin(a: { locale?: string | null; entryJobSlug?: string | null; onboardingStep: number; wizardStep?: number | null; wizardAt?: string | null }, fallback: string) {
  const l = appLocale(a.locale ?? fallback);
  return setupDone(a) ? appPath(l) : appPath(l, a.entryJobSlug ? "/prepare" : "/onboarding");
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
    await sendAppReset(learner);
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

/** /pro v3: the plan picked on the price cards, kept for the Plan page (src/lib/pro/plan-intent.ts). */
async function keepPlanIntent(v: FormDataEntryValue | null) {
  const plan = parsePlanIntent(v);
  if (!plan) return;
  const { cookies } = await import("next/headers");
  (await cookies()).set(PLAN_INTENT_COOKIE, plan, { path: "/", maxAge: PLAN_INTENT_MAX_AGE, sameSite: "lax", secure: process.env.NODE_ENV === "production", httpOnly: true });
}
