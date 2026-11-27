import { ExternalSupportLink } from "@/components/app/external-support-link";
import Link from "next/link";
import { ForgotForm } from "@/components/app/auth-forms";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { AUTH_V2_COPY } from "@/lib/app/copy-auth-v2";
import { EXTERNAL_SUPPORT_COPY } from "@/lib/app/copy-support-external";
import { externalSupportPath } from "@/lib/app/support-mail";
import { AuthHeading } from "@/components/app/v2/screens/auth/auth-shell";
import { ForgotFormV2 } from "@/components/app/v2/screens/auth/auth-forms";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const c = APP_AUTH_COPY[appLocale((await params).locale)];
  return { title: { absolute: c.forgot.title } };
}

export default async function ForgotPage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const c = APP_AUTH_COPY[l];
  if ((await currentUiVersion()) === "v2" && pageReady("auth")) {
    const v = AUTH_V2_COPY[l];
    return (
      <>
        <AuthHeading title={c.forgot.title} intro={c.forgot.intro} />
        <ForgotFormV2 c={c} v={v} locale={l} />
        <nav className="v2-auth-foot" aria-label={v.help}>
          <Link className="v2-btn v2-btn--link" href={appPath(l, "/login")}>
            {c.forgot.back}
          </Link>
          <Link className="v2-btn v2-btn--link" href={externalSupportPath(l)}>
            {EXTERNAL_SUPPORT_COPY[l].title}
          </Link>
        </nav>
      </>
    );
  }
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">{c.forgot.title}</h1>
      <p className="mt-1 mb-5 text-sm text-muted-foreground">{c.forgot.intro}</p>
      <ForgotForm c={c} locale={l} />
      <p className="mt-4 text-sm">
        <Link href={appPath(l, "/login")} className="text-brand underline-offset-4 hover:underline">
          {c.forgot.back}
        </Link>
      </p>
      <ExternalSupportLink locale={l} />
    </>
  );
}
