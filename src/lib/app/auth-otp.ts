/**
 * Sign-in by e-mail code (Pedro 2026-12-13, "OpenBot style"): the pure parts, shared by the server action
 * (src/app/actions/app-auth.ts) and the client form (src/components/app/v2/screens/auth/code-auth.tsx).
 * Supabase sends a 6-digit code (`signInWithOtp`, `{{ .Token }}` in the e-mail template) and checks it (`verifyOtp`).
 */

export const OTP_LENGTH = 6;
/** Seconds before "Resend" works again (Supabase's own default per address is 60 s in production). */
export const OTP_RESEND_SECONDS = 60;

/** Keeps the digits only ("123 456", "123-456" and a pasted e-mail line all become "123456"), at most 6. */
export function normalizeOtp(raw: unknown): string {
  return String(raw ?? "").replace(/\D/g, "").slice(0, OTP_LENGTH);
}

export const isOtp = (code: string) => new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code);

/** Whole seconds left before a resend is allowed (0 = now). */
export function resendLeft(sentAt: number | null | undefined, now: number, cooldown = OTP_RESEND_SECONDS): number {
  if (!sentAt) return 0;
  // Clamped to the cooldown: the time comes from the server, the clock here may run a little behind.
  return Math.min(cooldown, Math.max(0, Math.ceil((sentAt + cooldown * 1000 - now) / 1000)));
}

/** The name a code-created account starts with when nothing else is known: the e-mail's local part, tidied. */
export function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "";
  const words = local.replace(/[._+\-\d]+/g, " ").trim().split(/\s+/).filter(Boolean);
  const name = words.map((w) => w[0].toUpperCase() + w.slice(1)).join(" ").slice(0, 120);
  return name.length >= 2 ? name : local.slice(0, 120) || "SOJI";
}

export type AuthLocale = "en" | "pt" | "es";
export const AUTH_LOCALES: AuthLocale[] = ["pt", "en", "es"];

/**
 * The same App page in another language: "/pt/app/login?job=x" → "/es/app/login?job=x" ("en" has no prefix). Only
 * App paths are rewritten; anything else falls back to the App home of that language.
 */
export function swapAppLocale(pathname: string, search: string, target: AuthLocale): string {
  const m = /^(?:\/(?:en|pt|es))?(\/app(?:\/.*)?)$/.exec(pathname);
  const rest = m ? m[1] : "/app";
  const q = search && search !== "?" ? (search.startsWith("?") ? search : `?${search}`) : "";
  return `${target === "en" ? "" : `/${target}`}${rest}${q}`;
}

/**
 * Where a code sign-in lands, the same rules as the e-mail callback (src/app/auth/callback/route.ts) and the password
 * login: a new account goes to the setup (or the job it came for), like a confirmed sign-up; an existing one to a safe
 * `next`, else the wizard until it is done, then the App home.
 */
export function codeLanding(input: { next: string | null; isNew: boolean; entryJobSlug: string | null; setupDone: boolean; home: string; onboarding: string; prepare: string; cvFirst?: string | null }): string {
  const setup = input.entryJobSlug ? input.prepare : input.onboarding;
  // CV-first wizard (16/12): a new account made at its end imports the browser's draft first (old accounts: nothing changes).
  if (input.isNew && input.cvFirst) return input.cvFirst;
  if (input.isNew) return setup;
  if (input.next) return input.next;
  return input.setupDone ? input.home : setup;
}
