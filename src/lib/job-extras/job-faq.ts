import type { ApplyScope } from "./apply-scope";

/**
 * Three questions per job page (SEO-13), each built from the job's own data and left out when there is no answer to give.
 * The page shows exactly these strings and the FAQPage JSON-LD repeats them word for word.
 */
export type JobFaqT = (key: string, values?: Record<string, string | number>) => string;

export type JobFaqInput = {
  title: string;
  company: string;
  /** Pay as the page shows it ("$60 – $180/h", or the posting's salary line); null when the listing shows none. */
  pay: string | null;
  /** The "median for this field" sentence of the pay block, when that block is shown. */
  payContext?: string | null;
  scope: ApplyScope;
  /** Localised country names for a "list" scope. */
  places: string[];
  /** Date the role was last checked, already formatted. */
  checked: string;
  /** "ai": SOJI's apply form; "careers": the company's own careers site via an ATS. */
  /** `note`: a sourced sentence about the platform's screening (platform-process), appended to the AI answer. */
  apply: { kind: "ai"; note?: string | null } | { kind: "careers"; ats: string };
};

export type JobFaqItem = { q: string; a: string };

export function jobFaq(input: JobFaqInput, t: JobFaqT, list: (items: string[]) => string = (i) => i.join(", ")): JobFaqItem[] {
  const out: JobFaqItem[] = [];
  if (input.pay) {
    const a = t("faqPayA", { pay: input.pay });
    out.push({ q: t("faqPayQ", { title: input.title }), a: input.payContext ? `${a} ${input.payContext}` : a });
  }
  if (input.scope.kind === "worldwide") out.push({ q: t("faqWorldwideQ"), a: t("faqWorldwideA", { date: input.checked }) });
  else if (input.scope.kind === "list" && input.places.length) out.push({ q: t("faqListQ"), a: t("faqListA", { places: list(input.places), date: input.checked }) });
  out.push({
    q: t("faqApplyQ"),
    a:
      input.apply.kind === "ai"
        ? [t("faqApplyAi", { company: input.company }), input.apply.note].filter(Boolean).join(" ")
        : t("faqApplyCareers", { company: input.company, ats: input.apply.ats }),
  });
  return out;
}

export function faqJsonLd(items: JobFaqItem[]) {
  if (!items.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}
