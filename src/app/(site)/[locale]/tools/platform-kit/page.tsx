import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { NewsletterForm } from "@/components/newsletter-form";
import { KIT_CHECKED, kitFor } from "@/lib/tools/kit";
import { localizedPath, socialImages } from "@/lib/seo";

type Params = Promise<{ locale: string }>;

export function generateStaticParams() {
  return [];
}

const KIT_LOCALES = ["en", "pt", "es"];

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const k = kitFor(locale);
  const social = socialImages(k.title, k.eyebrow);
  const own = KIT_LOCALES.includes(locale) ? locale : "en";
  return {
    title: k.metaTitle,
    description: k.metaDescription,
    // Written in EN/PT/ES: the other languages show English and point to it.
    alternates: { canonical: localizedPath(own, "tools/platform-kit"), languages: Object.fromEntries([...KIT_LOCALES.map((l) => [l, localizedPath(l, "tools/platform-kit")]), ["x-default", localizedPath("en", "tools/platform-kit")]]) },
    openGraph: { title: k.metaTitle, description: k.metaDescription, ...social.openGraph },
    twitter: { card: "summary_large_image", title: k.metaTitle, ...social.twitter },
  };
}

/** Platform entry kit, the free gift (spec 2026-11-18 §12): every point with its source; the PDF and weekly jobs by e-mail. */
export default async function PlatformKitPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const k = kitFor(locale);
  const tp = await getTranslations("popup");
  const date = new Intl.DateTimeFormat(locale === "pt" ? "pt-PT" : locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(KIT_CHECKED));
  const kl = KIT_LOCALES.includes(locale) ? locale : "en";
  const sections = ["who", "apply", "docs", "pay"] as const;
  return (
    <Container className="max-w-3xl py-14 sm:py-20">
      <p className="text-sm font-medium text-accent-strong">{k.eyebrow}</p>
      <h1 className="mt-3 text-[clamp(30px,5vw,48px)] leading-[1.08] font-semibold tracking-[-0.035em] text-balance">{k.title}</h1>
      <p className="mt-4 leading-relaxed text-text-muted">{k.intro}</p>
      <p className="mt-2 text-sm text-text-muted">{k.checked.replace("{date}", date)}</p>
      <section className="mt-8 rounded-2xl border border-white/[0.14] bg-white/[0.035] p-5">
        <h2 className="font-semibold">{k.formTitle}</h2>
        <p className="mt-1 text-sm text-text-muted">{k.formBody}</p>
        <NewsletterForm placeholder={tp("placeholder")} button={tp("button")} successMessage={tp("successBody")} locale={locale} source="kit" />
        <a href={`/${kl === "en" ? "" : `${kl}/`}tools/platform-kit/pdf`.replace("//", "/")} className="mt-3 inline-block text-sm text-accent-strong underline-offset-4 hover:underline">
          {k.pdf} →
        </a>
      </section>
      {k.platforms.map((p) => (
        <section key={p.name} className="mt-12">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">
            {p.name}{" "}
            <a href={p.site} target="_blank" rel="noopener noreferrer" className="text-sm font-normal text-text-muted underline underline-offset-2">
              {p.site.replace("https://", "")}
            </a>
          </h2>
          {sections.map((s) => (
            <div key={s} className="mt-5">
              <h3 className="text-sm font-semibold text-text-muted">{k.sections[s]}</h3>
              <ul className="mt-2 grid gap-2">
                {p[s].map((pt) => (
                  <li key={pt.text} className="text-sm leading-relaxed">
                    {pt.text}{" "}
                    <a href={pt.src.url} target="_blank" rel="noopener noreferrer" className="text-xs text-text-muted underline underline-offset-2">
                      {k.sections.source}: {pt.src.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="mt-5">
            <h3 className="text-sm font-semibold text-text-muted">{k.sections.unknown}</h3>
            <ul className="mt-2 list-disc pl-5 text-sm text-text-muted">
              {p.unknown.map((u) => (
                <li key={u}>{u}</li>
              ))}
            </ul>
          </div>
        </section>
      ))}
      <section className="mt-12 rounded-2xl border border-white/[0.14] bg-white/[0.035] p-5">
        <h2 className="font-semibold">{k.everywhere.title}</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-text-muted">
          {k.everywhere.items.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </section>
      <p className="mt-8 text-xs text-text-muted">{k.disclosure}</p>
    </Container>
  );
}
