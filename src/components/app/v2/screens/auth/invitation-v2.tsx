"use client";

import * as React from "react";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { CircleAlert } from "lucide-react";
import { inspectInvitation, redeemInvitation } from "@/app/actions/app-invitation";
import { appPath, type AppLocale } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { invitationCopy } from "@/lib/app/copy-invitations";
import { AUTH_V2_COPY } from "@/lib/app/copy-auth-v2";
import { serverErrorField, validateAuth, type AuthErrors } from "@/lib/app/auth-v2";
import { Button } from "../../ui/button";
import { Checkbox } from "../../ui/checkbox";
import { Field } from "../../ui/field";
import { AuthNotice, ErrorSummary, PasswordInput, summaryText } from "./auth-forms";

/**
 * Invitation v2 (APP-534). Same logic as v1 (src/components/app/invitation-acceptance.tsx): the token lives in the URL
 * hash (never sent to the server in a request line), is inspected once, and redeemed with the same action. Only the form
 * behaviour and look change (library fields, error summary, password toggle).
 */
type Invite = { token: string; mode: Awaited<ReturnType<typeof inspectInvitation>>; id: number };

export function InvitationV2({ locale, help }: { locale: AppLocale; help: React.ReactNode }) {
  const [invite, setInvite] = useState<Invite>();
  useEffect(() => {
    let request = 0;
    async function load() {
      const id = ++request;
      const token = window.location.hash.slice(1);
      const form = new FormData();
      form.set("token", token);
      const mode = /^[a-f0-9]{64}$/.test(token) ? await inspectInvitation(form).catch(() => "invalid" as const) : "invalid";
      if (id === request) setInvite({ token, mode, id });
    }
    void load();
    window.addEventListener("hashchange", load);
    return () => {
      request++;
      window.removeEventListener("hashchange", load);
    };
  }, []);
  return invite ? (
    <Redemption key={invite.id} invite={invite} locale={locale} help={help} />
  ) : (
    <p role="status" className="v2-meta">
      {invitationCopy[locale].loading}
    </p>
  );
}

function Redemption({ invite, locale, help }: { invite: Invite; locale: AppLocale; help: React.ReactNode }) {
  const [state, submit, pending] = useActionState(async (_: Awaited<ReturnType<typeof redeemInvitation>> | null, form: FormData) => {
    form.set("token", window.location.hash === `#${invite.token}` ? invite.token : "");
    return redeemInvitation(form);
  }, null);
  const accepted = state?.result === "accepted";
  useEffect(() => {
    if (accepted) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [accepted]);

  const c = invitationCopy[locale];
  const auth = APP_AUTH_COPY[locale];
  const v = AUTH_V2_COPY[locale];
  const invalid = invite.mode === "invalid" || state?.result === "invalid";
  const paused = invite.mode === "paused" || state?.result === "paused";
  const different = invite.mode === "differentAccount" || state?.result === "differentAccount";
  const signIn = invite.mode === "signIn" || state?.result === "signIn";
  const setup = invite.mode === "setup" || ["too_short", "too_weak", "too_long", "consent"].some((p) => state?.result === p);

  const [errors, setErrors] = useState<AuthErrors>({});
  const [tick, setTick] = useState(0);
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state && state.result !== "accepted") {
      const f = serverErrorField(state.result);
      setErrors(f ? { [f]: state.result } : {});
      setTick((t) => t + 1);
    }
  }

  if (accepted)
    return (
      <div className="v2-auth-form">
        <AuthNotice>{c.accepted}</AuthNotice>
        <Button asChild block>
          <Link href={appPath(locale, state.signedIn ? "" : "/login")} prefetch={false}>
            {state.signedIn ? auth.verify.go : auth.login.submit}
          </Link>
        </Button>
      </div>
    );
  if (invalid || paused || different || signIn)
    return (
      <div className="v2-auth-form">
        <p role="alert" className="v2-body">
          {invalid ? c.invalid : paused ? c.paused : signIn ? c.signIn : c.differentAccount}
        </p>
        <Button asChild block>
          <Link href={appPath(locale, "/login")}>{auth.login.submit}</Link>
        </Button>
        {signIn ? (
          <Link className="v2-btn v2-btn--link" href={appPath(locale, "/forgot")}>
            {auth.login.forgot}
          </Link>
        ) : null}
        {help}
      </div>
    );

  const msg = (code: string) => (code === "consent" ? v.termsNeeded : code === "required" ? v.required : (auth.errors[code] ?? auth.errors.generic));
  const formError = state && state.result !== "accepted" && !serverErrorField(state.result) ? state.result : null;
  const messages = [
    ...(errors.password ? [{ field: "password" as const, text: summaryText(auth.register.password, msg(errors.password)) }] : []),
    ...(errors.terms ? [{ field: "terms" as const, text: msg(errors.terms) }] : []),
    ...(formError ? [{ text: msg(formError) }] : []),
  ];
  const id = (k: string) => `invite-${k}`;
  return (
    <form
      action={submit}
      noValidate
      className="v2-auth-form"
      onSubmit={(e) => {
        if (!setup) return;
        const fd = new FormData(e.currentTarget);
        const found = validateAuth("invite", { password: String(fd.get("password") ?? ""), terms: fd.get("terms") === "on" });
        if (Object.keys(found).length) {
          e.preventDefault();
          setErrors(found);
          setTick((t) => t + 1);
        }
      }}
      onInput={(e) => {
        const n = (e.target as HTMLInputElement).name as "password";
        if (errors[n]) setErrors((p) => ({ ...p, [n]: undefined }));
      }}
    >
      <ErrorSummary messages={messages} focusTick={tick} v={v} idFor={id} />
      <p className="v2-body">{setup ? c.setup : c.confirm}</p>
      {setup ? (
        <>
          <Field id={id("password")} label={auth.register.password} hint={auth.register.passwordHint} error={errors.password ? msg(errors.password) : undefined} required>
            <PasswordInput v={v} name="password" autoComplete="new-password" maxLength={200} />
          </Field>
          <div className="v2-auth-terms">
            <Checkbox
              id={id("terms")}
              name="terms"
              label={auth.register.terms}
              aria-invalid={errors.terms ? true : undefined}
              aria-describedby={errors.terms ? `${id("terms")}-error` : undefined}
              onCheckedChange={() => errors.terms && setErrors((p) => ({ ...p, terms: undefined }))}
            />
            {errors.terms ? (
              <p className="v2-field-error" id={`${id("terms")}-error`}>
                <CircleAlert aria-hidden="true" />
                <span>{msg(errors.terms)}</span>
              </p>
            ) : null}
            <a className="v2-btn v2-btn--link" href={`${locale === "en" ? "" : `/${locale}`}/terms`} target="_blank" rel="noreferrer">
              {auth.register.legal}
            </a>
          </div>
        </>
      ) : null}
      <Button type="submit" block loading={pending}>
        {c.accept}
      </Button>
    </form>
  );
}
