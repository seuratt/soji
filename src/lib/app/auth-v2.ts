/**
 * Sign-in pages v2 (APP-534): the client-side checks of the auth forms. They mirror the server rules in
 * src/app/actions/app-auth.ts and src/lib/academy/crypto.ts (same e-mail pattern, same password limits) so a person sees
 * the problem next to the field before anything is sent. The server still decides; these never relax a rule.
 * Pure (no node:crypto), so the client bundle can use it. `auth-v2.test.ts` keeps the two password rules in step.
 */

export const AUTH_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const AUTH_MIN_PASSWORD = 10;
export const AUTH_MAX_PASSWORD = 200;
export const AUTH_MIN_NAME = 2;

export type PasswordProblem = "too_short" | "too_long" | "too_weak";

/** Same as `passwordProblem` in academy/crypto.ts. */
export function passwordProblemClient(pw: string): PasswordProblem | null {
  if (pw.length < AUTH_MIN_PASSWORD) return "too_short";
  if (pw.length > AUTH_MAX_PASSWORD) return "too_long";
  if (new Set(pw).size < 4) return "too_weak";
  return null;
}

export type AuthField = "name" | "email" | "password" | "terms";
/** Error code per field; the codes are the server's (`AppAuthState.error`) plus `required`. */
export type AuthErrors = Partial<Record<AuthField, string>>;

export type AuthFormKind = "login" | "register" | "forgot" | "reset" | "invite";

/**
 * Checks what a form will send. Login only checks that both fields are filled and the e-mail looks right (never the
 * password rules: an old password may predate them). Register, reset and invite check the new-password rules.
 */
export function validateAuth(kind: AuthFormKind, v: { name?: string; email?: string; password?: string; terms?: boolean }): AuthErrors {
  const e: AuthErrors = {};
  const email = (v.email ?? "").trim();
  if (kind === "register") {
    const name = (v.name ?? "").trim();
    if (!name) e.name = "required";
    else if (name.length < AUTH_MIN_NAME) e.name = "name_short";
  }
  if (kind === "login") {
    // Never stricter than the server, which answers "bad_login" for any address it cannot match (APP-534 QA M3):
    // here only "filled" and "has an @", so an unusual but valid address is never stopped in the browser.
    if (!email) e.email = "required";
    else if (!email.includes("@")) e.email = "invalid_email";
  } else if (kind === "register" || kind === "forgot") {
    if (!email) e.email = "required";
    else if (!AUTH_EMAIL_RE.test(email.toLowerCase())) e.email = "invalid_email";
  }
  if (kind === "login") {
    if (!(v.password ?? "")) e.password = "required";
  } else if (kind === "register" || kind === "reset" || kind === "invite") {
    const pw = v.password ?? "";
    if (!pw) e.password = "required";
    else {
      const p = passwordProblemClient(pw);
      if (p) e.password = p;
    }
  }
  if ((kind === "register" || kind === "invite") && !v.terms) e.terms = "consent";
  return e;
}

/**
 * Where a server error code belongs. `null`: it is about the whole form (wrong login, locked, rate limited, generic,
 * paused sign-ups) and only shows in the summary. `bad_login` is never pinned on one field: saying which one is wrong
 * would tell whether the e-mail has an account.
 */
export function serverErrorField(code: string | undefined | null): AuthField | null {
  switch (code) {
    case "invalid_email":
      return "email";
    case "too_short":
    case "too_long":
    case "too_weak":
      return "password";
    case "consent":
      return "terms";
    default:
      return null;
  }
}

/** The fields in the order they appear, for the summary and the first focus. */
export const AUTH_FIELD_ORDER: AuthField[] = ["name", "email", "password", "terms"];
