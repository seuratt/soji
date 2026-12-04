import { isAppAdmissionsOpen } from "@/lib/app/settings";
import Link from "next/link";
import { redirect } from "next/navigation";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { safeNext } from "@/lib/app/auth-helpers";
import { getLearner } from "@/lib/academy/session";
import { AUTH_V2_COPY } from "@/lib/app/copy-auth-v2";
import { availableSocialProviders } from "@/lib/app/supabase-auth";
import { EXTERNAL_SUPPORT_COPY } from "@/lib/app/copy-support-external";
import { externalSupportPath } from "@/lib/app/support-mail";
import { AuthHeading } from "@/components/app/v2/screens/auth/auth-shell";
import { LoginFormV2, SocialLoginV2 } from "@/components/app/v2/screens/auth/auth-forms";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const c = APP_AUTH_COPY[appLocale((await params).locale)];
  return { title: { absolute: c.login.title } };
}

export default async function LoginPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string; reset?: string; auth?: string }> }) {
  const { locale } = await params;
  const { next, reset, auth } = await searchParams;
  const l = appLocale(locale);
  if (await getLearner()) redirect(safeNext(next) ?? appPath(l));
  const c = APP_AUTH_COPY[l];
  const intakeOpen = await isAppAdmissionsOpen();
  // APP-534: v2 card. Same action, same links; a bad social round-trip shows in the form's summary area.
  const v = AUTH_V2_COPY[l];
  const nextSafe = safeNext(next) ?? undefined;
  return (
    <>
      <AuthHeading title={c.login.title} intro={c.login.intro} />
      <LoginFormV2 c={c} v={v} locale={l} next={nextSafe} notice={reset ? c.login.resetDone : auth === "confirmed" ? c.login.confirmed : undefined} pageError={auth === "error" ? "generic" : undefined} />
      <SocialLoginV2 providers={availableSocialProviders()} locale={l} next={nextSafe} v={v} />
      <nav className="v2-auth-foot" aria-label={v.help}>
        <Link className="v2-btn v2-btn--link" href={appPath(l, "/forgot")}>
          {c.login.forgot}
        </Link>
        {intakeOpen ? (
          <p className="v2-meta">
            {c.login.none}{" "}
            <Link className="v2-btn v2-btn--link" href={appPath(l, "/register")}>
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
