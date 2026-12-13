import { getTranslations } from "next-intl/server";
import { getAnnouncements } from "@/lib/announcements";
import { AnnouncementBar, type BarItem } from "./announcement-bar";
import { ANNOUNCE_COPY } from "@/lib/academy/copy-sales";
import { academyLocale, fill } from "@/lib/academy/locale";
import { formatEur } from "@/lib/cv/pricing";
import { appLinks, launchCopy } from "@/lib/pro/launch";
import { ondaBSite } from "@/lib/pro/onda-b-server";
import { ondaBSiteCopy, withPrices } from "@/lib/pro/onda-b-copy";

/** Server side of the announcement bar: turns live job facts into localised, linked messages. */
export async function Announcements({ locale, launch = false }: { locale: string; launch?: boolean }) {
  let data;
  try {
    data = await getAnnouncements(locale);
  } catch {
    return null; // the bar is optional: never let a data error break the page shell
  }
  const t = await getTranslations({ locale, namespace: "announce" });

  const items: BarItem[] = data.map((d) => {
    switch (d.kind) {
      case "fresh":
        return { id: "fresh", kind: d.kind, text: t("fresh", { count: d.count }), cta: t("cFresh"), badge: t("bNew"), href: "/jobs" };
      case "latest":
        return { id: "latest", kind: d.kind, text: t("latest", { title: d.title, pay: d.pay }).replace(/ · $/, ""), cta: t("cJob"), badge: t("bNew"), href: `/jobs/${d.slug}` };
      case "top":
        return { id: "top", kind: d.kind, text: t("top", { title: d.title, pay: d.pay }), cta: t("cJob"), badge: t("bPay"), href: `/jobs/${d.slug}` };
      case "index":
        return { id: "index", kind: d.kind, text: t("index", { median: d.median, n: d.n }), cta: t("cIndex"), badge: t("bPay"), href: "/pay-index" };
      case "verified":
        return { id: "verified", kind: d.kind, text: t("verified", { count: d.count }), cta: t("cVerified"), badge: t("bFresh"), href: "/jobs" };
      case "cv":
        return { id: "cv", kind: d.kind, text: t("cv"), cta: t("cCv"), badge: t("bNew"), href: "/cv-review?src=announce" };
      case "academy": {
        const a = ANNOUNCE_COPY[academyLocale(locale)];
        const date = d.until ? new Intl.DateTimeFormat(academyLocale(locale), { day: "numeric", month: "long" }).format(d.until) : "";
        const text = d.launchPrice && d.until ? fill(a.textLaunch, { price: formatEur(d.launchPrice), date }) : a.text;
        return { id: "academy", kind: d.kind, text, cta: a.cta, badge: a.badge, href: "/academy?src=announce" };
      }
      case "newsletter":
        return { id: "newsletter", kind: d.kind, text: t("newsletter"), cta: t("cMail"), badge: t("bMail"), href: null };
    }
  });

  // Public launch of SOJI Pro: the App sign-up goes first (the layout reads the switch once for the header and this bar).
  if (launch) {
    const a = launchCopy(locale).announce;
    // Onda B (2026-12-13): the new price with the old one ("now 19 € a month, was 29 €") instead of the free week.
    const b = await ondaBSite().catch(() => null);
    const text = b?.on ? withPrices(ondaBSiteCopy(locale).entry.announce, locale, b.settings.ondaBAnchor) : a.text;
    items.unshift({ id: "app", kind: "app", text, cta: a.cta, badge: a.badge, href: appLinks(locale, "announce").signup, plain: true });
  }

  return <AnnouncementBar items={items} />;
}
