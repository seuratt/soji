import { ExternalSupportLink } from "@/components/app/external-support-link";
import { getLearner } from "@/lib/academy/session";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { appConfirmEmail } from "@/app/actions/app-auth";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { AUTH_V2_COPY } from "@/lib/app/copy-auth-v2";
import { EXTERNAL_SUPPORT_COPY } from "@/lib/app/copy-support-external";
import { externalSupportPath } from "@/lib/app/support-mail";

export const dynamic = "force-dynamic";
/** APP-534 QA M2: v2 names the tab ("E-mail confirmado"-style page title); v1 keeps the default "SOJI". */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const v2 = (await currentUiVersion()) === "v2" && pageReady("auth");
  return { referrer: "no-referrer" as const, ...(v2 ? { title: AUTH_V2_COPY[appLocale((await params).locale)].verifyDocTitle } : {}) };
}

export default async function VerifyPage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  const l = appLocale(locale);
  const c = APP_AUTH_COPY[l];
  const ok = await appConfirmEmail(token);
  const account=ok?await getLearner():null;
  if ((await currentUiVersion()) === "v2" && pageReady("auth")) {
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
  return (
    <div className="text-center">
      {ok ? <CheckCircle2 className="mx-auto size-10 text-success" aria-hidden /> : <XCircle className="mx-auto size-10 text-destructive" aria-hidden />}
      <p className="mt-3 font-medium">{ok ? c.verify.ok : c.verify.invalid}</p>
      <Link href={appPath(l,account?.entryJobSlug?"/prepare":"")} className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-lg bg-brand-button font-medium text-white hover:bg-brand-button/90">
        {c.verify.go}
      </Link>
      <ExternalSupportLink locale={l} />
    </div>
  );
}
