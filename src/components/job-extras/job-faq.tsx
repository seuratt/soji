import { getTranslations } from "next-intl/server";
import { faqJsonLd, type JobFaqItem } from "@/lib/job-extras/job-faq";
import { jsonLdString } from "@/lib/seo";

/** The job FAQ (SEO-13): the visible questions and the FAQPage JSON-LD are the same strings. */
export async function JobFaq({ locale, items }: { locale: string; items: JobFaqItem[] }) {
  const ld = faqJsonLd(items);
  if (!ld) return null;
  const t = await getTranslations({ locale, namespace: "jobExtras" });
  return (
    <section className="mt-12" aria-labelledby="job-faq">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(ld) }} />
      <h2 id="job-faq" className="font-display text-xl font-semibold text-text">{t("faqTitle")}</h2>
      <dl className="mt-5 space-y-5">
        {items.map((f) => (
          <div key={f.q}>
            <dt className="font-semibold text-text">{f.q}</dt>
            <dd className="mt-1.5 text-sm leading-relaxed text-text-muted">{f.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
