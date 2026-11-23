import { ExternalSupportLink } from "@/components/app/external-support-link";
import Link from "next/link";
import { ForgotForm } from "@/components/app/auth-forms";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const c = APP_AUTH_COPY[appLocale((await params).locale)];
  return { title: { absolute: c.forgot.title } };
}

export default async function ForgotPage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const c = APP_AUTH_COPY[l];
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
