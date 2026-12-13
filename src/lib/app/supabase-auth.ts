import { signupSrc } from "@/lib/app/signup-src";
import { isAppAdmissionsOpen } from "./settings";
import { pendingInviteMetadata } from "@/lib/app/gamification/invite-cookie";
import { entryJobRef } from "./preparation";
import { cache } from "react";
import { passwordProblem, verifyPassword } from "@/lib/academy/crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Session, User } from "@supabase/supabase-js";
import { lockAppAccount, usingAppPostgres } from "@/lib/app/db";
import { requireAppOrigin, requireSupabaseOrigin, supabaseUrl } from "@/lib/supabase/env";
import { SITE_URL } from "@/lib/site";
import { supabaseServer } from "@/lib/supabase/server";
import { sdb } from "@/lib/supabase-db";

type Locale = "en" | "pt" | "es";
type Area = "app" | "academy";
export type AuthFlow = "signup" | "recovery" | "oauth";
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SESSION_MS = 90 * 86_400_000;
const RECOVERY_MS = 3_600_000;

export const usingSupabaseAuth = () => process.env.APP_SUPABASE_AUTH === "1" && usingAppPostgres();

export function supabasePasswordProblem(password: string) {
  return passwordProblem(password) ?? (Buffer.byteLength(password, "utf8") > 72 ? "too_long" : null);
}

export function authAreaPath(locale: string, area: Area, suffix = "") {
  return `${locale === "pt" || locale === "es" ? `/${locale}` : ""}/${area}${suffix}`;
}

/** Where Supabase sends people back. Production defaults to the site itself; an explicit APP_AUTH_ORIGIN is only for local runs. */
export function authOrigin(env: NodeJS.ProcessEnv = process.env) {
  const fallback = env.NODE_ENV === "production" ? SITE_URL : "http://localhost:3000";
  return requireAppOrigin(env.APP_AUTH_ORIGIN || fallback, SITE_URL);
}

export function authCallbackUrl(flow: AuthFlow, locale: string, area: Area, next?: string) {
  const target = new URL("/auth/callback", authOrigin());
  target.search = new URLSearchParams({ flow, locale, area, ...(next && { next }) }).toString();
  return target.toString();
}

export function availableSocialProviders(): ("google" | "apple")[] {
  if (!usingSupabaseAuth()) return [];
  return [
    ...(process.env.AUTH_GOOGLE_ENABLED === "1" ? ["google" as const] : []),
    ...(process.env.AUTH_APPLE_ENABLED === "1" ? ["apple" as const] : []),
  ];
}

export async function startSocialAuth(provider: "google" | "apple", locale: Locale, area: Area, next?: string) {
  const client = await supabaseServer();
  const { data, error } = await client.auth.signInWithOAuth({
    provider,
    options: { redirectTo: authCallbackUrl("oauth", locale, area, next), skipBrowserRedirect: true },
  });
  if (error || !data.url || new URL(data.url).origin !== requireSupabaseOrigin(supabaseUrl())) return null;
  return data.url;
}

/** Only call with a user returned by a successful Auth request. */
export async function resolveAccount(user: User, fallbackLocale: Locale, area: Area) {
  const email = user.email?.trim().toLowerCase();
  if (user.is_anonymous || !UUID.test(user.id) || !email || email.length > 190 || !EMAIL.test(email) || !user.email_confirmed_at) return null;
  const confirmedAt = new Date(user.email_confirmed_at);
  if (Number.isNaN(confirmedAt.getTime())) return null;

  return sdb().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`soji_auth:${email}`}))`;
    const linked = await tx.academyLearner.findUnique({ where: { authUserId: user.id } });
    if (linked) {
      if (linked.deletedAt) return null;
      if (linked.emailVerifiedAt || linked.email.trim().toLowerCase() !== email) return linked;
      // A migrated identity can confirm its existing address after it was already linked.
      await tx.academyLearner.updateMany({
        where: { id: linked.id, authUserId: user.id, email, deletedAt: null, emailVerifiedAt: null },
        data: { emailVerifiedAt: confirmedAt },
      });
      const refreshed = await tx.academyLearner.findUnique({ where: { id: linked.id } });
      return refreshed?.deletedAt ? null : refreshed;
    }
    const existing = await tx.academyLearner.findUnique({ where: { email } });
    if (existing) {
      if (existing.deletedAt || existing.authUserId) return null;
      const claimed = await tx.academyLearner.updateMany({
        where: { id: existing.id, deletedAt: null, authUserId: null },
        data: { authUserId: user.id, emailVerifiedAt: existing.emailVerifiedAt ?? confirmedAt },
      });
      return claimed.count ? tx.academyLearner.findUnique({ where: { id: existing.id } }) : null;
    }
    if (area === "app" && !(await isAppAdmissionsOpen())) return null;
    const metadata = user.user_metadata;
    const name = (typeof metadata.name === "string" ? metadata.name.trim().slice(0, 120) : "") || email.split("@")[0];
    const locale = metadata.locale === "en" || metadata.locale === "es" || metadata.locale === "pt" ? metadata.locale : fallbackLocale;
    return tx.academyLearner.create({
      data: { email, name, locale, src: area, entryJobSlug: area === "app" ? entryJobRef(metadata.entryJobSlug) : null, signupSrc: area === "app" ? signupSrc(metadata.signupSrc) : null, authUserId: user.id, emailVerifiedAt: confirmedAt, newsletterOptIn: metadata.newsletter === true },
    });
  });
}

/** The caller must first validate the access token with Auth or receive it directly from Auth. */
function sessionId(session: Session, expectedUser: string) {
  try {
    const claims = JSON.parse(Buffer.from(session.access_token.split(".")[1], "base64url").toString());
    return claims.sub === expectedUser && typeof claims.session_id === "string" && UUID.test(claims.session_id)
      ? claims.session_id as string
      : null;
  } catch {
    return null;
  }
}

export async function acceptAuthSession(session: Session, locale: Locale, area: Area, recovery = false) {
  const id = sessionId(session, session.user.id);
  if (!id) return null;
  const account = await resolveAccount(session.user, locale, area);
  if (!account) return null;
  return sdb().$transaction(async (tx) => {
    const [owner] = await lockAppAccount(tx, account.id);
    if (!owner || owner.deletedAt) return null;
    const now = Date.now();
    await tx.appAuthSession.deleteMany({ where: { accountId: account.id, OR: [
      { createdAt: { lt: new Date(now - SESSION_MS) } },
      { recovery: true, createdAt: { lt: new Date(now - RECOVERY_MS) } },
    ] } });
    const providerSession = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM auth.sessions WHERE id = ${id}::uuid AND user_id = ${session.user.id}::uuid
    `;
    if (!providerSession.length) return null;
    await tx.appAuthSession.upsert({
      where: { id },
      create: { id, accountId: account.id, recovery, createdAt: new Date(now) },
      update: {},
    });
    const older = await tx.appAuthSession.findMany({
      where: { accountId: account.id, recovery, id: { not: id } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: 1,
      select: { id: true },
    });
    const expiredIds = older.map((s) => s.id);
    if (expiredIds.length) {
      await tx.$executeRaw`
        DELETE FROM auth.sessions WHERE user_id = ${session.user.id}::uuid
          AND id = ANY(string_to_array(${expiredIds.join(",")}, ',')::uuid[])
      `;
      await tx.appAuthSession.deleteMany({ where: { id: { in: expiredIds } } });
    }
    return account;
  });
}

async function readAuthSession(recovery: boolean) {
  const client = await supabaseServer();
  // Use the cookie token only as the credential sent to getUser. Validate that same token before reading its session id.
  const { data: { session } } = await client.auth.getSession();
  if (!session) return null;
  const { data: { user }, error } = await client.auth.getUser(session.access_token);
  if (error || !user?.email_confirmed_at) return null;
  const id = sessionId(session, user.id);
  if (!id) return null;
  const registered = await sdb().appAuthSession.findFirst({
    where: { id, recovery, createdAt: { gte: new Date(Date.now() - (recovery ? RECOVERY_MS : SESSION_MS)) }, account: { authUserId: user.id, deletedAt: null } },
    include: { account: true },
  });
  return registered ? { registered, client } : null;
}

export const hasSupabaseRecovery = async () => !!await readAuthSession(true);

export const getSupabaseLearner = cache(async () => (await readAuthSession(false))?.registered.account ?? null);

export async function signUpWithSupabase(input: {
  email: string; password: string; name: string; locale: Locale; area: Area; newsletter?: boolean; entryJobSlug?: string | null;
  /** Funnel audit 2026-12-11 · `?src=` slug of the sign-up page, kept with the pending account. */
  signupSrc?: string | null;
  /** APP-554 F2R2-M2 · invite code kept on the pending account, so confirming on another device still attributes it. */
  ref?: string | null;
  /** Invite device fix 2026-12-07 · the friend's hashed device id (never the raw id), kept with `ref` for the same-device check. */
  deviceHash?: string | null;
}) {
  const client = await supabaseServer();
  const { email, password, name, locale, area, newsletter } = input;
  const { data, error } = await client.auth.signUp({
    email, password, options: { data: { ...(input.entryJobSlug && { entryJobSlug: input.entryJobSlug }), ...(input.signupSrc && { signupSrc: input.signupSrc }), ...pendingInviteMetadata(input.ref, input.deviceHash), name, locale, newsletter: !!newsletter }, emailRedirectTo: authCallbackUrl("signup", locale, area) },
  });
  // The local stack must be configured to confirm email. Do not keep a session from an immediate signup.
  if (data.session) await client.auth.signOut({ scope: "local" });
  return !error || error.code === "user_already_exists" || error.code === "email_exists";
}

/**
 * Sign-in by e-mail code (Pedro 2026-12-13): one e-mail with a 6-digit code (and the link, which goes through the
 * callback as before). `create` lets Supabase create the account for a new address, with the same metadata as
 * `signUpWithSupabase` (read only when the account is created). The e-mail templates "Confirm signup" and "Magic link"
 * must print `{{ .Token }}`. True unless Supabase refuses for a reason other than "no such user / sign-ups closed"
 * (those answer the same as a success, so the form never tells whether an address has an account).
 */
export async function sendEmailCode(input: {
  email: string; locale: Locale; area: Area; create: boolean; name?: string | null; entryJobSlug?: string | null;
  signupSrc?: string | null; ref?: string | null; deviceHash?: string | null; termsAt?: string;
}) {
  if (!EMAIL.test(input.email)) return false;
  const client = await supabaseServer();
  const { error } = await client.auth.signInWithOtp({
    email: input.email,
    options: {
      shouldCreateUser: input.create,
      emailRedirectTo: authCallbackUrl("signup", input.locale, input.area),
      data: {
        ...(input.entryJobSlug && { entryJobSlug: input.entryJobSlug }),
        ...(input.signupSrc && { signupSrc: input.signupSrc }),
        ...pendingInviteMetadata(input.ref, input.deviceHash),
        ...(input.name && { name: input.name }),
        ...(input.termsAt && { termsAt: input.termsAt }),
        locale: input.locale,
        newsletter: false,
      },
    },
  });
  if (!error) return true;
  if (error.status === 429 || error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") return "rate_limited" as const;
  // Unknown address with sign-ups closed: same answer as a sent code (no account probing).
  return error.code === "otp_disabled" || error.code === "signup_disabled" || error.code === "user_not_found";
}

/**
 * Checks the 6-digit code and opens the session (cookies through the server client), then registers it exactly like the
 * callback (`acceptAuthSession`). Returns the account and the Auth user's metadata (invite code, device hash), or null.
 */
export async function verifyEmailCode(email: string, token: string, locale: Locale, area: Area) {
  if (!EMAIL.test(email) || !/^\d{6}$/.test(token)) return null;
  const client = await supabaseServer();
  const { data, error } = await client.auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.session) return null;
  const account = await acceptAuthSession(data.session, locale, area);
  if (!account) {
    await client.auth.signOut({ scope: "local" });
    return null;
  }
  return { account, metadata: data.session.user.user_metadata as Record<string, unknown> };
}

/** Funnel audit F0.4: sends the signup confirmation link again (same redirect as the first one). True unless Supabase refuses. */
export async function resendSignupWithSupabase(email: string, locale: Locale, area: Area) {
  if (!EMAIL.test(email)) return false;
  const client = await supabaseServer();
  const { error } = await client.auth.resend({ type: "signup", email, options: { emailRedirectTo: authCallbackUrl("signup", locale, area) } });
  return !error;
}

/**
 * Cutover option B. A migrated account keeps its MySQL scrypt hash in LegacyCredential until its first login.
 * When Supabase rejects the password, check that hash once; on a match set the password in Supabase Auth,
 * drop the hash and sign in normally. Every call does one scrypt run, so timing does not reveal which
 * addresses still hold a legacy credential. Returns true when Supabase now holds the password.
 */
export async function adoptLegacyPassword(email: string, password: string) {
  const row = await sdb().academyLearner.findFirst({
    where: { email, deletedAt: null }, select: { id: true, authUserId: true, emailVerifiedAt: true, name: true, locale: true, legacyCredential: true },
  });
  const legacy = row?.legacyCredential?.passwordHash;
  if (!verifyPassword(password, legacy) || !row) return false;
  const admin = supabaseAdmin().auth.admin;
  if (row.authUserId) {
    const { error } = await admin.updateUserById(row.authUserId, { password });
    if (error) return false;
  } else {
    const { data, error } = await admin.createUser({
      email, password, email_confirm: !!row.emailVerifiedAt,
      user_metadata: { name: row.name, locale: row.locale }, app_metadata: { soji_migration_account_id: row.id },
    });
    if (error || !data.user) return false;
    const linked = await sdb().academyLearner.updateMany({ where: { id: row.id, authUserId: null, deletedAt: null }, data: { authUserId: data.user.id } });
    if (!linked.count) {
      await admin.deleteUser(data.user.id).catch(() => {});
      return false;
    }
  }
  // Only after Supabase holds the password: a failure above leaves the legacy hash for the next attempt.
  await sdb().legacyCredential.deleteMany({ where: { accountId: row.id } });
  return true;
}

export async function loginWithSupabase(email: string, password: string, locale: Locale, area: Area) {
  if (!EMAIL.test(email) || !password || Buffer.byteLength(password, "utf8") > 72) return null;
  const client = await supabaseServer();
  let { data, error } = await client.auth.signInWithPassword({ email, password });
  if ((error || !data.session) && await adoptLegacyPassword(email, password)) {
    ({ data, error } = await client.auth.signInWithPassword({ email, password }));
  }
  if (error || !data.session) return null;
  const account = await acceptAuthSession(data.session, locale, area);
  if (!account) await client.auth.signOut({ scope: "local" });
  return account;
}

export async function requestSupabaseRecovery(email: string, locale: Locale, area: Area) {
  if (!EMAIL.test(email)) return;
  const client = await supabaseServer();
  await client.auth.resetPasswordForEmail(email, { redirectTo: authCallbackUrl("recovery", locale, area) });
}

export async function finishSupabaseRecovery(password: string) {
  const active = await readAuthSession(true);
  if (!active) return null;
  const { client, registered } = active;
  const { error } = await client.auth.updateUser({ password });
  if (error) return null;
  await revokeSupabaseSessions(registered.accountId);
  await client.auth.signOut({ scope: "global" });
  return registered.account;
}

export async function revokeSupabaseSessions(accountId: string) {
  return sdb().$transaction(async (tx) => {
    await lockAppAccount(tx, accountId);
    return tx.appAuthSession.deleteMany({ where: { accountId } });
  });
}

export async function endSupabaseSession() {
  const active = await readAuthSession(false);
  if (active) await revokeSupabaseSessions(active.registered.accountId);
  const client = active?.client ?? await supabaseServer();
  await client.auth.signOut({ scope: active ? "global" : "local" });
}
