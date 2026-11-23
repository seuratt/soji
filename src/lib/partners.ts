import type { Locale } from "@/i18n/config";

/**
 * Affiliate partners (Nord). The links are the ones the partner gave us, unchanged, and live only here: never in an article's Markdown.
 * Where a partner box shows is decided by PARTNER_ARTICLES, so every other article stays as it is.
 */
export type PartnerId = "nordpass" | "nordvpn";

export const PARTNERS: Record<PartnerId, { name: string; url: string }> = {
  nordpass: { name: "NordPass", url: "https://go.nordpass.io/aff_c?offer_id=488&aff_id=160082&url_id=9356" },
  nordvpn: { name: "NordVPN", url: "https://go.nordvpn.net/aff_c?offer_id=15&aff_id=160082&url_id=22916" },
};

export type PartnerBanner = {
  id: string;
  partner: PartnerId;
  /** WebP under /public/partners/nord/. */
  src: string;
  width: number;
  height: number;
  alt: Partial<Record<Locale, string>>;
  /** Languages the banner exists in; elsewhere only the text card shows. */
  locales: Locale[];
  /** ISO UTC. Outside this window the banner is not rendered (the text card stays). */
  from: string;
  until: string;
};

const BF = { from: "2026-10-21T00:00:00Z", until: "2026-11-29T23:59:59Z" };
const CM = { from: "2026-11-30T00:00:00Z", until: "2026-12-09T23:59:59Z" };

export const BANNERS: PartnerBanner[] = [
  {
    id: "nordvpn-bf26-1200x628",
    partner: "nordvpn",
    src: "/partners/nord/nordvpn-bf26-{l}.webp",
    width: 1200,
    height: 628,
    alt: {
      pt: "Oferta especial Black Friday da NordVPN: até -78% e 3 meses extra",
      es: "Oferta especial de Black Friday de NordVPN: hasta -78% y 3 meses extra",
      en: "NordVPN Black Friday special offer: up to 78% off plus 3 extra months",
    },
    locales: ["pt", "es", "en"],
    ...BF,
  },
  {
    id: "nordvpn-cm26-1200x628",
    partner: "nordvpn",
    src: "/partners/nord/nordvpn-cm26-{l}.webp",
    width: 1200,
    height: 628,
    alt: {
      pt: "Oferta especial Cyber Monday da NordVPN: até -78% e 3 meses extra",
      es: "Oferta especial de Cyber Monday de NordVPN: hasta -78% y 3 meses extra",
      en: "NordVPN Cyber Monday special offer: up to 78% off plus 3 extra months",
    },
    locales: ["pt", "es", "en"],
    ...CM,
  },
];

/** Articles that carry a partner box. Anything not listed here is untouched. `bannerPartner` is the card the campaign banner sits in. */
export const PARTNER_ARTICLES: Record<string, { partners: PartnerId[]; bannerPartner?: PartnerId }> = {
  "remote-work-account-security-scams-passwords": { partners: ["nordpass", "nordvpn"], bannerPartner: "nordvpn" },
};

export type ResolvedBanner = { id: string; partner: PartnerId; src: string; width: number; height: number; alt: string };

/** The banner to show for a partner, language and moment; null when there is none (wrong language or outside the campaign window). */
export function activeBanner(partner: PartnerId, locale: string, now: Date, banners: PartnerBanner[] = BANNERS): ResolvedBanner | null {
  const t = now.getTime();
  const b = banners.find((x) => x.partner === partner && (x.locales as string[]).includes(locale) && t >= Date.parse(x.from) && t <= Date.parse(x.until));
  if (!b) return null;
  return { id: b.id, partner: b.partner, src: b.src.replace("{l}", locale), width: b.width, height: b.height, alt: b.alt[locale as Locale] ?? "" };
}

/** What the article page renders after the CV card: the partners, and the banner when there is one. Null for every article not in PARTNER_ARTICLES. */
export function partnerBoxFor(slug: string, locale: string, now: Date = new Date(), articles = PARTNER_ARTICLES) {
  const entry = Object.prototype.hasOwnProperty.call(articles, slug) ? articles[slug] : undefined;
  if (!entry) return null;
  return { partners: entry.partners, banner: entry.bannerPartner ? activeBanner(entry.bannerPartner, locale, now) : null };
}
