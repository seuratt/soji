import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { requireAcademy } from "@/lib/academy/gate";
import { academyLocale } from "@/lib/academy/locale";
import { AUTH_COPY } from "@/lib/academy/copy-auth";
import { ForgotForm } from "@/components/academy/auth-forms";

export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string }>;
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ForgotPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAcademy();
  const c = AUTH_COPY[academyLocale(locale)];
  return (
    <Container className="max-w-md py-12">
      <h1 className="font-display text-3xl font-semibold text-text">{c.forgot.title}</h1>
      <p className="mt-3 text-text-muted">{c.forgot.intro}</p>
      <div className="mt-8 rounded-3xl bg-surface p-6"><ForgotForm c={c} locale={academyLocale(locale)} /></div>
      <p className="mt-6 text-sm"><Link href="/academy/login" className="text-accent-strong underline">{c.forgot.back}</Link></p>
    </Container>
  );
}
