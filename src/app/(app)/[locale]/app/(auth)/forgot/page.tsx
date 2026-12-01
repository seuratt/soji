import Link from "next/link";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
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
