"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { inspectInvitation, redeemInvitation } from "@/app/actions/app-invitation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { appPath, type AppLocale } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { invitationCopy } from "@/lib/app/copy-invitations";

type Invite = { token: string; mode: Awaited<ReturnType<typeof inspectInvitation>>; id: number };
type Props = { locale: AppLocale; help: React.ReactNode };

export function InvitationAcceptance({ locale, help }: Props) {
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
    return () => { request++; window.removeEventListener("hashchange", load); };
  }, []);

  return invite
    ? <InvitationRedemption key={invite.id} invite={invite} locale={locale} help={help} />
    : <p role="status" className="text-sm text-muted-foreground">{invitationCopy[locale].loading}</p>;
}

function InvitationRedemption({ invite, locale, help }: Props & { invite: Invite }) {
  const [state, submit, pending] = useActionState(
    async (_: Awaited<ReturnType<typeof redeemInvitation>> | null, form: FormData) => {
      form.set("token", window.location.hash === `#${invite.token}` ? invite.token : "");
      return redeemInvitation(form);
    },
    null,
  );
  const accepted = state?.result === "accepted";

  useEffect(() => {
    if (accepted) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [accepted]);

  const c = invitationCopy[locale];
  const auth = APP_AUTH_COPY[locale];
  const invalid = invite.mode === "invalid" || state?.result === "invalid";
  const paused = invite.mode === "paused" || state?.result === "paused";
  const different = invite.mode === "differentAccount" || state?.result === "differentAccount";
  const signIn = invite.mode === "signIn" || state?.result === "signIn";
  const setup = invite.mode === "setup" || ["too_short", "too_weak", "too_long", "consent"].some(problem => state?.result === problem);

  if (accepted) return (
    <div className="grid gap-4">
      <p role="status" className="text-sm">{c.accepted}</p>
      <Button asChild className="w-fit">
        <Link href={appPath(locale, state.signedIn ? "" : "/login")} prefetch={false}>{state.signedIn ? auth.verify.go : auth.login.submit}</Link>
      </Button>
    </div>
  );
  if (invalid || paused || different || signIn) return (
    <div className="grid gap-3">
      <p role="alert" className="text-sm">{invalid ? c.invalid : paused ? c.paused : signIn ? c.signIn : c.differentAccount}</p>
      <Link href={appPath(locale, "/login")} className="text-sm underline underline-offset-4">{auth.login.submit}</Link>
      {signIn && <Link href={appPath(locale, "/forgot")} className="text-sm underline underline-offset-4">{auth.login.forgot}</Link>}
      {help}
    </div>
  );
  return (
    <form action={submit} className="grid gap-4">
      <p className="text-sm text-muted-foreground">{setup ? c.setup : c.confirm}</p>
      {setup && <>
        <div className="grid gap-2">
          <Label htmlFor="invitation-password">{auth.register.password}</Label>
          <Input id="invitation-password" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={200}
            required aria-describedby="invitation-password-hint" />
          <p id="invitation-password-hint" className="text-xs text-muted-foreground">{auth.register.passwordHint}</p>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="terms" required className="mt-0.5 size-4 shrink-0" />
          <span>{auth.register.terms}</span>
        </label>
        <a href={`${locale === "en" ? "" : `/${locale}`}/terms`} target="_blank" rel="noreferrer" className="text-sm underline underline-offset-4">{auth.register.legal}</a>
      </>}
      {state?.result && <p role="alert" className="text-sm font-medium text-destructive">{auth.errors[state.result] ?? auth.errors.generic}</p>}
      <Button type="submit" disabled={pending}>{c.accept}</Button>
    </form>
  );
}
