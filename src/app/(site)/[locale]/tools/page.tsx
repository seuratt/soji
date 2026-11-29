import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { toolsCopy } from "@/lib/tools/copy";
import { kitFor } from "@/lib/tools/kit";
import { canApplyCopy } from "@/lib/can-i-apply-copy";
import { pageAlternates, socialImages } from "@/lib/seo";

type Params = Promise<{ locale: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const c = toolsCopy(locale).hub;
  const social = socialImages(c.title, c.eyebrow);
  return {
    title: c.metaTitle,
    description: c.metaDescription,
    alternates: pageAlternates(locale, "tools"),
    openGraph: { title: c.metaTitle, description: c.metaDescription, ...social.openGraph },
    twitter: { card: "summary_large_image", title: c.metaTitle, ...social.twitter },
  };
}

/** Free public tools (spec 2026-11-18 §15, Sharp: reach). */
export default async function ToolsHub({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = toolsCopy(locale);
  const c = t.hub;
  const tc = await getTranslations("compareTool");
  const items: [string, string, string][] = [
    ["/tools/can-i-apply", canApplyCopy(locale).toolTitle, canApplyCopy(locale).toolIntro],
    ["/tools/scam-check", c.tools.scam, t.scam.intro],
    ["/tools/task-rate", c.tools.taskRate, t.taskRate.intro],
    ["/tools/tax-set-aside", c.tools.vault, t.vault.intro],
    ["/tools/payout-compare", c.tools.payout, t.payout.intro],
    ["/tools/application-message", c.tools.message, t.message.intro],
    ["/tools/platform-kit", kitFor(locale).title, kitFor(locale).intro],
    ["/tools/compare-platforms", tc("title"), tc("intro")],
    ["/freelance-calculator", c.tools.calculator, ""],
    ["/pay-index", c.tools.payIndex, ""],
  ];
  return (
    <Container className="py-14 sm:py-20">
      <p className="text-sm font-medium text-accent-strong">{c.eyebrow}</p>
      <h1 className="mt-3 text-[clamp(30px,5vw,48px)] leading-[1.08] font-semibold tracking-[-0.035em]">{c.title}</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-text-muted">{c.intro}</p>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(([href, title, body]) => (
          <li key={href}>
            <Link href={href} className="group flex h-full flex-col rounded-2xl border border-white/[0.12] bg-white/[0.03] p-5 hover:border-accent/50">
              <span className="font-semibold">{title}</span>
              {body && <span className="mt-2 line-clamp-3 text-sm leading-relaxed text-text-muted">{body}</span>}
              <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-accent-strong">
                {c.open} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}
