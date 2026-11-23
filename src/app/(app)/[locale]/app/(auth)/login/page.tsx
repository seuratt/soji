import { isSupportPilotIntakeOpen } from "@/lib/app/settings";
import { ExternalSupportLink } from "@/components/app/external-support-link";
import { SocialLogin } from "@/components/app/social-login";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/app/auth-forms";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { safeNext } from "@/lib/app/auth-helpers";
import { getLearner } from "@/lib/academy/session";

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
  const intakeOpen = await isSupportPilotIntakeOpen();
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">{c.login.title}</h1>
      <p className="mt-1 mb-5 text-sm text-muted-foreground">{c.login.intro}</p>
      {auth === "error" && <p role="alert" className="mb-4 text-sm text-destructive">{c.errors.generic}</p>}
      <LoginForm c={c} locale={l} next={safeNext(next) ?? undefined} notice={reset ? c.login.resetDone : undefined} />
      <SocialLogin area="app" locale={l} next={safeNext(next) ?? undefined} />
      <p className="mt-4 text-sm">
        <Link href={appPath(l, "/forgot")} className="text-brand underline-offset-4 hover:underline">
          {c.login.forgot}
        </Link>
      </p>
      {intakeOpen && <p className="mt-2 text-sm text-muted-foreground">
        {c.login.none}{" "}
        <Link href={appPath(l, "/register")} className="font-medium text-brand underline-offset-4 hover:underline">
          {c.login.signup}
        </Link>
      </p>}
      <ExternalSupportLink locale={l} />
    </>
  );
}
