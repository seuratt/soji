import Link from "next/link";
import { hasSupabaseRecovery, usingSupabaseAuth } from "@/lib/app/supabase-auth";
import { ResetForm } from "@/components/app/auth-forms";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { AUTH_V2_COPY } from "@/lib/app/copy-auth-v2";
import { AuthHeading } from "@/components/app/v2/screens/auth/auth-shell";
import { ResetFormV2 } from "@/components/app/v2/screens/auth/auth-forms";
import { resetTokenUsable } from "@/lib/app/reset-token";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const c = APP_AUTH_COPY[appLocale((await params).locale)];
  return { title: { absolute: c.reset.title }, referrer: "no-referrer" as const };
}

export default async function ResetPage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  const l = appLocale(locale);
  const c = APP_AUTH_COPY[l];
  const valid = !usingSupabaseAuth() || (token === "auth" && await hasSupabaseRecovery());
  if ((await currentUiVersion()) === "v2" && pageReady("auth")) {
    const v = AUTH_V2_COPY[l];
    // APP-534 QA M1: the link is checked on load (read-only); an expired or used one says so before any typing.
    const usable = usingSupabaseAuth() ? valid : await resetTokenUsable(token);
    return usable ? (
      <>
        <AuthHeading title={c.reset.title} />
        <ResetFormV2 c={c} v={v} token={token} />
      </>
    ) : (
      <>
        <AuthHeading title={v.resetInvalidTitle} intro={c.reset.invalid} />
        <Link className="v2-btn v2-btn--primary v2-btn--block" href={appPath(l, "/forgot")}>
          {v.newLink}
        </Link>
      </>
    );
  }
  return (
    <>
      <h1 className="mb-5 text-xl font-semibold tracking-tight">{c.reset.title}</h1>
      {valid ? <ResetForm c={c} token={token} /> : (
        <>
          <p role="alert" className="text-sm text-destructive">{c.errors.invalid_input}</p>
          <Link href={appPath(l, "/forgot")} className="mt-4 block text-sm text-brand underline">{c.login.forgot}</Link>
        </>
      )}
    </>
  );
}
