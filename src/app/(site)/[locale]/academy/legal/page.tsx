import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { academyVisible } from "@/lib/academy/gate";
import { academyLocale } from "@/lib/academy/locale";
import { LEGAL_COPY } from "@/lib/academy/copy-legal";
import { cvAlternates } from "@/lib/cv/seo";

export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  return { title: LEGAL_COPY[academyLocale(locale)].title, ...cvAlternates(locale, "academy/legal") };
}

/** Inline **bold** labels inside a paragraph. */
const inline = (text: string) => text.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : p));

export default async function AcademyLegalPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (!(await academyVisible())) notFound();
  const c = LEGAL_COPY[academyLocale(locale)];
  return (
    <Container className="py-14 sm:py-20">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">{c.title}</h1>
        <p className="mt-2 text-sm text-text-muted">{c.updated}</p>
        <p className="mt-4 text-text-muted">{c.intro}</p>
        <div className="prose-article mt-8">
          {c.body.map((p, i) => (p.startsWith("## ") ? <h2 key={i}>{p.slice(3)}</h2> : <p key={i}>{inline(p)}</p>))}
        </div>
        <p className="mt-8 flex flex-wrap gap-4 text-sm"><Link href="/privacy" className="text-accent-strong underline">{c.related.privacy}</Link><Link href="/terms" className="text-accent-strong underline">{c.related.terms}</Link></p>
      </div>
    </Container>
  );
}
