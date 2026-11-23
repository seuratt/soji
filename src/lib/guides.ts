import { prisma } from "./prisma";
import { companySlug } from "./job-taxonomy";

/** Curated internal links between job pages, guides and listing hubs. Slugs are the English article slugs. */
const COMPANY_GUIDES: Record<string, string[]> = {
  mercor: [
    "is-mercor-legit-what-to-check-before-you-apply",
    "how-to-pass-the-mercor-interview-and-assessment",
    "how-much-does-mercor-pay-by-field",
  ],
  micro1: [
    "is-micro1-legit-what-to-check-before-you-apply",
    "how-much-does-micro1-pay-by-field",
    "micro1-vs-mercor-which-platform-fits-your-profile",
  ],
};

const FALLBACK_GUIDES = [
  "how-referral-links-work-on-mercor-and-micro1",
  "how-to-spot-legitimate-ai-training-jobs-and-avoid-scams",
  "7-mistakes-that-get-ai-training-applications-rejected",
  "how-to-get-hired-as-an-ai-trainer",
];

/** Field guide for each job category (when the blog has one). */
const CATEGORY_GUIDE: Record<string, string> = {
  legal: "ai-training-jobs-for-lawyers",
  "healthcare-medicine": "ai-training-jobs-for-doctors-and-clinicians",
  "mental-health-psychology": "ai-training-jobs-for-psychologists-and-mental-health-experts",
  "finance-accounting": "ai-training-jobs-for-finance-and-accounting-professionals",
  "languages-translation": "bilingual-and-language-experts-in-demand-for-ai-training",
  "software-engineering": "ai-training-jobs-for-software-engineers",
  "ai-ml-data-science": "ai-training-jobs-for-data-scientists-and-ml-engineers",
  "engineering-science": "ai-training-jobs-for-engineers-and-scientists",
  "design-creative": "ai-training-jobs-for-designers-and-creatives",
  "writing-editing": "ai-training-jobs-for-writers-and-editors",
  education: "ai-training-jobs-for-teachers-and-educators",
  "consulting-business": "ai-training-jobs-for-consultants-and-business-professionals",
  "sales-marketing": "ai-training-jobs-for-sales-and-marketing-professionals",
  "recruiting-hr": "ai-training-jobs-for-hr-and-recruiting-professionals",
  "ai-safety-red-teaming": "what-is-ai-red-teaming-and-how-to-get-into-it",
  "data-collection-annotation": "what-is-data-annotation-and-how-to-start",
};

/** Reverse map: guide slug -> the listing hub it should link to. */
const GUIDE_CATEGORY: Record<string, string> = Object.fromEntries(
  Object.entries(CATEGORY_GUIDE).map(([category, guide]) => [guide, category]),
);
GUIDE_CATEGORY["ai-training-jobs-for-pharma-and-life-sciences-experts"] = "healthcare-medicine";
GUIDE_CATEGORY["ai-training-jobs-for-lawyers-outside-the-us"] = "legal";
GUIDE_CATEGORY["from-bedside-to-benchmark-how-clinicians-evaluate-ai-models"] = "healthcare-medicine";
GUIDE_CATEGORY["how-legal-experts-are-training-the-next-generation-of-ai"] = "legal";
GUIDE_CATEGORY["why-wall-street-talent-is-in-demand-for-ai-training-projects"] = "finance-accounting";
GUIDE_CATEGORY["beyond-coding-what-senior-engineers-actually-do-in-ai-training-roles"] = "software-engineering";
GUIDE_CATEGORY["how-senior-designers-are-shaping-ai-s-sense-of-craft"] = "design-creative";
GUIDE_CATEGORY["how-management-consultants-teach-ai-to-think-like-a-strategist"] = "consulting-business";

/** Listing hub a guide should point to: a category, a company, or none. */
export function hubForGuide(slug: string): { kind: "category" | "company"; slug: string } | null {
  const category = GUIDE_CATEGORY[slug];
  if (category) return { kind: "category", slug: category };
  if (slug.includes("mercor") && !slug.includes("micro1")) return { kind: "company", slug: "mercor" };
  if (slug.includes("micro1") && !slug.includes("mercor")) return { kind: "company", slug: "micro1" };
  return null;
}

/** Up to four guides to show on a job page ("Before you apply"): field guide, company guides, then generic. */
export async function guidesForJob(job: { company: string; categories: string[] }, locale: string, limit = 4) {
  const wanted: string[] = [];
  const field = job.categories.map((c) => CATEGORY_GUIDE[c]).find(Boolean);
  if (field) wanted.push(field);
  const company = /mercor/i.test(job.company) ? "mercor" : companySlug(job.company);
  wanted.push(...(COMPANY_GUIDES[company] ?? []), ...FALLBACK_GUIDES);
  const slugs = [...new Set(wanted)].slice(0, limit + 3);

  const rows = await prisma.article.findMany({
    where: { slug: { in: slugs }, published: true },
    include: { translations: true },
  });
  const bySlug = new Map(rows.map((a) => [a.slug, a]));
  return slugs
    .map((slug) => bySlug.get(slug))
    .filter((a): a is NonNullable<typeof a> => Boolean(a))
    .slice(0, limit)
    .map((a) => {
      const t = a.translations.find((x) => x.locale === locale) ?? a.translations.find((x) => x.locale === "en");
      return { slug: a.slug, title: t?.title ?? a.slug };
    });
}

/** Extracts FAQ pairs from an article: an H2 whose title matches a FAQ label, then `### Question` + answer text. */
const FAQ_HEADING = /^(faq|frequently asked questions|perguntas frequentes|preguntas frecuentes|questions fr[ée]quentes|h[äa]ufige fragen|domande frequenti|अक्सर पूछे जाने वाले प्रश्न|सामान्य प्रश्न)/i;

export function extractFaq(markdown: string): { question: string; answer: string }[] {
  const lines = markdown.split("\n");
  const start = lines.findIndex((l) => /^##\s+/.test(l) && FAQ_HEADING.test(l.replace(/^##\s+/, "").trim()));
  if (start === -1) return [];
  const pairs: { question: string; answer: string }[] = [];
  let current: { question: string; answer: string[] } | null = null;
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^##\s+/.test(line)) break;
    const q = line.match(/^###\s+(.*)$/);
    if (q) {
      if (current) pairs.push({ question: current.question, answer: current.answer.join(" ").trim() });
      current = { question: q[1].replace(/[*_`]/g, "").trim(), answer: [] };
    } else if (current && line.trim()) {
      current.answer.push(line.replace(/^[-*]\s+/, "").replace(/[*_`]/g, "").trim());
    }
  }
  if (current) pairs.push({ question: current.question, answer: current.answer.join(" ").trim() });
  return pairs.filter((p) => p.question && p.answer);
}
