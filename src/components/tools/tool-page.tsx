import { Container } from "@/components/container";
import { breadcrumbJsonLd, jsonLdString, localizedUrl } from "@/lib/seo";
import type { ToolsCopy } from "@/lib/tools/copy";

/** Shared frame of a public tool page: breadcrumb + WebApplication JSON-LD, heading and intro (spec 2026-11-18 §15). */
export function ToolPage({ locale, t, path, eyebrow, title, titleSerif, intro, children, wide }: { locale: string; t: ToolsCopy; path: string; eyebrow: string; title: string; titleSerif?: string; intro: string; children: React.ReactNode; wide?: boolean }) {
  const url = localizedUrl(locale, path);
  const jsonLd = [
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: t.hub.eyebrow, url: localizedUrl(locale, "/tools") },
      { name: eyebrow, url },
    ]),
    { "@context": "https://schema.org", "@type": "WebApplication", name: titleSerif ? `${title} ${titleSerif}` : title, url, applicationCategory: "FinanceApplication", operatingSystem: "Web", isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" } },
  ];
  return (
    <Container className={wide ? "max-w-5xl py-14 sm:py-20" : "max-w-3xl py-14 sm:py-20"}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <p className="text-sm font-medium text-accent-strong">{eyebrow}</p>
      <h1 className="mt-3 text-[clamp(30px,5vw,48px)] leading-[1.08] font-semibold tracking-[-0.035em] text-balance">
        {title} {titleSerif && <span className="text-text-muted">{titleSerif}</span>}
      </h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-text-muted">{intro}</p>
      <div className="mt-8">{children}</div>
    </Container>
  );
}
