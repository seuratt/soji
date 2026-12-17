import Link from "next/link";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { AUTH_V2_COPY } from "@/lib/app/copy-auth-v2";
import { EXTERNAL_SUPPORT_COPY } from "@/lib/app/copy-support-external";
import { externalSupportPath } from "@/lib/app/support-mail";
import { AuthHeading } from "@/components/app/v2/screens/auth/auth-shell";
import { ForgotFormV2 } from "@/components/app/v2/screens/auth/auth-forms";
import { PASSWORD_AUTH_COPY } from "@/lib/app/copy-password-auth";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const c = APP_AUTH_COPY[appLocale((await params).locale)];
  return { title: { absolute: c.forgot.title } };
}

export default async function ForgotPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ create?: string }> }) {
  const l = appLocale((await params).locale);
  // Pedro 17/12: accounts made with an e-mail code set their first password through the same link.
  const create = (await searchParams).create === "1";
  const c = APP_AUTH_COPY[l];
  const v = AUTH_V2_COPY[l];
  return (
    <>
      <AuthHeading title={create ? PASSWORD_AUTH_COPY[l].createTitle : c.forgot.title} intro={create ? PASSWORD_AUTH_COPY[l].createIntro : c.forgot.intro} />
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
