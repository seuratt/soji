import { localizedUrl } from "@/lib/seo";
import { dpCopy, formatRange } from "./copy";
import { CODEBASE_COUNTRIES, DEFUNCT_COUNTRIES, ENTERPRISE_NOW, RANGES, type Program } from "./programs";
import { DP_INTL } from "./copy";

/** /data-partners as Markdown for assistants (like /pro.md): the same copy as the page, in its language. */
export function dataPartnersMarkdown(locale: string): string {
  const c = dpCopy(locale);
  const region = new Intl.DisplayNames([DP_INTL[locale] ?? "en-US"], { type: "region" });
  const names = (codes: readonly string[]) => codes.map((x) => region.of(x) ?? x).join(", ");
  const range = (p: Program) => formatRange(locale, RANGES[p].min, RANGES[p].max, RANGES[p].plus);
  const card = (p: Program, where: string, per: string) => {
    const k = c.who[p];
    return [`### ${k.title}`, "", k.body, "", `- ${k.c1}`, `- ${k.c2}`, `- ${k.c3}`, `- ${c.who.basedIn}: ${where}`, "", `**${range(p)}** ${per}. ${c.who.range}`, ""];
  };
  return [
    `# ${c.hero.h1a} ${c.hero.h1b}`,
    "",
    `> ${c.hero.notice}`,
    "",
    c.hero.lede,
    "",
    `Page: ${localizedUrl(locale, "/data-partners")}`,
    "",
    `## ${c.who.title} ${c.who.serif}`,
    "",
    ...card("defunct", names(DEFUNCT_COUNTRIES), c.who.perDeal),
    ...card("enterprise", `${names(ENTERPRISE_NOW)} (${c.who.usFirst})`, c.who.perDeal),
    ...card("video", c.who.any, c.who.perHour),
    ...card("codebase", names(CODEBASE_COUNTRIES), c.who.perDeal),
    ...card("design", c.who.globalExcept, c.who.perDeal),
    `## ${c.how.title} ${c.how.serif}`,
    "",
    ...([1, 2, 3, 4] as const).map((n) => `${n}. **${c.how[`s${n}t`]}.** ${c.how[`s${n}b`]}`),
    "",
    `**${c.how.never}**`,
    "",
    `## ${c.looks.title} ${c.looks.serif}`,
    "",
    c.looks.body,
    "",
    ...[c.looks.d1, c.looks.d2, c.looks.d3, c.looks.d4, c.looks.d5, c.looks.d6, c.looks.d7, c.looks.d8].map((d) => `- ${d}`),
    "",
    `## ${c.worth.title}`,
    "",
    `- **${range("defunct")}** ${c.worth.a}`,
    `- **${range("codebase")}** ${c.worth.c}`,
    `- **${range("design")}** ${c.worth.d}`,
    `- **${range("video")}** ${c.worth.b}`,
    "",
    c.worth.note,
    "",
    `## ${c.behind.eyebrow}`,
    "",
    c.behind.body,
    "",
    `${c.behind.pressLabel}: [AI labs are buying data from dead startups to train their models](https://www.technologyreview.com/2026/10/13/1145755/ai-labs-buying-data-from-dead-startups-to-train-models/) (${c.behind.pressSource}).`,
    "",
    `### ${c.behind.altTitle}`,
    "",
    c.behind.alt,
    "",
    `## ${c.faq.eyebrow}`,
    "",
    ...c.faq.items.flatMap((f) => [`### ${f.q}`, "", f.a, ""]),
    `## ${c.form.eyebrow}`,
    "",
    `${c.form.sub} ${localizedUrl(locale, "/data-partners")}#check`,
    "",
    "---",
    "",
    c.footer.disclosure,
    "",
    `${c.footer.signed}. ${c.footer.companies}`,
    "",
  ].join("\n");
}
