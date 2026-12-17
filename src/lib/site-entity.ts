import { SITE_NAME, SITE_URL } from "@/lib/site";
import { PRO_NORMAL } from "@/lib/pro/waves";

/**
 * Who is behind SOJI, for structured data (AEO/GEO decisions, Pedro 2026-12-11): the founder and the official profiles.
 * SAME_AS stays empty until Pedro sends the URLs (SOJI Instagram, TikTok and LinkedIn, Pedro's LinkedIn); add them here.
 */
export const FOUNDER_NAME = "Pedro Serra";
export const SAME_AS: string[] = [];
/** Pedro's LinkedIn (asked 2026-12-17 for /data-partners "Who's behind this"): sent 2026-12-17; the link hides if this is ever emptied. */
export const FOUNDER_LINKEDIN = "https://www.linkedin.com/in/pedro-miguel-serra-65b5a4218/";

export const founderJsonLd = () => ({
  "@type": "Person",
  "@id": `${SITE_URL}/#founder`,
  name: FOUNDER_NAME,
  url: `${SITE_URL}/about`,
  worksFor: { "@id": `${SITE_URL}/#organization` },
  ...(FOUNDER_LINKEDIN ? { sameAs: [FOUNDER_LINKEDIN] } : {}),
});

export const organizationJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/logos/soji-icon-512.png`,
  founder: founderJsonLd(),
  ...(SAME_AS.length ? { sameAs: SAME_AS } : {}),
});

/**
 * The one description of SOJI and SOJI Pro (decision 2026-12-11), used by llms.txt, llms-full.txt and /pro.md so assistants
 * read the same thing everywhere. The footer tagline (messages footer.tagline) says the same in each language.
 */
export const SOJI_DEFINITION =
  "SOJI (hiring.sojistudio.com) is an independent job site with open AI training, Tech & Startups and worldwide roles, remote, hybrid and on-site, in 7 languages. Browsing and applying through SOJI is free.";
export const SOJI_PRO_DEFINITION =
  `SOJI Pro is SOJI's job search app: it finds the roles you can apply to from your country and tailors your CV to each one using only what is already in it, with a short message, alerts and an application board. Free plan; Pro is ${PRO_NORMAL.month / 100} € a month or ${PRO_NORMAL.year / 100} € a year, with 7 days free and no card.`;
