"use client";

import { useActionState } from "react";
import { forgotPassword, login, resetPassword, signup, type AuthState } from "@/app/actions/academy-auth";
import type { AuthCopy } from "@/lib/academy/copy-auth";
import { Link } from "@/i18n/navigation";

const FIELD = "mt-1 w-full rounded-xl border border-line bg-paper px-3 py-3 text-base text-text focus-visible:outline-2 focus-visible:outline-accent";
const LABEL = "block text-sm font-medium text-text";
const BTN = "inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent-button px-6 py-3 text-base font-semibold text-white hover:opacity-90 disabled:opacity-60";

function Err({ state, c }: { state: AuthState; c: AuthCopy }) {
  const msg = state.error ? ((c.errors as Record<string, string>)[state.error] ?? c.errors.generic) : "";
  return <p role="alert" className="min-h-5 text-sm text-danger">{msg}</p>;
}

function Honeypot() {
  return <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute left-[-9999px] h-0 w-0 opacity-0" />;
}

export function SignupForm({ c, locale, src }: { c: AuthCopy; locale: string; src: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signup, {});
  const t = c.signup;
  return (
    <form action={action} className="relative space-y-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="src" value={src} />
      <Honeypot />
      <div>
        <label htmlFor="su-name" className={LABEL}>{t.name}</label>
        <input id="su-name" name="name" required autoComplete="name" maxLength={120} className={FIELD} aria-describedby="su-name-h" />
        <p id="su-name-h" className="mt-1 text-xs text-text-muted">{t.nameHint}</p>
      </div>
      <div>
        <label htmlFor="su-email" className={LABEL}>{t.email}</label>
        <input id="su-email" name="email" type="email" inputMode="email" required autoComplete="email" maxLength={190} className={FIELD} />
      </div>
      <div>
        <label htmlFor="su-pw" className={LABEL}>{t.password}</label>
        <input id="su-pw" name="password" type="password" required minLength={10} autoComplete="new-password" className={FIELD} aria-describedby="su-pw-h" />
        <p id="su-pw-h" className="mt-1 text-xs text-text-muted">{t.passwordHint}</p>
      </div>
      <label className="flex items-start gap-3 text-sm text-text"><input type="checkbox" name="terms" required className="mt-1 size-5 shrink-0" /><span>{t.terms} <Link href="/academy/legal" target="_blank" className="underline">{t.legal}</Link></span></label>
      <label className="flex items-start gap-3 text-sm text-text-muted"><input type="checkbox" name="newsletter" className="mt-1 size-5 shrink-0" />{t.newsletter}</label>
      {state.message && <p role="status" className="text-sm text-text">{state.message}</p>}
      <Err state={state} c={c} />
      <button type="submit" disabled={pending} className={BTN}>{t.submit}</button>
    </form>
  );
}

export function LoginForm({ c, locale, notice }: { c: AuthCopy; locale: string; notice?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(login, {});
  const t = c.login;
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {notice && <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm text-text">{notice}</p>}
      <div>
        <label htmlFor="li-email" className={LABEL}>{t.email}</label>
        <input id="li-email" name="email" type="email" inputMode="email" required autoComplete="email" className={FIELD} />
      </div>
      <div>
        <label htmlFor="li-pw" className={LABEL}>{t.password}</label>
        <input id="li-pw" name="password" type="password" required autoComplete="current-password" className={FIELD} />
      </div>
      <Err state={state} c={c} />
      <button type="submit" disabled={pending} className={BTN}>{t.submit}</button>
    </form>
  );
}

export function ForgotForm({ c, locale }: { c: AuthCopy; locale: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(forgotPassword, {});
  const t = c.forgot;
  if (state.ok) return <p role="status" className="rounded-xl bg-accent-soft p-4 text-text">{state.message ?? t.sent}</p>;
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <div>
        <label htmlFor="fp-email" className={LABEL}>{c.login.email}</label>
        <input id="fp-email" name="email" type="email" inputMode="email" required autoComplete="email" className={FIELD} />
      </div>
      <Err state={state} c={c} />
      <button type="submit" disabled={pending} className={BTN}>{t.submit}</button>
    </form>
  );
}

export function ResetForm({ c, token }: { c: AuthCopy; token: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(resetPassword.bind(null, token), {});
  const t = c.reset;
  return (
    <form action={action} className="space-y-4" noValidate>
      <div>
        <label htmlFor="rp-pw" className={LABEL}>{t.password}</label>
        <input id="rp-pw" name="password" type="password" required minLength={10} autoComplete="new-password" className={FIELD} />
      </div>
      <Err state={state.error === "invalid_input" ? { error: "generic" } : state} c={c} />
      <button type="submit" disabled={pending} className={BTN}>{t.submit}</button>
    </form>
  );
}
