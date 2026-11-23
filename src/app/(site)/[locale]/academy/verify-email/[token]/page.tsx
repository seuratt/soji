import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { confirmEmail } from "@/app/actions/academy-auth";
import { requireAcademy } from "@/lib/academy/gate";
import { academyLocale, academyPath } from "@/lib/academy/locale";
import { AUTH_COPY } from "@/lib/academy/copy-auth";

export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string; token: string }>;
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Opening the link only shows a button: mail scanners that open links must not use up the token. The click (a POST) confirms. */
export default async function VerifyEmailPage({ params, searchParams }: { params: Params; searchParams: Promise<{ done?: string }> }) {
  const { locale, token } = await params;
  const { done } = await searchParams;
  setRequestLocale(locale);
  await requireAcademy();
  const l = academyLocale(locale);
  const c = AUTH_COPY[l];
  async function confirm() {
    "use server";
    const ok = await confirmEmail(token);
    redirect(academyPath(l, `/academy/verify-email/${token}?done=${ok ? "1" : "0"}`));
  }
  return (
    <Container className="max-w-md py-12">
      {done === "1" ? (
        <>
          <p role="status" className="text-lg text-text">{c.verify.ok}</p>
          <p className="mt-6"><Link href="/academy/me" className="text-accent-strong underline">→</Link></p>
        </>
      ) : done === "0" ? (
        <>
          <p role="alert" className="text-lg text-danger">{c.verify.invalid}</p>
          <p className="mt-6"><Link href="/academy/login" className="text-accent-strong underline">{c.login.title}</Link></p>
        </>
      ) : (
        <form action={confirm}>
          <p className="text-lg text-text">{c.verify.pending}</p>
          <button type="submit" className="mt-6 inline-flex min-h-12 items-center justify-center rounded-full bg-accent-button px-8 text-base font-semibold text-white hover:opacity-90">{c.verify.confirm}</button>
        </form>
      )}
    </Container>
  );
}
