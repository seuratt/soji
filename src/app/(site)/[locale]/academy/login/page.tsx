import { SocialLogin } from "@/components/app/social-login";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { requireAcademy } from "@/lib/academy/gate";
import { academyLocale } from "@/lib/academy/locale";
import { AUTH_COPY } from "@/lib/academy/copy-auth";
import { LoginForm } from "@/components/academy/auth-forms";

export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string }>;
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function LoginPage({ params, searchParams }: { params: Params; searchParams: Promise<{ reset?: string; auth?: string }> }) {
  const { locale } = await params;
  const { reset, auth } = await searchParams;
  setRequestLocale(locale);
  await requireAcademy();
  const c = AUTH_COPY[academyLocale(locale)];
  return (
    <Container className="max-w-md py-12">
      <h1 className="font-display text-3xl font-semibold text-text">{c.login.title}</h1>
      <div className="mt-8 rounded-3xl bg-surface p-6">
        {auth === "error" && <p role="alert" className="mb-4 text-sm text-danger">{c.errors.generic}</p>}
        <LoginForm c={c} locale={academyLocale(locale)} notice={reset ? c.reset.done : undefined} />
        <SocialLogin area="academy" locale={academyLocale(locale)} />
      </div>
      <p className="mt-6 text-sm"><Link href="/academy/forgot" className="text-accent-strong underline">{c.login.forgot}</Link></p>
      <p className="mt-2 text-sm text-text-muted">{c.login.none} <Link href="/academy/signup" className="text-accent-strong underline">{c.login.signup}</Link></p>
    </Container>
  );
}
