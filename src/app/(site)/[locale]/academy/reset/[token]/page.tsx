import { hasSupabaseRecovery, usingSupabaseAuth } from "@/lib/app/supabase-auth";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { requireAcademy } from "@/lib/academy/gate";
import { academyLocale } from "@/lib/academy/locale";
import { AUTH_COPY } from "@/lib/academy/copy-auth";
import { ResetForm } from "@/components/academy/auth-forms";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/academy/crypto";
import { isPast } from "@/lib/academy/access";

export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string; token: string }>;
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ResetPage({ params }: { params: Params }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  await requireAcademy();
  const c = AUTH_COPY[academyLocale(locale)];
  const usingAuth = usingSupabaseAuth();
  const t = !usingAuth && /^[a-f0-9]{64}$/.test(token) ? await prisma.academyAuthToken.findUnique({ where: { tokenHash: hashToken(token) } }) : null;
  const valid = usingAuth ? token === "auth" && await hasSupabaseRecovery() : !!t && t.purpose === "reset_password" && !t.usedAt && !isPast(t.expiresAt);
  return (
    <Container className="max-w-md py-12">
      <h1 className="font-display text-3xl font-semibold text-text">{c.reset.title}</h1>
      {valid ? (
        <div className="mt-8 rounded-3xl bg-surface p-6"><ResetForm c={c} token={token} /></div>
      ) : (
        <>
          <p role="alert" className="mt-6 text-danger">{c.reset.invalid}</p>
          <p className="mt-4 text-sm"><Link href="/academy/forgot" className="text-accent-strong underline">{c.forgot.submit}</Link></p>
        </>
      )}
    </Container>
  );
}
