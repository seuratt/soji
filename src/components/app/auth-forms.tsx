"use client";

import { useActionState } from "react";
import { appForgot, appLogin, appReset, appSignup, type AppAuthState } from "@/app/actions/app-auth";
import type { AppAuthCopy } from "@/lib/app/copy-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Sign-in forms of the SOJI App (APP-030). Labels above fields, 16px inputs (no iOS zoom), errors announced. */
function Field({ id, label, hint, ...rest }: { id: string; label: string; hint?: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} className="h-11 text-base md:text-sm" aria-describedby={hint ? `${id}-hint` : undefined} {...rest} />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

function Feedback({ state, c }: { state: AppAuthState; c: AppAuthCopy }) {
  if (state.error) {
    return (
      <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive-soft px-3 py-2 text-sm text-destructive">
        {c.errors[state.error] ?? c.errors.generic}
      </p>
    );
  }
  if (state.message) {
    return (
      <p role="status" className="rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-sm text-success">
        {state.message}
      </p>
    );
  }
  return null;
}

const submitClass = "h-11 w-full bg-brand-button text-white hover:bg-brand-button/90";

export function LoginForm({ c, locale, next, notice }: { c: AppAuthCopy; locale: string; next?: string; notice?: string }) {
  const [state, action, pending] = useActionState(appLogin, {});
  return (
    <form action={action} className="grid gap-4">
      {notice && !state.error && <Feedback state={{ message: notice }} c={c} />}
      <Feedback state={state} c={c} />
      <input type="hidden" name="locale" value={locale} />
      {next && <input type="hidden" name="next" value={next} />}
      <Field id="email" label={c.register.email} type="email" autoComplete="email" required defaultValue={state.values?.email} />
      <Field id="password" label={c.register.password} type="password" autoComplete="current-password" required />
      <Button type="submit" disabled={pending} className={submitClass}>
        {c.login.submit}
      </Button>
    </form>
  );
}

export function RegisterForm({ c, locale, legalHref, job }: { job?: string | null; c: AppAuthCopy; locale: string; legalHref: string }) {
  const [state, action, pending] = useActionState(appSignup, {});
  return (
    <form action={action} className="grid gap-4">
      <Feedback state={state} c={c} />
      {job && <input type="hidden" name="job" value={job} />}
      <input type="hidden" name="locale" value={locale} />
      {/* Honeypot: hidden from people, filled by bots. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <Field id="name" label={c.register.name} autoComplete="name" required minLength={2} defaultValue={state.values?.name} />
      <Field id="email" label={c.register.email} type="email" autoComplete="email" required defaultValue={state.values?.email} />
      <Field id="password" label={c.register.password} hint={c.register.passwordHint} type="password" autoComplete="new-password" required minLength={10} />
      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" name="terms" required defaultChecked={state.values?.terms} className="mt-0.5 size-4 accent-[var(--brand-button)]" />
        <span>
          {c.register.terms}{" "}
          <a href={legalHref} target="_blank" rel="noreferrer" className="text-brand underline">
            {c.register.legal}
          </a>
        </span>
      </label>
      <Button type="submit" disabled={pending} className={submitClass}>
        {c.register.submit}
      </Button>
    </form>
  );
}

export function ForgotForm({ c, locale }: { c: AppAuthCopy; locale: string }) {
  const [state, action, pending] = useActionState(appForgot, {});
  return (
    <form action={action} className="grid gap-4">
      <Feedback state={state} c={c} />
      <input type="hidden" name="locale" value={locale} />
      <Field id="email" label={c.register.email} type="email" autoComplete="email" required />
      <Button type="submit" disabled={pending} className={submitClass}>
        {c.forgot.submit}
      </Button>
    </form>
  );
}

export function ResetForm({ c, token }: { c: AppAuthCopy; token: string }) {
  const [state, action, pending] = useActionState(appReset.bind(null, token), {});
  return (
    <form action={action} className="grid gap-4">
      <Feedback state={state.error === "invalid_input" ? { message: undefined, error: "invalid_input" } : state} c={c} />
      <Field id="password" label={c.reset.password} hint={c.register.passwordHint} type="password" autoComplete="new-password" required minLength={10} />
      <Button type="submit" disabled={pending} className={submitClass}>
        {c.reset.submit}
      </Button>
    </form>
  );
}
