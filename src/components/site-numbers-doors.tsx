import { ArrowRight } from "lucide-react";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { roughFigure } from "@/lib/pro/site-stats";
import { updatedStamp, type SiteNumbers } from "@/lib/site-numbers";
import { numbersCopy } from "@/lib/site-numbers-copy";
import { fill } from "@/lib/pro/copy";

/**
 * Onda 2 · The home's grand total and its three doors (AI jobs, Tech & Startups, Worldwide), all from the one daily summary
 * (site-numbers.ts), each with the same "Updated DD/MM HH:MM" and one line on what it counts. A section that is off, or a
 * figure of 0, leaves its door out.
 */
export function SiteNumbersDoors({ numbers, locale }: { numbers: SiteNumbers | null; locale: string }) {
  if (!numbers || numbers.total <= 0) return null;
  const c = numbersCopy(locale);
  const updated = fill(c.updated, { date: updatedStamp(numbers.at) });
  const doors = (
    [
      ["ai", numbers.ai, "/jobs"],
      ["tech", numbers.tech, "/jobs/tech-startups"],
      ["world", numbers.world, "/jobs/worldwide"],
    ] as const
  )
    .map(([key, n, href]) => ({ key, href, figure: n ? roughFigure(n, locale) : null, ...c.doors[key] }))
    .filter((d) => d.figure);
  const total = roughFigure(numbers.total, locale);

  return (
    <section className="py-16 sm:py-20" aria-labelledby="site-numbers-title">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-[0.14em] text-text-muted uppercase">{c.eyebrow}</p>
          <h2 id="site-numbers-title" className="mt-3 font-display text-2xl font-semibold text-balance text-text sm:text-3xl">
            {c.title}
          </h2>
          <p className="mt-8 font-display text-5xl font-semibold tracking-[-0.04em] text-text tabular-nums sm:text-6xl">{total}</p>
          <p className="mt-2 text-base text-text">{c.totalLabel}</p>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-text-muted">{c.totalBasis}</p>
          <p className="mt-2 text-xs text-text-muted">{updated}</p>
        </div>
        <ul className={`mt-12 grid gap-4 ${doors.length === 3 ? "md:grid-cols-3" : doors.length === 2 ? "md:grid-cols-2" : ""}`}>
          {doors.map((d) => (
            <li key={d.key}>
              <Link
                href={d.href}
                className="group flex h-full flex-col rounded-2xl border border-line bg-white/[0.02] p-6 transition-colors hover:border-accent/60 hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span className="text-xs font-semibold tracking-wide text-accent-strong uppercase">{d.tag}</span>
                <span className="mt-3 text-lg font-semibold text-text">{d.name}</span>
                <span className="mt-4 font-display text-4xl font-semibold tracking-[-0.03em] text-text tabular-nums">{d.figure}</span>
                <span className="mt-3 text-sm leading-relaxed text-text-muted">{d.basis}</span>
                <span className="mt-2 text-xs text-text-muted">{updated}</span>
                <span className="mt-auto flex items-center gap-1.5 pt-6 text-sm font-semibold text-accent-strong">
                  {d.cta}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
