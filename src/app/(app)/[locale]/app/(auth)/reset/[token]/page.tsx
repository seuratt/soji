import Link from "next/link";
import { hasSupabaseRecovery, usingSupabaseAuth } from "@/lib/app/supabase-auth";
import { ResetForm } from "@/components/app/auth-forms";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const c = APP_AUTH_COPY[appLocale((await params).locale)];
  return { title: { absolute: c.reset.title }, referrer: "no-referrer" as const };
}

export default async function ResetPage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  const l = appLocale(locale);
  const c = APP_AUTH_COPY[l];
  const valid = !usingSupabaseAuth() || (token === "auth" && await hasSupabaseRecovery());
  return (
    <>
      <h1 className="mb-5 text-xl font-semibold tracking-tight">{c.reset.title}</h1>
      {valid ? <ResetForm c={c} token={token} /> : (
        <>
          <p role="alert" className="text-sm text-destructive">{c.errors.invalid_input}</p>
          <Link href={appPath(l, "/forgot")} className="mt-4 block text-sm text-brand underline">{c.login.forgot}</Link>
        </>
      )}
    </>
  );
}
