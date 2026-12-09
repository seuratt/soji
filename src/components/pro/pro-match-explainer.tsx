import { headers } from "next/headers";
import { Container } from "@/components/container";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { DEMO_AREAS, DEMO_MODES } from "@/lib/pro/demo-match";
import { explainerCopy } from "@/lib/pro/match-explainer-copy";
import { countryFromHeaders } from "@/lib/pro/regions";
import { ProDemo } from "./pro-demo";

/**
 * Onda 2 · /pro: "How we calculate" (the inputs, one real scoring example, what an incomplete profile does) and the demo
 * without an account (3 questions, 3 real roles with their %, the rest blurred until sign-up). No AI anywhere.
 */
export async function ProMatchExplainer({ locale, signupHref }: { locale: string; signupHref: string }) {
  const c = explainerCopy(locale);
  const h = c.how;
  const names = new Intl.DisplayNames([locale === "pt" ? "pt-PT" : locale], { type: "region" });
  const countries = COUNTRY_CODES.map((code) => ({ value: code, label: names.of(code) ?? code })).sort((a, b) => a.label.localeCompare(b.label, locale));
  const ip = countryFromHeaders(await headers());
  const defaultCountry = ip && COUNTRY_CODES.includes(ip) ? ip : "";

  return (
    <>
      <section className="py-24 sm:py-32" id="how-we-calculate" aria-labelledby="pro-how-title">
        <Container>
          <Pill>{h.eyebrow}</Pill>
          <h2 id="pro-how-title" className="mx-auto mt-5 max-w-3xl text-center text-[clamp(30px,4.2vw,52px)] leading-[1.05] font-semibold tracking-[-0.04em] text-balance">
            {h.title} <span className="font-[family-name:var(--font-pro-serif)] text-[1.06em] font-normal tracking-[-0.01em] italic">{h.titleSerif}</span>
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-center leading-relaxed text-text-muted">{h.lead}</p>

          <div className="mt-14 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <h3 className="text-lg font-semibold tracking-[-0.01em]">{h.inputsTitle}</h3>
              <dl className="mt-4 divide-y divide-white/[0.08] border-y border-white/[0.08]">
                {h.inputs.map((x) => (
                  <div key={x.name} className="grid gap-1 py-4 sm:grid-cols-[9rem_1fr] sm:gap-4">
                    <dt className="font-semibold">{x.name}</dt>
                    <dd className="text-sm leading-relaxed text-text-muted">{x.body}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="flex flex-col gap-6">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <h3 className="text-lg font-semibold tracking-[-0.01em]">{h.exampleTitle}</h3>
                <p className="mt-3 text-sm leading-relaxed text-text-muted">{h.exampleWho}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-text-muted">{h.exampleJob}</p>
                <ul className="mt-4 flex flex-col gap-2 text-sm">
                  {h.exampleSteps.map((s) => (
                    <li key={s.label} className="flex items-baseline justify-between gap-4 border-b border-white/[0.06] pb-2">
                      <span>{s.label}</span>
                      <span className="shrink-0 font-semibold tabular-nums text-accent-strong">{s.pts}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 font-semibold tabular-nums">{h.exampleTotal}</p>
                <ul className="mt-3 flex flex-col gap-1.5 text-[13px] leading-relaxed text-text-muted">
                  {h.exampleOthers.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
                <p className="mt-4 text-[13px] leading-relaxed text-text-muted">{h.bands}</p>
              </div>
              <div className="rounded-2xl border border-white/10 p-6">
                <h3 className="text-lg font-semibold tracking-[-0.01em]">{h.incompleteTitle}</h3>
                <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-text-muted">
                  {h.incomplete.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                <p className="mt-4 text-[13px] leading-relaxed text-text-muted">{h.never}</p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="pb-24 sm:pb-32" id="try" aria-labelledby="pro-demo-title">
        <Container className="max-w-4xl">
          <Pill>{c.demo.eyebrow}</Pill>
          <h2 id="pro-demo-title" className="mx-auto mt-5 max-w-3xl text-center text-[clamp(30px,4.2vw,52px)] leading-[1.05] font-semibold tracking-[-0.04em] text-balance">
            {c.demo.title} <span className="font-[family-name:var(--font-pro-serif)] text-[1.06em] font-normal tracking-[-0.01em] italic">{c.demo.titleSerif}</span>
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-center leading-relaxed text-text-muted">{c.demo.lead}</p>
          <ProDemo
            c={c.demo}
            locale={locale}
            areas={Object.keys(DEMO_AREAS).map((k) => ({ value: k, label: c.demo.areas[k as keyof typeof DEMO_AREAS] }))}
            modes={DEMO_MODES.map((m) => ({ value: m, label: c.demo.modes[m] }))}
            countries={countries}
            defaultCountry={defaultCountry}
            signupHref={signupHref}
          />
        </Container>
      </section>
    </>
  );
}

/** The /pro eyebrow pill (same look as the page's own Eyebrow). */
function Pill({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex justify-center">
      <span className="inline-flex h-7 items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.03] px-3 text-[12.5px] text-text-muted">
        <i className="size-1.5 rounded-full bg-accent-strong shadow-[0_0_10px_var(--color-accent)]" aria-hidden />
        {children}
      </span>
    </p>
  );
}
