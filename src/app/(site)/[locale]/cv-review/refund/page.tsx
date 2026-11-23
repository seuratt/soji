import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { cvMessages } from "@/lib/cv/i18n";
import { cvAlternates, cvSocial } from "@/lib/cv/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const m = cvMessages(locale).cv;
  const r = m.paid.refundPage;
  const alt = cvAlternates(locale, "cv-review/refund");
  return { title: r.title, description: r.p1, ...alt, robots: alt.robots ?? { index: true, follow: true }, ...cvSocial(locale, "cv-review/refund", r.title, r.p1, m.meta.ogTag) };
}

export default async function RefundPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const r = cvMessages(locale).cv.paid.refundPage;
  return (
    <Container className="py-14 sm:py-20">
      <article className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl font-semibold text-text">{r.title}</h1>
        <div className="mt-6 space-y-4 text-text-muted">
          {[r.p1, r.p2, r.p3, r.p4, r.p5].map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
        <Link href="/cv-review" className="mt-8 inline-flex min-h-11 items-center text-sm font-semibold text-accent-strong underline">{r.back}</Link>
      </article>
    </Container>
  );
}
