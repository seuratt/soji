import type { Faq } from "@/lib/list-schema";

/** Visible FAQ of a list page; the FAQPage JSON-LD is built from the same array (SEO-09). */
export function ListFaq({ title, faq }: { title: string; faq: Faq[] }) {
  if (faq.length === 0) return null;
  return (
    <section className="mt-16 max-w-3xl" aria-labelledby="list-faq">
      <h2 id="list-faq" className="font-display text-2xl font-semibold text-text">{title}</h2>
      <dl className="mt-6 space-y-5">
        {faq.map((f) => (
          <div key={f.q}>
            <dt className="font-semibold text-text">{f.q}</dt>
            <dd className="mt-1.5 leading-relaxed text-text-muted">{f.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
