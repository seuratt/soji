import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { BadgeCheck, ShieldAlert } from "lucide-react";
import { Container } from "@/components/container";
import { appDb } from "@/lib/app/db";
import { isCertificateCode } from "@/lib/academy/crypto";
import { publicName, COURSE_NAME } from "@/lib/academy/certificate";
import { LEARN_COPY } from "@/lib/academy/copy-learn";
import { academyLocale } from "@/lib/academy/locale";
import { createRateLimiter } from "@/lib/rate-limit";
import { senderIp } from "@/lib/academy/session";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string; code: string }>;
const limit = createRateLimiter({ limit: 60, windowMs: 3_600_000, globalLimit: 5000 });

async function load(code: string) {
  if (!isCertificateCode(code)) return null;
  return appDb().academyCertificate.findUnique({ where: { code }, include: { learner: { select: { showFullName: true } } } });
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, code } = await params;
  const cert = await load(code);
  const c = LEARN_COPY[academyLocale(locale)].verify;
  const valid = !!cert && !cert.revokedAt;
  const title = `${valid ? c.valid : cert ? c.revoked : c.notFound} · ${COURSE_NAME}`;
  const img = absoluteUrl(`/og/page?title=${encodeURIComponent(COURSE_NAME)}&tag=${encodeURIComponent(valid ? c.valid : "SOJI Academy")}&foot=${encodeURIComponent("SOJI Academy")}`);
  // Fetchable by LinkedIn for the preview, but not for search engines.
  return { title, robots: { index: false, follow: false }, openGraph: { title, type: "website", images: [{ url: img, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", images: [img] } };
}

export default async function VerifyPage({ params }: { params: Params }) {
  const { locale, code } = await params;
  setRequestLocale(locale);
  const c = LEARN_COPY[academyLocale(locale)].verify;
  if (!limit.check(await senderIp()).ok) return <Container className="max-w-xl py-16"><p role="alert">429</p></Container>;
  const cert = await load(code);
  if (!cert) return (
    <Container className="max-w-xl py-16">
      <div className="rounded-3xl bg-surface p-8"><p className="flex items-center gap-3 text-lg font-semibold text-text"><ShieldAlert className="size-6 text-text-muted" aria-hidden />{c.notFound}</p></div>
    </Container>
  );
  const revoked = !!cert.revokedAt;
  const replaced = revoked && !!cert.replacedById;
  const name = publicName(cert, cert.learner.showFullName) || c.anonymous;
  const date = new Intl.DateTimeFormat(academyLocale(locale), { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(cert.issuedAt);
  return (
    <Container className="max-w-xl py-16">
      <div className="rounded-3xl bg-surface p-8">
        <p className={`flex items-center gap-3 text-xl font-semibold ${revoked ? "text-warning" : "text-success"}`}>
          {revoked ? <ShieldAlert className="size-6" aria-hidden /> : <BadgeCheck className="size-6" aria-hidden />}
          {replaced ? c.replaced : revoked ? c.revoked : c.valid}
        </p>
        <dl className="mt-6 grid gap-4 text-text sm:grid-cols-2">
          <div><dt className="text-sm text-text-muted">{c.holder}</dt><dd className="mt-1 text-lg">{name}</dd></div>
          <div><dt className="text-sm text-text-muted">{c.course}</dt><dd className="mt-1 text-lg">{COURSE_NAME}</dd></div>
          <div><dt className="text-sm text-text-muted">{c.issued}</dt><dd className="mt-1">{date}</dd></div>
          <div><dt className="text-sm text-text-muted">{c.version}</dt><dd className="mt-1">{cert.courseVersion}</dd></div>
          <div className="sm:col-span-2"><dt className="text-sm text-text-muted">{c.code}</dt><dd className="mt-1 font-mono">{cert.code}</dd></div>
        </dl>
        <p className="mt-6 border-t border-line pt-4 text-xs text-text-muted">{c.note}</p>
      </div>
    </Container>
  );
}
