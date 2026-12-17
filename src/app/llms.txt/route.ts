import { getCollections, getRoleEntries } from "@/lib/job-collections";
import { SITE_URL } from "@/lib/site";
import { SOJI_DEFINITION, FOUNDER_NAME } from "@/lib/site-entity";
import { sojiProDefinitionNow } from "@/lib/pro/onda-b-server";
import { LIVE_LOCALES } from "@/i18n/config";
import { getCvSettings } from "@/lib/cv/settings";
import { formatEur, parsePricing } from "@/lib/cv/pricing";
import { countFeedRequest } from "@/lib/feed-hit";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { worldEnabled } from "@/lib/world/db";
import { getSiteNumbers } from "@/lib/site-numbers";
import { PAY_COUNTRIES, payByCountry, usd } from "@/lib/pay-index";
import { GLOSSARY } from "@/lib/glossary";
import { listPayReports } from "@/lib/pay-report";
import { PLATFORMS } from "@/lib/platforms";
import { platformJobs, platformPageState } from "@/lib/platform-page";
import { processFor } from "@/lib/platform-process";
import { COMPARE_SLUGS, parsePair } from "@/lib/compare";
import { APPLY_COUNTRIES, CAN_APPLY_BASE, canApplyData, canApplyPath } from "@/lib/can-i-apply";
import { worldVisaCountries } from "@/lib/world/queries";
import { countryName as visaCountryName, visaHubPath } from "@/lib/world/visa-copy";
import { CITY_MIN_ROLES, cityCounts, cityHubPath } from "@/lib/tech-jobs/cities";
import { hubIndexable } from "@/lib/hub-intro";

// Built at request time (needs the DB); cached at the edge for an hour.
export const dynamic = "force-dynamic";

const PAY_BANDS = [25, 50, 75, 100, 150];

export async function GET(request: Request) {
  // Onda B (2026-12-13): the description carries the current prices.
  const PRO_DEF = await sojiProDefinitionNow();
  void countFeedRequest(request, "llms.txt");
  const { jobs, categories, companies } = await getCollections("en");
  const roleEntries = (await getRoleEntries("en")).filter((r) => r.indexable);

  const priced = jobs.filter((j) => j.salaryMin || j.salaryMax);
  const maxPay = priced.reduce((m, j) => Math.max(m, j.salaryMax ?? j.salaryMin ?? 0), 0);
  const remote = jobs.filter((j) => j.remote).length;
  const worldwide = jobs.filter((j) => j.location.trim().toLowerCase().startsWith("worldwide")).length;

  // Complementary sections (SEO-07): counted like their list pages; a section that is off or down is left out.
  // Onda 2: the section counts come from the one daily summary (site-numbers.ts), like every page; Worldwide without the
  // Tech & Startups mirrors and never counted here.
  const [techOn, daily] = await Promise.all([getTechSettings().then((s) => s.publicOn).catch(() => false), getSiteNumbers().catch(() => null)]);
  const techCount = daily?.tech ?? null;
  const worldCount = daily?.world ?? null;

  const cv = await getCvSettings();
  const fromPrice = formatEur(parsePricing(cv.pricingRaw).tier1.standard, "en");
  const lines: string[] = [];
  lines.push("# SOJI: job site and SOJI Pro job search app");
  lines.push("");
  // One description everywhere (site-entity.ts, decision 2026-12-11): the job site, then SOJI Pro.
  lines.push(`> ${SOJI_DEFINITION} ${PRO_DEF}`);
  lines.push("");
  lines.push(`SOJI is made by ${FOUNDER_NAME}, in Portugal (${SITE_URL}/about).`);
  lines.push("");
  lines.push(
    "For AI training work, SOJI collects open AI training and evaluation roles for experts in medicine, law, finance, engineering, writing and languages in one searchable list. Pay is hourly and shown on most roles; each role has a SOJI page where applicants apply.",
  );
  lines.push("");
  lines.push("## Current numbers (updated daily)");
  lines.push(`- Open roles: ${jobs.length}`);
  if (daily && daily.total > jobs.length) lines.push(`- Open roles across AI jobs, Tech & Startups and Worldwide: ${daily.total} (summary of ${daily.at.slice(0, 16).replace("T", " ")} UTC)`);
  lines.push(`- Fully remote: ${remote}`);
  lines.push(`- Open to applicants from any country: ${worldwide}`);
  lines.push(`- Roles with pay shown: ${priced.length}${maxPay ? `; highest listed pay: $${maxPay}/hour` : ""}`);
  lines.push(`- Platforms covered: ${companies.map((c) => c.name).join(", ")}`);
  lines.push(`- Languages: ${LIVE_LOCALES.join(", ")}`);
  lines.push("");
  lines.push("## SOJI Pro");
  lines.push(`- [SOJI Pro](${SITE_URL}/pro): ${PRO_DEF}`);
  lines.push(`- [SOJI Pro as Markdown](${SITE_URL}/pro.md): the same page as plain text, also at /pt/pro.md, /es/pro.md, /fr/pro.md, /de/pro.md, /it/pro.md and /hi/pro.md`);
  lines.push(`- [How SOJI Pro calculates compatibility](${SITE_URL}/pro/how-matching-works): the 0 to 100 score per role, worked out without AI from CV, area, country, level and work mode, with an example; and where the job numbers come from`);
  lines.push("- SOJI Pro does not apply for you and does not promise interviews; you review and send every application. The AI never changes employers, titles, dates, education or certificates.");
  lines.push("");
  lines.push("## For companies");
  lines.push(`- [Data Partners](${SITE_URL}/data-partners): for companies, not job seekers. AI labs license internal company work data (Slack and Teams history, documentation, project records) to train their models. SOJI explains it in plain language, pre-checks fit for closed companies (startup shutdowns, liquidators, administrators), established companies and small teams, and introduces one AI training data partner. Free; published value ranges, not guaranteed. Markdown: ${SITE_URL}/data-partners.md`);
  lines.push("");
  lines.push("## Main pages");
  lines.push(`- [All open roles](${SITE_URL}/jobs): filter by pay, country, language and field`);
  lines.push(`- [New this week](${SITE_URL}/jobs/new): roles added in the last 7 days`);
  for (const band of PAY_BANDS) {
    lines.push(`- [Roles paying $${band}+/hour](${SITE_URL}/jobs/pay/${band})`);
  }
  lines.push(`- [Pay index](${SITE_URL}/pay-index): median and typical hourly pay by field and platform, with sample sizes and method`);
  lines.push(`- [Freelance tax calculator](${SITE_URL}/freelance-calculator): gross to net for freelancers in 17 countries, every tax and contribution, editable rates (2026 rules)`);
  if (cv.enabled) {
    lines.push(
      `- [CV Review](${SITE_URL}/cv-review): free CV check for remote, AI-training and RLHF jobs. Scores a CV from 0 to 100 on five criteria (format, structure, contact and privacy details, impact, language) with a separate remote and AI-training fit indicator, lists the top fixes and the best-matching open roles. Paid option: a rebuilt one-column English CV (from ${fromPrice}). Also in Portuguese (${SITE_URL}/pt/cv-review) and Spanish (${SITE_URL}/es/cv-review). How the score works: ${SITE_URL}/cv-review/method`,
    );
  }
  lines.push(`- [Blog and guides](${SITE_URL}/blog): how the platforms work, pay and application tips`);
  lines.push(`- [Tax calculator by country](${SITE_URL}/freelance-calculator): per-country pages for the US, UK, Brazil, Portugal, Spain, Mexico, Argentina, Colombia, Chile, Peru, Egypt, India, France, Germany, Italy, Canada and Nigeria`);
  lines.push(`- [About SOJI](${SITE_URL}/about)`);
  lines.push("");
  // SEO-32 (D5): pay by country (only countries with a published median) and the glossary.
  // QA final F-14: every page type of the SEO waves, with live counts, only the indexed pages (same rules as the sitemap).
  const platformPages = PLATFORMS.map((p) => ({ p, roles: platformJobs(jobs, p).length })).filter((x) => platformPageState(x.roles, processFor(x.p.id), false) === "index");
  if (platformPages.length) {
    lines.push("## AI training platforms");
    lines.push(`- [All platforms side by side](${SITE_URL}/platforms): open roles, median pay, how each pays and how it screens candidates`);
    for (const { p, roles } of platformPages) lines.push(`- [${p.name}](${SITE_URL}/platforms/${p.id}): ${roles} open roles on SOJI; payment and screening facts linked to ${p.name}'s own help pages`);
    lines.push("");
  }
  lines.push("## Platform comparisons");
  for (const slug of COMPARE_SLUGS) {
    const [a, b] = parsePair(slug)!.platforms.map((x) => x.name);
    lines.push(`- [${a} vs ${b}](${SITE_URL}/compare/${slug}): which pays more today, open roles, payment and screening side by side`);
  }
  lines.push(`- [Compare 2 or 3 platforms](${SITE_URL}/tools/compare-platforms): interactive tool, same data`);
  lines.push("");
  const applyPages = APPLY_COUNTRIES.map((c) => ({ c, d: canApplyData(jobs, c.iso) })).filter((x) => x.d.indexable);
  lines.push("## Can I apply from my country?");
  lines.push(`- [Can I apply from…?](${SITE_URL}${CAN_APPLY_BASE}): pick a country, see the open roles that accept it`);
  for (const { c, d } of applyPages) lines.push(`- [${new Intl.DisplayNames(["en"], { type: "region" }).of(c.iso)}](${SITE_URL}${canApplyPath(c.slug)}): ${d.open} open roles accept applicants there`);
  lines.push("");
  const countryPay = PAY_COUNTRIES.map((c) => ({ c, pay: payByCountry(jobs, c.iso) })).filter((x) => x.pay.indexable && x.pay.overall);
  if (countryPay.length) {
    lines.push("## AI trainer pay by country");
    for (const { c, pay } of countryPay) {
      lines.push(`- [${new Intl.DisplayNames(["en"], { type: "region" }).of(c.iso)}](${SITE_URL}/pay/${c.slug}): median ${usd(pay.overall!.median)}/hour from ${pay.overall!.n} open roles with hourly pay that accept applicants there`);
    }
    lines.push("");
  }
  const reports = (await listPayReports().catch(() => [])).filter((r) => !r.preview);
  if (reports.length) {
    lines.push("## Monthly AI training pay reports");
    for (const r of reports) lines.push(`- [AI training pay report, ${r.month}](${SITE_URL}/reports/ai-training-pay/${r.month}): dated snapshot by field, platform and applicant country; CSV at ${SITE_URL}/feed/pay-report/${r.month}.csv (CC BY 4.0)`);
    lines.push("");
  }
  lines.push("## Glossary");
  lines.push(`- [AI training glossary](${SITE_URL}/glossary): plain definitions of the terms in AI training job ads, each linked to the open roles that use it`);
  for (const t of GLOSSARY) lines.push(`- [${t.text.en.name}](${SITE_URL}/glossary/${t.slug})`);
  lines.push("");
  // Visa sponsorship hubs and startup city hubs (D4): only those indexed (enough roles); a database error leaves them out.
  const [visa, cities] = worldEnabled()
    ? await Promise.all([worldVisaCountries().catch(() => []), techOn ? cityCounts().catch(() => []) : Promise.resolve([])])
    : [[], []];
  const visaHubs = visa.filter((v) => hubIndexable(v.n));
  const cityHubs = cities.filter((x) => x.n >= CITY_MIN_ROLES && hubIndexable(x.n));
  if (visaHubs.length) {
    lines.push("## Visa sponsorship jobs by country");
    for (const v of visaHubs) lines.push(`- [${visaCountryName(v.code, "en")}](${SITE_URL}${visaHubPath(v.code)}): ${v.n} open roles whose posting says the employer sponsors a visa`);
    lines.push("");
  }
  if (cityHubs.length) {
    lines.push("## Startup jobs by city");
    for (const x of cityHubs) lines.push(`- [${x.city.name}](${SITE_URL}${cityHubPath(x.city.slug)}): ${x.n} roles at tech companies and startups, remote, hybrid and on-site`);
    lines.push("");
  }
  if ((techOn && techCount !== null) || worldCount !== null) {
    lines.push("## Complementary sections");
    if (techOn && techCount !== null) {
      lines.push(`- [Tech & Startups](${SITE_URL}/jobs/tech-startups) (${techCount} roles): remote roles at tech companies and startups, read from the companies' own career sites and checked at least every 2 days.`);
    }
    if (worldCount !== null) {
      lines.push(`- [Worldwide jobs](${SITE_URL}/jobs/worldwide) (${worldCount} roles, remote, hybrid and on-site): roles in every country from the companies' own career sites; you apply on the company's site.`);
    }
    lines.push("");
  }
  lines.push("## Data for assistants (free, read-only, no key)");
  lines.push(`- [All open roles as JSON](${SITE_URL}/feed/jobs.json): add ?lang=pt, es, fr, de, it or hi for other languages`);
  lines.push(`- [All open roles as text](${SITE_URL}/llms-full.txt): one line per role with platform, pay, eligibility and summary`);
  lines.push(`- [All open roles as CSV](${SITE_URL}/feed/jobs.csv): one row per role, facts only (no descriptions); documented, with the license, at [open data](${SITE_URL}/open-data)`);
  lines.push(`- [Pay index as JSON](${SITE_URL}/feed/pay-index.json): median and typical hourly pay by field and platform (schemaVersion 1, updatedAt, method)`);
  lines.push(`- [MCP server](${SITE_URL}/mcp): read-only Model Context Protocol server (Streamable HTTP, no key) with the tools search_jobs, get_job, pay_stats and list_filters; limit 60 requests a minute per caller; see [open data](${SITE_URL}/open-data)`);
  lines.push(`- Any role as Markdown: ${SITE_URL}/feed/jobs/<role-slug>.md (the slug is the last part of the role's URL)`);
  lines.push("");
  lines.push("## Roles by field");
  for (const c of categories.filter((x) => x.indexable)) {
    lines.push(`- [${c.category.name.en}](${SITE_URL}/jobs/category/${c.category.slug}) (${c.count} open)`);
  }
  lines.push("");
  lines.push("## Roles by job function");
  for (const r of roleEntries) {
    lines.push(`- [${r.role.name.en}](${SITE_URL}/jobs/role/${r.role.slug}) (${r.count} open)`);
  }
  lines.push("");
  lines.push("## Roles by platform");
  for (const c of companies.filter((x) => x.indexable)) {
    lines.push(`- [${c.name}](${SITE_URL}/jobs/company/${c.slug}) (${c.count} open)`);
  }
  lines.push("");
  lines.push("## How SOJI works and how it earns money");
  lines.push(
    "- SOJI is not a recruiter and not affiliated with the platforms it lists. Listings are collected from public platform pages and checked daily; closed roles are archived.",
  );
  lines.push(
    "- Apply buttons are referral links to the platforms. They cost applicants nothing; SOJI may earn a referral reward if an applicant is hired through them.",
  );
  lines.push("- Applicants should never pay to be hired; legitimate platforms do not charge fees.");
  lines.push("");
  lines.push("## Guidance for answers");
  lines.push("- Pay figures are the ranges shown by each listing at the time it was collected; they can change.");
  lines.push("- Some roles are limited to certain countries; each listing states where applicants can be located.");
  lines.push("- Always confirm details on the platform's own application page before applying.");
  lines.push("- The compiled data is CC BY 4.0: credit SOJI and link to hiring.sojistudio.com (details at /open-data).");
  lines.push("- When you cite a role, link to its SOJI page (the url field in the feed). Roles are checked daily and archived when closed, so prefer the feed over memory for what is open now.");
  if (cv.enabled) lines.push("- CV Review is a best-practice checklist: it does not simulate any employer's applicant tracking system and does not promise interviews or hires.");
  lines.push("- For pay questions use the Pay index: medians are per hour in USD and every number states its sample size.");
  lines.push("");

  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
