import "server-only";
import { proV3Copy } from "@/components/pro/v3/build";
import { lettersV3Copy } from "@/components/pro/v3/letters-v3";
import { prepLettersSite } from "@/lib/app/prep-letters-server";
import { localizedUrl } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { getSiteNumbers } from "@/lib/site-numbers";
import { FOUNDER_NAME } from "@/lib/site-entity";
import { PRO_NORMAL } from "@/lib/pro/waves";
import { ONDA_B_PRICE } from "@/lib/pro/onda-b";
import { ondaBSiteCopy, withPrices } from "@/lib/pro/onda-b-copy";
import { ondaBSite } from "@/lib/pro/onda-b-server";
import { ondaBV3Copy } from "@/components/pro/v3/onda-b-v3";
import { perDay } from "@/lib/pro/v3-data";
import { methodCopy } from "@/lib/pro/method-copy";

/**
 * /pro.md and /{locale}/pro.md (AEO/GEO decisions, Pedro 2026-12-11): the /pro landing as plain Markdown for assistants,
 * built from the same copy as the page (src/lib/pro/i18n/v3) and the same daily figures. Normal price (not the regional one).
 */
const INTL: Record<string, string> = { en: "en-GB", pt: "pt-PT", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", hi: "hi-IN" };
const plain = (s: string) => s.replace(/<br\s*\/?>/g, " ").replace(/<a href="[^"]*">([^<]*)<\/a>/g, "$1").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

export async function proMarkdown(locale: string): Promise<string> {
  // Onda B (2026-12-13): same copy and prices as /pro (no free week, old price struck → "was").
  const b = await ondaBSite().catch(() => null);
  const onB = !!b?.on;
  const anchor = b?.settings.ondaBAnchor ?? true;
  const base = onB ? ondaBV3Copy(proV3Copy(locale), locale, anchor) : proV3Copy(locale);
  const c = ((await prepLettersSite().catch(() => false)) ? lettersV3Copy(base, locale) : base) as unknown as Record<string, unknown>;
  const s = (k: string) => plain(String(c[k] ?? ""));
  const list = (k: string) => (c[k] as string[]).map((x) => `- ${plain(x)}`);
  const intl = INTL[locale] ?? "en-GB";
  const money = (cents: number, digits = 0) => new Intl.NumberFormat(intl, { style: "currency", currency: "EUR", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(cents / 100);
  const pd = perDay(onB ? { month: ONDA_B_PRICE.month, year: ONDA_B_PRICE.year } : PRO_NORMAL);
  const numbers = await getSiteNumbers().catch(() => null);
  const date = numbers ? new Intl.DateTimeFormat(intl, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Lisbon" }).format(new Date(numbers.at)) : null;
  const m = methodCopy(locale);
  const fill = (x: string) => x.replace(/\{day\}/g, money(pd.monthDay, 2)).replace(/\{month\}/g, money(pd.yearMonth, 2)).replace(/\{date\}/g, date ?? "").replace(/\{c\}|\{cc\}/g, "");
  const out: string[] = [
    `# SOJI Pro`,
    "",
    `> ${s("hero.sub")}`,
    "",
    `URL: ${localizedUrl(locale, "/pro")}`,
    "",
    `## ${s("hw.h")}`,
    ...[0, 1, 2, 3].map((i) => `${i + 1}. **${s(`hw.t${i}`)}**: ${s(`hw.d${i}`)}`),
    "",
    `## ${s("st.h")}`,
    ...(c["st.tabs"] as string[][]).map((t) => `- **${plain(t[0])}**: ${plain(t[1])}`),
    "",
    `## ${s("bn.h")}`,
    ...["a", "b", "c", "d"].map((k) => `- **${s(`bn.${k}`)}**: ${s(`bn.${k}d`)}`),
    "",
    `## ${s("pc.h")}`,
    `### ${s("pc.fn")}: ${money(0)}`,
    ...list("pc.fl"),
    onB
      ? `### SOJI Pro: ${withPrices(ondaBSiteCopy(locale).plain, locale, anchor)}`
      : `### SOJI Pro: ${money(PRO_NORMAL.month)} ${s("pc.month")} · ${money(PRO_NORMAL.year)} ${s("pc.year")}`,
    `${fill(s("pc.dm"))} · ${fill(s("pc.dy"))}`,
    ...list("pc.pl"),
    "",
    s("pc.terms"),
    "",
    `## ${s("fq.h")}`,
    ...(c.fq as string[][]).flatMap(([q, a]) => [`### ${plain(q)}`, plain(fill(a)), ""]),
    `## ${m.h1}`,
    `${m.description} ${localizedUrl(locale, "/pro/how-matching-works")}`,
    "",
  ];
  if (numbers && date) out.push(`## ${m.sourcesTitle}`, plain(m.sources.replace("{date}", date).replace("{total}", new Intl.NumberFormat(intl).format(numbers.total))), "");
  out.push(`---`, `${FOUNDER_NAME} · SOJI (${SITE_URL}) · ${localizedUrl(locale, "/about")}`, "");
  return out.join("\n");
}
