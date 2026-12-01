import { getLearner } from "@/lib/academy/session";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { appConfirmEmail } from "@/app/actions/app-auth";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { AUTH_V2_COPY } from "@/lib/app/copy-auth-v2";
import { EXTERNAL_SUPPORT_COPY } from "@/lib/app/copy-support-external";
import { externalSupportPath } from "@/lib/app/support-mail";

export const dynamic = "force-dynamic";
/** APP-534 QA M2: the tab is named ("E-mail confirmado"-style page title). */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { referrer: "no-referrer" as const, title: AUTH_V2_COPY[appLocale((await params).locale)].verifyDocTitle };
}

export default async function VerifyPage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  const l = appLocale(locale);
  const c = APP_AUTH_COPY[l];
  const ok = await appConfirmEmail(token);
  const account=ok?await getLearner():null;
  // APP-534: the result in one line, an icon that is never the only signal, one primary.
  const v = AUTH_V2_COPY[l];
  return (
    <div className="v2-auth-result">
      <span className="v2-auth-result-icon" data-tone={ok ? "ok" : "no"} aria-hidden="true">
        {ok ? <CheckCircle2 /> : <XCircle />}
      </span>
      <h1 className="v2-title">{ok ? v.verifyOkTitle : v.verifyBadTitle}</h1>
      <p role={ok ? "status" : "alert"} className="v2-body">{ok ? c.verify.ok : c.verify.invalid}</p>
      <Link className="v2-btn v2-btn--primary v2-btn--block" href={appPath(l, account?.entryJobSlug ? "/prepare" : "")}>
        {c.verify.go}
      </Link>
      <Link className="v2-btn v2-btn--link" href={externalSupportPath(l)}>
        {EXTERNAL_SUPPORT_COPY[l].title}
      </Link>
    </div>
  );
}
