import { xml } from "@/lib/rss";
import { SITE_URL } from "@/lib/site";
import type { FeedItem } from "@/lib/feed";

/**
 * XML job feed for free job aggregators (Jooble, Talent.com, Careerjet, Jobrapido, Adzuna), in the common Indeed-style
 * format. Every open role, in English, linking to the SOJI page (never straight to the platform), with a description
 * written by SOJI (summary, pay, who can apply) rather than the platform's text. Closed roles drop out on the next fetch.
 * Traffic plan P1 / AGREGADORES_EMPREGO_2026-11-25.md §3.
 */
export const AGGREGATORS = ["jooble", "talent", "careerjet", "jobrapido", "adzuna"] as const;
export type Aggregator = (typeof AGGREGATORS)[number];

/** utm_source of the feed's links: the aggregator named in `?source=`, or "aggregator" when unknown. */
export function aggregatorSource(value: string | null): Aggregator | "aggregator" {
  const v = (value ?? "").toLowerCase();
  return (AGGREGATORS as readonly string[]).includes(v) ? (v as Aggregator) : "aggregator";
}

const cdata = (s: string) => `<![CDATA[${s.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;

function pay(item: FeedItem) {
  if (!item.pay) return "";
  const { min, max, currency } = item.pay;
  const cur = currency === "USD" ? "$" : `${currency} `;
  return min === max ? `${cur}${min} per hour` : `${cur}${min}-${cur}${max} per hour`;
}

const JOB_TYPE: Record<string, string> = { full_time: "fulltime", part_time: "parttime", contract: "contract", freelance: "contract" };

/** Who can apply, in plain words. */
export function eligibilityText(item: Pick<FeedItem, "remote" | "worldwide" | "eligibleCountries" | "location">) {
  if (!item.remote) return `On-site: ${item.location}.`;
  if (item.worldwide) return "Remote, open to applicants in any country.";
  if (item.eligibleCountries.length) return `Remote, open to applicants in: ${item.eligibleCountries.join(", ")}.`;
  return `Remote (${item.location}).`;
}

/** SOJI's own description of a role: summary, pay, eligibility, fields and where to apply. */
export function describe(item: FeedItem) {
  const parts = [
    item.summary,
    `Platform: ${item.platform}.`,
    item.pay ? `Pay: ${pay(item)} (as listed; not guaranteed earnings).` : "Pay: not listed.",
    eligibilityText(item),
    item.fields.length ? `Field: ${item.fields.join(", ")}.` : "",
    item.languagesRequired.length ? `Languages: ${item.languagesRequired.map((l) => l.charAt(0).toUpperCase() + l.slice(1)).join(", ")}.` : "",
    "SOJI lists verified remote AI-training and expert roles and shows pay and eligibility before you apply.",
  ].filter(Boolean);
  return parts.map((p) => `<p>${xml(p)}</p>`).join("");
}

function withUtm(url: string, source: string) {
  const u = new URL(url);
  u.searchParams.set("utm_source", source);
  u.searchParams.set("utm_medium", "aggregator");
  u.searchParams.set("utm_campaign", "job-feed");
  return u.toString();
}

export function aggregatorXml(items: FeedItem[], source: string, now = new Date()) {
  const jobs = items.map((i) => {
    const single = i.remote && !i.worldwide && i.eligibleCountries.length === 1 ? i.eligibleCountries[0] : "";
    return `<job>
<title>${cdata(i.title)}</title>
<date>${cdata(new Date(i.postedAt).toUTCString())}</date>
<referencenumber>${cdata(i.id)}</referencenumber>
<url>${cdata(withUtm(i.url, source))}</url>
<company>${cdata(i.platform)}</company>
<city>${cdata("")}</city>
<state>${cdata("")}</state>
<country>${cdata(single)}</country>
<location>${cdata(i.remote ? (i.worldwide ? "Remote, worldwide" : `Remote, ${i.location}`) : i.location)}</location>
<remote>${cdata(i.remote ? "yes" : "no")}</remote>
<description>${cdata(describe(i))}</description>
<salary>${cdata(pay(i))}</salary>
<jobtype>${cdata(JOB_TYPE[i.contractType] ?? "contract")}</jobtype>
<category>${cdata(i.fields.join(", "))}</category>${i.validThrough ? `\n<expirationdate>${cdata(new Date(i.validThrough).toUTCString())}</expirationdate>` : ""}
</job>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<source>
<publisher>SOJI</publisher>
<publisherurl>${SITE_URL}</publisherurl>
<lastBuildDate>${now.toUTCString()}</lastBuildDate>
${jobs.join("\n")}
</source>
`;
}
