import { ExternalSupportLink } from "@/components/app/external-support-link";
import { getLearner } from "@/lib/academy/session";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { appConfirmEmail } from "@/app/actions/app-auth";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";

export const dynamic = "force-dynamic";
export const metadata = { referrer: "no-referrer" as const };

export default async function VerifyPage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  const l = appLocale(locale);
  const c = APP_AUTH_COPY[l];
  const ok = await appConfirmEmail(token);
  const account=ok?await getLearner():null;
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
