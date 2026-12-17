import { getAppSettings, isAppAdmissionsOpen } from "@/lib/app/settings";
import { passwordAuthOn, pwQuery } from "@/lib/app/password-auth";
import { PASSWORD_AUTH_COPY } from "@/lib/app/copy-password-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { safeNext } from "@/lib/app/auth-helpers";
import { getLearner } from "@/lib/academy/session";
import { AUTH_V2_COPY } from "@/lib/app/copy-auth-v2";
import { availableSocialProviders, usingSupabaseAuth } from "@/lib/app/supabase-auth";
import { invitesOn } from "@/lib/app/invites/service";
import { CodeAuthForm } from "@/components/app/v2/screens/auth/code-auth";
import { EXTERNAL_SUPPORT_COPY } from "@/lib/app/copy-support-external";
import { externalSupportPath } from "@/lib/app/support-mail";
import { AuthHeading } from "@/components/app/v2/screens/auth/auth-shell";
import { LoginFormV2, SocialLoginV2 } from "@/components/app/v2/screens/auth/auth-forms";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const c = APP_AUTH_COPY[appLocale((await params).locale)];
  return { title: { absolute: c.login.title } };
}

export default async function LoginPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string; reset?: string; auth?: string; pw?: string }> }) {
  const { locale } = await params;
  const { next, reset, auth, pw } = await searchParams;
  const l = appLocale(locale);
  if (await getLearner()) redirect(safeNext(next) ?? appPath(l));
  const c = APP_AUTH_COPY[l];
  const intakeOpen = await isAppAdmissionsOpen();
  // APP-534: v2 card. Same action, same links; a bad social round-trip shows in the form's summary area.
  const v = AUTH_V2_COPY[l];
  const nextSafe = safeNext(next) ?? undefined;
  const notice = reset ? c.login.resetDone : auth === "confirmed" ? c.login.confirmed : undefined;
  // Code sign-in (Pedro 2026-12-13): the default with Supabase Auth; "Use password" keeps the password form one tap away.
  // Password login (Pedro 17/12, switch password_auth): e-mail + password, no code.
  const passwords = passwordAuthOn(await getAppSettings(), { query: pwQuery(pw) });
  if (usingSupabaseAuth() && !passwords) {
    const prefix = l === "en" ? "" : `/${l}`;
    return (
      <>
        <AuthHeading title={v.codeTitle} intro={v.codeIntro} />
        <CodeAuthForm
          c={c}
          v={v}
          locale={l}
          next={nextSafe}
          notice={notice}
          pageError={auth === "error" ? "generic" : undefined}
          startWithPassword={!!reset || auth === "confirmed"}
          invites={intakeOpen && (await invitesOn().catch(() => false))}
          termsHref={`${prefix}/terms`}
          privacyHref={`${prefix}/privacy`}
          forgotHref={appPath(l, "/forgot")}
        />
        <SocialLoginV2 providers={availableSocialProviders()} locale={l} next={nextSafe} v={v} />
        <nav className="v2-auth-foot v3-auth-foot" aria-label={v.help}>
          <Link className="v2-btn v2-btn--link" href={externalSupportPath(l)}>
            {EXTERNAL_SUPPORT_COPY[l].title}
          </Link>
        </nav>
      </>
    );
  }
  return (
    <>
      <AuthHeading title={c.login.title} intro={c.login.intro} />
      <LoginFormV2 c={c} v={v} locale={l} next={nextSafe} notice={notice} pageError={auth === "error" ? "generic" : undefined} />
      <SocialLoginV2 providers={availableSocialProviders()} locale={l} next={nextSafe} v={v} />
      <nav className="v2-auth-foot" aria-label={v.help}>
        <Link className="v2-btn v2-btn--link" href={appPath(l, "/forgot")}>
          {c.login.forgot}
        </Link>
        {passwords ? (
          <p className="v2-meta" data-testid="login-create-password">
            {PASSWORD_AUTH_COPY[l].noPassword}{" "}
            <Link className="v2-btn v2-btn--link" href={appPath(l, "/forgot?create=1")}>
              {PASSWORD_AUTH_COPY[l].createLink}
            </Link>
          </p>
        ) : null}
        {intakeOpen ? (
          <p className="v2-meta">
            {c.login.none}{" "}
            <Link className="v2-btn v2-btn--link" href={appPath(l, passwords && pw ? "/register?pw=1" : "/register")}>
              {c.login.signup}
            </Link>
          </p>
        ) : null}
        <Link className="v2-btn v2-btn--link" href={externalSupportPath(l)}>
          {EXTERNAL_SUPPORT_COPY[l].title}
        </Link>
      </nav>
    </>
  );
}
