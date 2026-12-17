"use client";

import * as React from "react";
import { useActionState } from "react";
import { CircleAlert, CircleCheck, Eye, EyeOff } from "lucide-react";
import { appForgot, appLogin, appReset, appResendConfirmation, appSignup, type AppAuthState } from "@/app/actions/app-auth";
import { socialLogin } from "@/app/actions/supabase-social";
import type { AppAuthCopy } from "@/lib/app/copy-auth";
import type { AuthV2Copy } from "@/lib/app/copy-auth-v2";
import { AUTH_FIELD_ORDER, serverErrorField, validateAuth, type AuthErrors, type AuthField, type AuthFormKind } from "@/lib/app/auth-v2";
import { Button } from "../../ui/button";
import { Checkbox } from "../../ui/checkbox";
import { Field, Input, type InputProps } from "../../ui/field";

/**
 * Sign-in forms v2 (APP-534). Same server actions and rules as v1 (src/components/app/auth-forms.tsx); only the form
 * behaviour and the look change:
 * - Library Field/Input/Checkbox/Button, the right `autocomplete` on every field, paste never blocked (no paste,
 *   copy or key filters anywhere), 16 px text on phones.
 * - Checks run on submit (`noValidate`; `validateAuth` mirrors the server). With problems: nothing is sent, each field
 *   shows its message, and an error summary at the top takes focus and links to each field. A server error lands in
 *   the same summary (and on its field when it belongs to one). Editing a field clears its message.
 * - The primary shows the spinner while sending (`loading`, no double submit).
 */

type Msg = { field?: AuthField; text: string };

function messageFor(code: string, c: AppAuthCopy, v: AuthV2Copy): string {
  if (code === "required") return v.required;
  if (code === "name_short") return v.nameShort;
  if (code === "consent") return v.termsNeeded;
  return c.errors[code] ?? c.errors.generic;
}

/** "E-mail: Preenche este campo." (no label → the message alone, e.g. the terms checkbox). */
export function summaryText(label: string | undefined, message: string): string {
  return label ? `${label}: ${message}` : message;
}

function useAuthForm(kind: AuthFormKind, state: AppAuthState, c: AppAuthCopy, v: AuthV2Copy, labels: Partial<Record<AuthField, string>>, pageError?: string) {
  const [errors, setErrors] = React.useState<AuthErrors>({});
  // `pageError`: an error the page arrived with (a failed Google/Apple round trip), shown in the same summary and focused.
  const [formError, setFormError] = React.useState<string | null>(pageError ?? null);
  const [focusTick, setFocusTick] = React.useState(pageError ? 1 : 0);

  // A new answer from the server: pin it on its field when it has one, else show it in the summary only.
  // Adjusted while rendering (not in an effect): React's pattern for state derived from a changed value.
  const [seen, setSeen] = React.useState(state);
  if (seen !== state) {
    setSeen(state);
    const f = state.error ? serverErrorField(state.error) : null;
    setErrors(f ? { [f]: state.error } : {});
    setFormError(state.error && !f ? state.error : null);
    if (state.error) setFocusTick((t) => t + 1);
  }

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const fd = new FormData(e.currentTarget);
    const found = validateAuth(kind, {
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      password: String(fd.get("password") ?? ""),
      terms: fd.get("terms") === "on",
    });
    if (Object.keys(found).length) {
      e.preventDefault();
      setErrors(found);
      setFormError(null);
      setFocusTick((t) => t + 1);
    } else {
      setErrors({});
      setFormError(null);
    }
  };

  // Editing a field clears its own message (the summary follows).
  const clear = (name: AuthField) => {
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };
  const onInput = (e: React.FormEvent<HTMLFormElement>) => clear((e.target as HTMLInputElement).name as AuthField);

  const messages: Msg[] = [
    // In the summary each item names its field ("E-mail: Preenche este campo."), so two "required" lines differ.
    ...AUTH_FIELD_ORDER.filter((f) => errors[f]).map((f) => ({ field: f, text: summaryText(labels[f], messageFor(errors[f]!, c, v)) })),
    ...(formError ? [{ text: messageFor(formError, c, v) }] : []),
  ];
  const fieldError = (f: AuthField) => (errors[f] ? messageFor(errors[f]!, c, v) : undefined);
  return { onSubmit, onInput, clear, messages, fieldError, focusTick };
}

/** The error summary: first thing in the form, focused after a failed submit; each item jumps to its field. */
export function ErrorSummary({ messages, focusTick, v, idFor }: { messages: Msg[]; focusTick: number; v: AuthV2Copy; idFor: (f: AuthField) => string }) {
  const ref = React.useRef<HTMLElement>(null);
  const headingId = React.useId();
  React.useEffect(() => {
    if (focusTick > 0 && messages.length) ref.current?.focus();
    // Focus only when a submit produced the messages, not while they shrink as fields are edited.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTick]);
  if (!messages.length) return null;
  const heading = messages.length === 1 ? v.summaryOne : v.summaryMany.replace("{n}", String(messages.length));
  return (
    // Focus, not a live region (APP-534 QA M5): moving focus here reads the heading and the list once.
    <section ref={ref} className="v2-auth-summary" aria-labelledby={headingId} tabIndex={-1} data-slot="v2-auth-summary">
      <p className="v2-label v2-auth-summary-title" id={headingId}>
        <CircleAlert aria-hidden="true" />
        {heading}
      </p>
      <ul className="v2-auth-summary-list">
        {messages.map((m, i) => (
          <li key={i}>
            {m.field ? (
              <a
                href={`#${idFor(m.field)}`}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(idFor(m.field!))?.focus();
                }}
              >
                {m.text}
              </a>
            ) : (
              m.text
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Success or info line (reset done, link sent). */
export function AuthNotice({ children }: { children: React.ReactNode }) {
  return (
    <p className="v2-auth-notice" role="status">
      <CircleCheck aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** Password input with a show/hide toggle (pressed state announced). Never blocks paste. */
export function PasswordInput({ v, ...props }: InputProps & { v: AuthV2Copy }) {
  const [shown, setShown] = React.useState(false);
  return (
    <Input
      {...props}
      type={shown ? "text" : "password"}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      end={
        <button type="button" className="v2-input-clear v2-auth-eye" aria-label={shown ? v.hide : v.show} aria-pressed={shown} onClick={() => setShown((s) => !s)}>
          {shown ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
      }
    />
  );
}

const emailProps = { type: "email", inputMode: "email", autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

export function LoginFormV2({ c, v, locale, next, notice, pageError }: { c: AppAuthCopy; v: AuthV2Copy; locale: string; next?: string; notice?: string; pageError?: string }) {
  const [state, action, pending] = useActionState(appLogin, {});
  const f = useAuthForm("login", state, c, v, { email: c.register.email, password: c.register.password }, pageError);
  const id = (k: AuthField) => `login-${k}`;
  return (
    <form action={action} onSubmit={f.onSubmit} onInput={f.onInput} noValidate className="v2-auth-form">
      {notice && !state.error ? <AuthNotice>{notice}</AuthNotice> : null}
      <ErrorSummary messages={f.messages} focusTick={f.focusTick} v={v} idFor={id} />
      <input type="hidden" name="locale" value={locale} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field id={id("email")} label={c.register.email} error={f.fieldError("email")} required>
        <Input name="email" autoComplete="email" {...emailProps} defaultValue={state.values?.email} />
      </Field>
      <Field id={id("password")} label={c.register.password} error={f.fieldError("password")} required>
        <PasswordInput v={v} name="password" autoComplete="current-password" />
      </Field>
      <Button type="submit" block loading={pending}>
        {c.login.submit}
      </Button>
    </form>
  );
}

/** APP-554 phase 2 · invite sign-up: the code and a random per-browser id (hashed on the server; never a raw IP). */
export function InviteFields({ code }: { code: string }) {
  return (
    <>
      <input type="hidden" name="ref" value={code} />
      <DeviceField />
    </>
  );
}

/** The random per-browser id (`dev`) that goes with an invite code (hashed on the server). */
export function DeviceField() {
  const [dev, setDev] = React.useState("");
  React.useEffect(() => {
    try {
      let d = window.localStorage.getItem("soji.dev");
      if (!d) {
        d = crypto.randomUUID();
        window.localStorage.setItem("soji.dev", d);
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only id read once after mount
      setDev(d);
    } catch {}
  }, []);
  return <input type="hidden" name="dev" value={dev} />;
}

/** Funnel audit F0.4: what the person sees after sign-up: where the email went, resend, spam hint, a way back if the address was wrong. */
function CheckEmailPanel({ v, email, locale, onBack }: { v: AuthV2Copy; email: string; locale: string; onBack: () => void }) {
  const [note, setNote] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  return (
    <div className="v2-auth-form" role="status">
      <h2 className="v2-auth-check-title" tabIndex={-1} ref={(el) => el?.focus()}>{v.checkTitle}</h2>
      <p>{v.checkBody.replace("{email}", email)}</p>
      <p className="v2-meta">{v.checkSpam}</p>
      <Button
        type="button"
        variant="secondary"
        block
        loading={busy}
        onClick={async () => {
          setBusy(true);
          const r = await appResendConfirmation(email, locale).catch(() => ({ ok: false, wait: false }));
          setBusy(false);
          setNote(r.ok ? v.resent : r.wait ? v.resendWait : v.resendWait);
        }}
      >
        {v.resend}
      </Button>
      {note ? <p className="v2-meta" aria-live="polite">{note}</p> : null}
      <button type="button" className="v2-btn v2-btn--link" onClick={onBack}>{v.wrongEmail}</button>
    </div>
  );
}

/**
 * `defaults`, `extra` and `device` (CV-first wizard, Pedro 17/12): the name and e-mail read from the CV pre-filled, the
 * wizard's draft as a hidden field (kept on the server until the link is opened) and the device id (for the offered message).
 */
export function RegisterFormV2({ c, v, locale, legalHref, job, refCode, plan, src, defaults, extra, device = false }: { c: AppAuthCopy; v: AuthV2Copy; locale: string; legalHref: string; job?: string | null; refCode?: string | null; plan?: "year" | "month" | null; src?: string | null; defaults?: { name?: string; email?: string }; extra?: Record<string, string>; device?: boolean }) {
  const [state, action, pending] = useActionState(appSignup, {});
  const f = useAuthForm("register", state, c, v, { name: c.register.name, email: c.register.email, password: c.register.password });
  const id = (k: AuthField) => `register-${k}`;
  const termsError = f.fieldError("terms");
  const [back, setBack] = React.useState(false);
  if (state.ok && state.values?.email && !back) return <CheckEmailPanel v={v} email={state.values.email} locale={locale} onBack={() => setBack(true)} />;
  return (
    <form action={action} onSubmit={f.onSubmit} onInput={f.onInput} noValidate className="v2-auth-form">
      {state.message && !back ? <AuthNotice>{state.message}</AuthNotice> : null}
      <ErrorSummary messages={f.messages} focusTick={f.focusTick} v={v} idFor={id} />
      {job ? <input type="hidden" name="job" value={job} /> : null}
      {plan ? <input type="hidden" name="plan" value={plan} /> : null}
      {src ? <input type="hidden" name="src" value={src} /> : null}
      {refCode ? <InviteFields code={refCode} /> : device ? <DeviceField /> : null}
      {extra ? Object.entries(extra).map(([k, val]) => <input key={k} type="hidden" name={k} value={val} />) : null}
      <input type="hidden" name="locale" value={locale} />
      {/* Honeypot: hidden from people, filled by bots (same as v1). */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <Field id={id("name")} label={c.register.name} error={f.fieldError("name")} required>
        <Input name="name" autoComplete="name" defaultValue={state.values?.name ?? defaults?.name} />
      </Field>
      <Field id={id("email")} label={c.register.email} error={f.fieldError("email")} required>
        <Input name="email" autoComplete="email" {...emailProps} defaultValue={state.values?.email ?? defaults?.email} />
      </Field>
      <Field id={id("password")} label={c.register.password} hint={c.register.passwordHint} error={f.fieldError("password")} required>
        <PasswordInput v={v} name="password" autoComplete="new-password" />
      </Field>
      <div className="v2-auth-terms">
        <Checkbox
          id={id("terms")}
          name="terms"
          defaultChecked={state.values?.terms}
          label={c.register.terms}
          aria-invalid={termsError ? true : undefined}
          aria-describedby={termsError ? `${id("terms")}-error` : undefined}
          onCheckedChange={() => f.clear("terms")}
        />
        {termsError ? (
          <p className="v2-field-error" id={`${id("terms")}-error`}>
            <CircleAlert aria-hidden="true" />
            <span>{termsError}</span>
          </p>
        ) : null}
        <a className="v2-btn v2-btn--link" href={legalHref} target="_blank" rel="noreferrer">
          {c.register.legal}
        </a>
      </div>
      <Button type="submit" block loading={pending}>
        {c.register.submit}
      </Button>
    </form>
  );
}

export function ForgotFormV2({ c, v, locale }: { c: AppAuthCopy; v: AuthV2Copy; locale: string }) {
  const [state, action, pending] = useActionState(appForgot, {});
  const f = useAuthForm("forgot", state, c, v, { email: c.register.email });
  const id = (k: AuthField) => `forgot-${k}`;
  return (
    <form action={action} onSubmit={f.onSubmit} onInput={f.onInput} noValidate className="v2-auth-form">
      {state.message ? <AuthNotice>{state.message}</AuthNotice> : null}
      <ErrorSummary messages={f.messages} focusTick={f.focusTick} v={v} idFor={id} />
      <input type="hidden" name="locale" value={locale} />
      <Field id={id("email")} label={c.register.email} error={f.fieldError("email")} required>
        <Input name="email" autoComplete="email" {...emailProps} />
      </Field>
      <Button type="submit" block loading={pending}>
        {c.forgot.submit}
      </Button>
    </form>
  );
}

export function ResetFormV2({ c, v, token }: { c: AppAuthCopy; v: AuthV2Copy; token: string }) {
  const [state, action, pending] = useActionState(appReset.bind(null, token), {});
  const f = useAuthForm("reset", state, c, v, { password: c.reset.password });
  const id = (k: AuthField) => `reset-${k}`;
  return (
    <form action={action} onSubmit={f.onSubmit} onInput={f.onInput} noValidate className="v2-auth-form">
      <ErrorSummary messages={f.messages} focusTick={f.focusTick} v={v} idFor={id} />
      <Field id={id("password")} label={c.reset.password} hint={c.register.passwordHint} error={f.fieldError("password")} required>
        <PasswordInput v={v} name="password" autoComplete="new-password" />
      </Field>
      <Button type="submit" block loading={pending}>
        {c.reset.submit}
      </Button>
    </form>
  );
}

/** Social sign-in (Supabase providers, server-side list): secondary buttons under an "or" divider. */
export function SocialLoginV2({ providers, locale, next, v }: { providers: ("google" | "apple")[]; locale: string; next?: string; v: AuthV2Copy }) {
  if (!providers.length) return null;
  const prefix = locale === "pt" ? "Continuar com" : locale === "es" ? "Continuar con" : "Continue with";
  return (
    <form action={socialLogin} className="v2-auth-social">
      <p className="v2-auth-or v2-meta" aria-hidden="true">
        <span>{v.or}</span>
      </p>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="area" value="app" />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {providers.map((p) => (
        <Button key={p} type="submit" variant="secondary" block name="provider" value={p}>
          {prefix} {p === "google" ? "Google" : "Apple"}
        </Button>
      ))}
    </form>
  );
}
