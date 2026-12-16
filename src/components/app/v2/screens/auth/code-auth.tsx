"use client";

import * as React from "react";
import { useActionState } from "react";
import { KeyRound, Mail, Ticket } from "lucide-react";
import { appCodeAuth, type AppCodeState } from "@/app/actions/app-auth";
import type { AppAuthCopy } from "@/lib/app/copy-auth";
import type { AuthV2Copy } from "@/lib/app/copy-auth-v2";
import { AUTH_EMAIL_RE } from "@/lib/app/auth-v2";
import { isOtp, normalizeOtp, OTP_LENGTH, resendLeft } from "@/lib/app/auth-otp";
import { Button } from "../../ui/button";
import { Field, Input } from "../../ui/field";
import { AuthNotice, DeviceField, ErrorSummary, InviteFields, LoginFormV2 } from "./auth-forms";

/**
 * Sign-in by e-mail code (Pedro 2026-12-13, OpenBot style). One form, two steps, one server action (`appCodeAuth`):
 * 1. e-mail → "Send code" (creates the account for a new address while sign-ups are open);
 * 2. the 6-digit code (`autocomplete="one-time-code"`, digits only, sent as soon as 6 are typed or pasted), "Resend" after
 *    a cooldown, "Change e-mail".
 * "Use password" swaps in the password form (same action as before). The footer line (terms + privacy) is the acceptance:
 * the form posts `terms=notice` with every send. Library Field/Input/Button only; errors in the same summary as the
 * other sign-in forms.
 */
type Props = {
  c: AppAuthCopy;
  v: AuthV2Copy;
  locale: string;
  next?: string;
  job?: string | null;
  plan?: "year" | "month" | null;
  src?: string | null;
  refCode?: string | null;
  invites?: boolean;
  termsHref: string;
  privacyHref: string;
  notice?: string;
  pageError?: string;
  /** Opens with the password form (e.g. after a password reset). */
  startWithPassword?: boolean;
  forgotHref: string;
  /** CV-first wizard (16/12): the e-mail read from the CV, editable. */
  defaultEmail?: string;
  /** CV-first wizard: the name read from the CV, editable, sent with the code request (the new account's name). */
  nameField?: { label: string; value: string };
  /** CV-first wizard: no "use a password" link (a new account only). */
  noPassword?: boolean;
};

const emailProps = { type: "email", inputMode: "email", autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

function codeMessage(code: string, c: AppAuthCopy, v: AuthV2Copy): string {
  if (code === "required") return v.required;
  if (code === "bad_code") return v.codeBad;
  if (code === "consent") return v.termsNeeded;
  return c.errors[code] ?? c.errors.generic;
}

/** "Ao continuar, aceitas os {terms} e declaras ter lido a {privacy}." with both words as links. */
export function TermsLine({ v, termsHref, privacyHref }: { v: AuthV2Copy; termsHref: string; privacyHref: string }) {
  const parts = v.termsLine.split(/(\{terms\}|\{privacy\})/);
  return (
    <p className="v2-meta v3-auth-terms">
      {parts.map((p, i) =>
        p === "{terms}" ? (
          <a key={i} href={termsHref} target="_blank" rel="noreferrer">
            {v.termsWord}
          </a>
        ) : p === "{privacy}" ? (
          <a key={i} href={privacyHref} target="_blank" rel="noreferrer">
            {v.privacyWord}
          </a>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </p>
  );
}

function useNow(active: boolean) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [active]);
  return now;
}

export function CodeAuthForm(props: Props) {
  const { c, v, locale, next, termsHref, privacyHref, notice, pageError, startWithPassword, forgotHref } = props;
  const [password, setPassword] = React.useState(!!startWithPassword);
  if (password)
    return (
      <div className="v3-auth-step" key="password">
        <LoginFormV2 c={c} v={v} locale={locale} next={next} notice={notice} pageError={pageError} />
        <div className="v3-auth-alt">
          <Button type="button" variant="link" onClick={() => setPassword(false)}>
            <Mail aria-hidden="true" />
            {v.useCode}
          </Button>
          <a className="v2-btn v2-btn--link" href={forgotHref}>
            {c.login.forgot}
          </a>
        </div>
        <TermsLine v={v} termsHref={termsHref} privacyHref={privacyHref} />
      </div>
    );
  return <CodeSteps {...props} onPassword={() => setPassword(true)} key="code" />;
}

function CodeSteps({ c, v, locale, next, job, plan, src, refCode, invites, termsHref, privacyHref, notice, pageError, onPassword, defaultEmail, nameField, noPassword }: Props & { onPassword: () => void }) {
  const [state, action, pending] = useActionState<AppCodeState, FormData>(appCodeAuth, {});
  const [editing, setEditing] = React.useState(false);
  const [emailError, setEmailError] = React.useState<string | null>(null);
  const [codeError, setCodeError] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(pageError ?? null);
  const [tick, setTick] = React.useState(pageError ? 1 : 0);
  const [resent, setResent] = React.useState(false);
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [code, setCode] = React.useState("");
  const formRef = React.useRef<HTMLFormElement>(null);
  const verifyRef = React.useRef<HTMLButtonElement>(null);

  // A new answer from the server (React's "adjust state while rendering" pattern, as in auth-forms.tsx).
  const [seen, setSeen] = React.useState(state);
  if (seen !== state) {
    const wasCode = seen.step === "code" && !editing;
    setSeen(state);
    setEditing(false);
    const err = state.error ?? null;
    setEmailError(err === "invalid_email" ? err : null);
    setCodeError(err === "bad_code" ? err : null);
    setFormError(err && err !== "invalid_email" && err !== "bad_code" ? err : null);
    setResent(!err && state.step === "code" && wasCode);
    if (err === "bad_code") setCode("");
    if (err) setTick((t) => t + 1);
  }

  const step = state.step === "code" && !editing ? "code" : "email";
  const email = state.values?.email ?? "";
  const left = resendLeft(state.sentAt, useNow(step === "code" && !!state.sentAt));

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const intent = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value ?? (step === "code" ? "verify" : "send");
    const fd = new FormData(e.currentTarget);
    setFormError(null);
    if (intent === "send") {
      const value = String(fd.get("email") ?? "").trim().toLowerCase();
      const problem = !value ? "required" : AUTH_EMAIL_RE.test(value) ? null : "invalid_email";
      if (problem) {
        e.preventDefault();
        setEmailError(problem);
        setTick((t) => t + 1);
      } else setEmailError(null);
    } else if (intent === "verify") {
      if (!isOtp(normalizeOtp(fd.get("code")))) {
        e.preventDefault();
        setCodeError(fd.get("code") ? "bad_code" : "required");
        setTick((t) => t + 1);
      } else setCodeError(null);
    }
  };

  const ids = { email: "code-email", code: "code-code" } as const;
  // One field per step: its error shows on the field (which takes focus); the summary only carries form-level errors.
  const messages = formError ? [{ text: codeMessage(formError, c, v) }] : [];
  const fieldErr = step === "email" ? emailError : codeError;
  React.useEffect(() => {
    if (tick > 0 && fieldErr) document.getElementById(step === "email" ? ids.email : ids.code)?.focus();
    // Only after a submit produced the error (tick), not while typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);

  return (
    <form ref={formRef} action={action} onSubmit={onSubmit} noValidate className="v2-auth-form v3-auth-form" data-step={step}>
      <ErrorSummary messages={messages} focusTick={tick} v={v} idFor={(f) => (f === "email" ? ids.email : ids.code)} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="terms" value="notice" />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {job ? <input type="hidden" name="job" value={job} /> : null}
      {plan ? <input type="hidden" name="plan" value={plan} /> : null}
      {src ? <input type="hidden" name="src" value={src} /> : null}
      {refCode ? <InviteFields code={refCode} /> : null}

      {step === "email" ? (
        <div className="v3-auth-step" key="email">
          {notice && !state.error ? <AuthNotice>{notice}</AuthNotice> : null}
          {/* Honeypot: hidden from people, filled by bots (same field as the sign-up form). */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
          {nameField ? (
            <Field id="code-name" label={nameField.label}>
              <Input name="name" autoComplete="name" maxLength={80} defaultValue={nameField.value} />
            </Field>
          ) : null}
          <Field id={ids.email} label={c.register.email} error={emailError ? codeMessage(emailError, c, v) : undefined} required>
            <Input name="email" autoComplete="email" {...emailProps} defaultValue={email || defaultEmail || ""} autoFocus={editing} onInput={() => emailError && setEmailError(null)} />
          </Field>
          {invites && !refCode ? (
            inviteOpen ? (
              <Field id="code-ref" label={v.inviteLabel}>
                <Input name="ref" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={8} icon={<Ticket aria-hidden="true" />} autoFocus />
              </Field>
            ) : null
          ) : null}
          {invites && !refCode && inviteOpen ? <DeviceField /> : null}
          <Button type="submit" name="intent" value="send" block size="lg" loading={pending}>
            {v.sendCode}
          </Button>
          {noPassword ? null : (
            <div className="v3-auth-alt">
              <Button type="button" variant="link" onClick={onPassword}>
                <KeyRound aria-hidden="true" />
                {v.usePassword}
              </Button>
            </div>
          )}
          <TermsLine v={v} termsHref={termsHref} privacyHref={privacyHref} />
          {refCode ? (
            <p className="v2-meta v3-auth-invite" data-applied="">
              <Ticket aria-hidden="true" />
              {v.inviteApplied.replace("{code}", refCode)}
            </p>
          ) : invites && !inviteOpen ? (
            <div className="v3-auth-invite">
              <Button type="button" variant="link" size="sm" onClick={() => setInviteOpen(true)}>
                <Ticket aria-hidden="true" />
                {v.inviteLink}
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="v3-auth-step" key="code">
          <input type="hidden" name="email" value={email} />
          <div className="v3-auth-sent" role="status">
            <p className="v2-heading">{v.codeStepTitle}</p>
            <p className="v2-meta">
              {v.codeStepBody.split("{email}")[0]}
              <strong className="v3-auth-email">{email}</strong>
              {v.codeStepBody.split("{email}")[1]}
            </p>
          </div>
          {resent ? <AuthNotice>{v.codeResent}</AuthNotice> : null}
          <Field id={ids.code} label={v.codeLabel} error={codeError ? codeMessage(codeError, c, v) : undefined} required>
            <Input
              name="code"
              className="v3-auth-otp"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={OTP_LENGTH + 4}
              autoFocus
              value={code}
              onChange={(e) => {
                const digits = normalizeOtp(e.target.value);
                setCode(digits);
                if (codeError) setCodeError(null);
                // Six digits typed or pasted (or filled by the phone): send at once.
                if (digits.length === OTP_LENGTH && !pending) window.setTimeout(() => formRef.current?.requestSubmit(verifyRef.current ?? undefined), 0);
              }}
            />
          </Field>
          <Button ref={verifyRef} type="submit" name="intent" value="verify" block size="lg" loading={pending}>
            {v.verifyCode}
          </Button>
          <div className="v3-auth-alt">
            <Button type="submit" name="intent" value="resend" variant="link" disabled={left > 0 || pending}>
              {left > 0 ? v.resendIn.replace("{s}", String(left)) : v.resendCode}
            </Button>
            <Button
              type="button"
              variant="link"
              onClick={() => {
                setEditing(true);
                setCode("");
                setCodeError(null);
                setFormError(null);
                setResent(false);
              }}
            >
              {v.changeEmail}
            </Button>
          </div>
          <p className="v2-meta">{v.codeSpam}</p>
        </div>
      )}
    </form>
  );
}
