import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { BadgeCheck, Check } from "lucide-react";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { SampleQuestion } from "@/components/academy/sample-question";
import { academyVisible } from "@/lib/academy/gate";
import { academyLocale, fill } from "@/lib/academy/locale";
import { getCourse } from "@/lib/academy/content";
import { academyPrice, getAcademySettings } from "@/lib/academy/settings";
import { EXAM } from "@/lib/academy/access";
import { SALES_COPY } from "@/lib/academy/copy-sales";
import { LEARN_COPY } from "@/lib/academy/copy-learn";
import { VOUCHER_DAYS } from "@/lib/academy/payments";
import { COURSE_NAME } from "@/lib/academy/certificate";
import { getCvSettings } from "@/lib/cv/settings";
import { getLearner } from "@/lib/academy/session";
import { hasPaid } from "@/lib/academy/access";
import { formatEur, parsePricing } from "@/lib/cv/pricing";
import { cvAlternates } from "@/lib/cv/seo";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const c = SALES_COPY[academyLocale(locale)].meta;
  // The course exists in three languages; the other site languages show English and stay out of search.
  return { title: c.title, description: c.description, ...cvAlternates(locale, "academy") };
}

export default async function AcademySalesPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (!(await academyVisible())) notFound();
  const l = academyLocale(locale);
  const c = SALES_COPY[l];
  const [settings, course, cv, learner] = await Promise.all([getAcademySettings(), getCourse(l), getCvSettings(), getLearner()]);
  const paid = hasPaid(learner);
  const price = academyPrice(settings);
  const fmtDate = (d: Date) => new Intl.DateTimeFormat(l, { year: "numeric", month: "long", day: "numeric" }).format(d);
  const minutes = course.reduce((s, m) => s + m.minutes, 0);
  const hours = Math.max(1, Math.round(minutes / 60));
  const firstFree = course.find((m) => m.free) ?? course[0];
  const freeHref = firstFree ? `/academy/m/${firstFree.slug}/1` : "/academy/signup";
  const value = formatEur(parsePricing(cv.pricingRaw).tier2.standard);
  const vars = { q: EXAM.questions, m: EXAM.minutes, p: EXAM.passPercent, a: EXAM.maxAttempts, h: hours, days: VOUCHER_DAYS, value };
  const priceText = fill(c.hero.price, { price: formatEur(price.amountCents) });
  const launchText = price.launch && price.until && price.regularCents ? fill(c.hero.launch, { price: formatEur(price.amountCents), date: fmtDate(price.until), regular: formatEur(price.regularCents) }) : null;

  const cta = (label: string, primary: boolean, href: string) => (
    <Link href={href} className={`inline-flex min-h-12 items-center justify-center rounded-full px-8 text-base font-semibold ${primary ? "bg-accent-button text-white hover:opacity-90" : "border border-line text-text hover:border-accent/50"}`}>{label}</Link>
  );

  return (
    <>
      <section className="border-b border-line">
        <Container className="max-w-4xl py-14 sm:py-20">
          <p className="text-sm font-medium uppercase tracking-wide text-accent-strong">{c.hero.kicker}</p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-tight text-text sm:text-5xl">{c.hero.title}</h1>
          <p className="mt-5 max-w-2xl text-lg text-text-muted">{c.hero.sub}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {learner ? (
              <>
                {cta(LEARN_COPY[l].dash.continueCta, true, "/academy/me")}
                {!paid && cta(c.hero.ctaBuy, false, "/academy/me#buy")}
              </>
            ) : (
              <>{cta(c.hero.ctaFree, true, freeHref)}{cta(c.hero.ctaBuy, false, "/academy/signup?src=sales-hero")}</>
            )}
          </div>
          {!paid && (<><p className="mt-4 text-sm text-text-muted">{priceText}</p>
          {launchText && <p className="mt-1 text-sm font-medium text-accent-strong">{launchText}</p>}</>)}
          <p className="mt-3 text-xs text-text-muted">{c.hero.note}</p>
        </Container>
      </section>

      <Container className="max-w-4xl space-y-16 py-14 sm:py-20">
        <section aria-labelledby="learn-h">
          <h2 id="learn-h" className="font-display text-3xl font-semibold text-text">{c.learn.title}</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {c.learn.items.map(([t, d]) => (
              <li key={t} className="rounded-2xl border border-line bg-surface p-5"><p className="font-semibold text-text">{t}</p><p className="mt-1 text-text-muted">{d}</p></li>
            ))}
          </ul>
        </section>

        {course.length > 0 && (
          <section aria-labelledby="program-h">
            <h2 id="program-h" className="font-display text-3xl font-semibold text-text">{c.program.title}</h2>
            <p className="mt-3 text-text-muted">{c.program.intro}</p>
            <ol className="mt-6 space-y-3">
              {course.map((m) => (
                <li key={m.id} className="flex items-start gap-4 rounded-2xl border border-line bg-surface p-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/[0.06] font-semibold text-text">{m.order}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-text">{m.title}</p>
                    <p className="mt-0.5 text-sm text-text-muted">{m.summary}</p>
                  </div>
                  <div className="shrink-0 text-right text-xs text-text-muted">
                    <p className={m.free ? "font-semibold text-success" : ""}>{m.free ? c.program.free : c.program.paid}</p>
                    <p>{fill(c.program.minutes, { n: m.minutes })}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-sm text-text-muted">{fill(c.program.total, { n: course.length, h: hours })}</p>
            <div className="mt-5">{cta(c.program.open, false, freeHref)}</div>
          </section>
        )}

        <section aria-labelledby="sample-h">
          <h2 id="sample-h" className="font-display text-3xl font-semibold text-text">{c.sample.title}</h2>
          <p className="mt-3 text-text-muted">{fill(c.sample.intro, vars)}</p>
          <div className="mt-6"><SampleQuestion c={c.sample} /></div>
        </section>

        <section aria-labelledby="get-h">
          <h2 id="get-h" className="font-display text-3xl font-semibold text-text">{c.get.title}</h2>
          <ul className="mt-6 space-y-3">
            {c.get.items.map(([t, d]) => (
              <li key={t} className="flex items-start gap-3"><Check className="mt-1 size-5 shrink-0 text-accent-strong" aria-hidden /><p className="text-text"><strong>{t}.</strong> <span className="text-text-muted">{fill(d, vars)}</span></p></li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="cert-h">
          <h2 id="cert-h" className="font-display text-3xl font-semibold text-text">{c.cert.title}</h2>
          <p className="mt-3 text-text-muted">{c.cert.intro}</p>
          <div className="mt-6 rounded-3xl border border-line bg-surface p-6" aria-label={c.cert.example}>
            <p className="inline-block rounded-full bg-warning/10 px-3 py-1 text-xs font-medium text-text">{c.cert.example}</p>
            <p className="mt-4 flex items-center gap-2 text-lg font-semibold text-success"><BadgeCheck className="size-5" aria-hidden />{c.cert.pageTitle}</p>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-text-muted">{c.cert.holder}</dt><dd className="text-text">A. S.</dd></div>
              <div><dt className="text-text-muted">{COURSE_NAME}</dt><dd className="font-mono text-text">XXXXXXXXXXXX</dd></div>
            </dl>
            <p className="mt-4 border-t border-line pt-3 text-xs text-text-muted">{c.cert.honest}</p>
          </div>
        </section>

        <section aria-labelledby="who-h">
          <h2 id="who-h" className="font-display text-3xl font-semibold text-text">{c.who.title}</h2>
          <p className="mt-3 max-w-2xl text-text-muted">{c.who.body}</p>
        </section>

        <section aria-labelledby="faq-h">
          <h2 id="faq-h" className="font-display text-3xl font-semibold text-text">{c.faq.title}</h2>
          <div className="mt-6 divide-y divide-line rounded-2xl border border-line">
            {c.faq.items.map(([q, a]) => (
              <details key={q} className="group px-5 py-4"><summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-medium text-text">{q}<span aria-hidden className="text-text-muted group-open:rotate-45">+</span></summary><p className="mt-2 text-text-muted">{fill(a, vars)}</p></details>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-accent/30 bg-accent-soft p-8 text-center">
          <h2 className="font-display text-3xl font-semibold text-text">{c.final.title}</h2>
          <p className="mt-2 text-text-muted">{c.final.body}</p>
          <div className="mt-6 flex justify-center">{learner ? cta(LEARN_COPY[l].dash.continueCta, true, "/academy/me") : cta(c.final.cta, true, freeHref)}</div>
          <p className="mt-4 text-sm text-text-muted">{priceText}</p>
          {launchText && <p className="mt-1 text-sm font-medium text-accent-strong">{launchText}</p>}
          <p className="mt-3 text-xs"><Link href="/academy/legal" className="text-text-muted underline">{LEARN_COPY[l].dash.legal}</Link></p>
        </section>
      </Container>
    </>
  );
}
