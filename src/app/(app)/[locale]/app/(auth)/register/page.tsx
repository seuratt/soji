import { isAppAdmissionsOpen } from "@/lib/app/settings";
import { entrySlug } from "@/lib/app/preparation";
import { STATEMENT_COPY } from "@/lib/app/copy-statement";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/app/auth-forms";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { getLearner } from "@/lib/academy/session";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { AUTH_V2_COPY } from "@/lib/app/copy-auth-v2";
import { AuthHeading } from "@/components/app/v2/screens/auth/auth-shell";
import { RegisterFormV2 } from "@/components/app/v2/screens/auth/auth-forms";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const c = APP_AUTH_COPY[appLocale((await params).locale)];
  return { title: { absolute: c.register.title } };
}

export default async function RegisterPage({ params, searchParams }: { searchParams: Promise<{job?: string}>; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const l = appLocale(locale);
  const job = entrySlug((await searchParams).job);
  const next = appPath(l, job ? `/prepare?job=${job}` : "");
  if (await getLearner()) redirect(next);
  const c = APP_AUTH_COPY[l];
  const intakeOpen = await isAppAdmissionsOpen();
  // Subscription terms are pending (APP-003); the site terms + privacy apply until then.
  const legalHref = `${l === "en" ? "" : `/${l}`}/terms`;
  const loginHref = job ? appPath(l, `/login?next=${encodeURIComponent(next)}`) : appPath(l, "/login");
  if ((await currentUiVersion()) === "v2" && pageReady("auth")) {
    // APP-534: v2 card, no upsell (the intro says what the account is for). Same action and honeypot.
    const v = AUTH_V2_COPY[l];
    return (
      <>
        <AuthHeading title={c.register.title} intro={intakeOpen ? v.registerIntro : undefined} />
        {intakeOpen ? (
          <RegisterFormV2 c={c} v={v} locale={l} legalHref={legalHref} job={job} />
        ) : (
          <p role="status" className="v2-body">
            {v.paused}
          </p>
        )}
        <nav className="v2-auth-foot" aria-label={c.register.have}>
          <p className="v2-meta">
            {c.register.have}{" "}
            <Link className="v2-btn v2-btn--link" href={loginHref}>
              {c.register.login}
            </Link>
          </p>
        </nav>
      </>
    );
  }
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">{c.register.title}</h1>
      {!intakeOpen ? <p className="mt-1 text-sm text-muted-foreground">{c.errors.pilot_intake_paused}</p> : (
        <>
          <p className="mt-1 mb-5 text-sm text-muted-foreground">{c.register.intro}</p>
          {!job && <p className="mb-4"><Link className="text-sm font-medium text-brand underline-offset-4 hover:underline" href={appPath(l,"/preview")}>{STATEMENT_COPY[l].paste.tryIt}</Link></p>}
          <RegisterForm job={job} c={c} locale={l} legalHref={legalHref} />
        </>
      )}
      <p className="mt-4 text-sm text-muted-foreground">
        {c.register.have}{" "}
        <Link href={job ? appPath(l, `/login?next=${encodeURIComponent(next)}`) : appPath(l, "/login")} className="font-medium text-brand underline-offset-4 hover:underline">
          {c.register.login}
        </Link>
      </p>
    </>
  );
}
