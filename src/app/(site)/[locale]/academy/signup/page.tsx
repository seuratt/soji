import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { requireAcademy } from "@/lib/academy/gate";
import { academyLocale } from "@/lib/academy/locale";
import { AUTH_COPY } from "@/lib/academy/copy-auth";
import { SignupForm } from "@/components/academy/auth-forms";

export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string }>;
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function SignupPage({ params, searchParams }: { params: Params; searchParams: Promise<{ src?: string }> }) {
  const { locale } = await params;
  const { src = "" } = await searchParams;
  setRequestLocale(locale);
  await requireAcademy();
  const c = AUTH_COPY[academyLocale(locale)];
  return (
    <Container className="max-w-md py-12">
      <h1 className="font-display text-3xl font-semibold text-text">{c.signup.title}</h1>
      <p className="mt-3 text-text-muted">{c.signup.intro}</p>
      <div className="mt-8 rounded-3xl bg-surface p-6">
        <SignupForm c={c} locale={academyLocale(locale)} src={src.toLowerCase().replace(/[^a-z0-9._:/-]/g, "").slice(0, 80)} />
      </div>
      <p className="mt-6 text-sm text-text-muted">{c.signup.have} <Link href="/academy/login" className="text-accent-strong underline">{c.signup.login}</Link></p>
    </Container>
  );
}
