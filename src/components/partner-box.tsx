"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { PARTNERS, type PartnerId, type ResolvedBanner } from "@/lib/partners";
import { track } from "@/lib/track";

const PLACEMENT = "article-end";

/**
 * Partner (affiliate) box at the end of an article, after the CV card. One card of text per partner; the campaign banner, when there is one,
 * sits inside its partner's card. Links are sponsored and open in a new tab. The disclosure is always visible with the box.
 * Deliberately not an indigo filled button: that style belongs to the CV Review.
 */
export function PartnerBox({ slug, locale, partners, banner }: { slug: string; locale: string; partners: PartnerId[]; banner: ResolvedBanner | null }) {
  const t = useTranslations("partner");
  const ref = useRef<HTMLElement>(null);
  const seen = useRef(false);
  const params = (assetId: string, partner?: PartnerId) => ({ ...(partner ? { partner } : {}), placement: PLACEMENT, article_slug: slug, asset_id: assetId, locale });

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (seen.current || !entries.some((e) => e.isIntersecting)) return;
        seen.current = true;
        track("partner_view", { partner: partners.join(","), placement: PLACEMENT, article_slug: slug, asset_id: banner?.id ?? "text", locale });
        io.disconnect();
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [slug, locale, banner?.id, partners]);

  return (
    <section ref={ref} aria-label={t("badge")} className="mt-12 max-w-[68ch]">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
        <span className="rounded-full border border-surface-border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide">{t("badge")}</span>
        <span>{t("disclosure")}</span>
      </p>
      <div className="mt-3 grid gap-4">
        {partners.map((p) => (
          <div key={p} className="rounded-2xl border border-surface-border bg-surface p-5">
            <p className="font-semibold text-text">{t(`${p}Title`)}</p>
            <p className="mt-1 text-sm text-text-muted">{t(`${p}Body`)}</p>
            {banner && banner.partner === p && (
              <a
                href={PARTNERS[p].url}
                target="_blank"
                rel="sponsored noopener noreferrer"
                onClick={() => track("partner_click", params(banner.id, p))}
                className="mt-4 block overflow-hidden rounded-xl"
              >
                <Image src={banner.src} alt={banner.alt} width={banner.width} height={banner.height} sizes="(max-width: 768px) 100vw, 68ch" loading="lazy" className="h-auto w-full" />
              </a>
            )}
            <a
              href={PARTNERS[p].url}
              target="_blank"
              rel="sponsored noopener noreferrer"
              onClick={() => track("partner_click", params("text", p))}
              className="mt-4 inline-flex min-h-11 items-center rounded-full border border-surface-border px-5 py-2 text-sm font-semibold text-accent-strong hover:border-accent"
            >
              {t(`${p}Cta`)} →
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}
