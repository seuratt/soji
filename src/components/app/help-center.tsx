import Link from "next/link";
import { BookOpen, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AppLocale } from "@/lib/app/copy";
import { SUPPORT_COPY } from "@/lib/app/copy-support";
import { HELP_ARTICLES, HELP_UI, searchHelp, type HelpArticle } from "@/lib/app/help-articles";

/**
 * APP-144 · Article search and topics, shown above the help requests (App) or the access form (sessionless channel).
 * Plain GET form, so it works without JavaScript. `articleHref` builds the link for each surface.
 */
export function HelpCenter({ locale, query, action, articleHref, publicOnly = false, supportHref }: {
  locale: AppLocale; query: string; action: string; articleHref: (slug: string) => string; publicOnly?: boolean; supportHref?: string;
}) {
  const ui = HELP_UI[locale];
  const names = SUPPORT_COPY[locale].categoryNames;
  const searching = query.trim().length > 0;
  const found = searchHelp(locale, query, { publicOnly });
  const pool = HELP_ARTICLES.filter((a) => !publicOnly || a.public);
  const item = (a: HelpArticle) => (
    <li key={a.slug}>
      <Link href={articleHref(a.slug)} className="grid min-h-11 gap-0.5 rounded-lg px-3 py-2 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
        <span className="text-sm font-semibold">{a.body[locale].title}</span>
        <span className="text-xs text-muted-foreground">{a.body[locale].summary}</span>
      </Link>
    </li>
  );
  return (
    <section aria-labelledby="help-center-title" className="grid gap-3 rounded-xl border bg-card p-4 text-card-foreground sm:p-5">
      <div className="flex items-start gap-2">
        <BookOpen className="mt-1 size-4 shrink-0 text-brand" aria-hidden />
        <div>
          <h2 id="help-center-title" className="text-lg font-semibold tracking-tight">{ui.heading}</h2>
          <p className="text-sm text-muted-foreground">{ui.intro}</p>
        </div>
      </div>
      <form action={action} method="get" role="search" className="flex gap-2">
        <label htmlFor="help-search" className="sr-only">{ui.search}</label>
        <Input id="help-search" name="q" type="search" defaultValue={query} maxLength={80} placeholder={ui.search} className="h-11 bg-background" />
        <Button type="submit" variant="outline" className="min-h-11"><Search className="size-4" aria-hidden /><span className="sr-only sm:not-sr-only">{ui.searchButton}</span></Button>
      </form>
      {searching ? (
        <div className="grid gap-1" aria-live="polite">
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{ui.results}</h3>
          {found.length ? <ul className="grid gap-1">{found.map(item)}</ul> : (
            <p className="text-sm text-muted-foreground">{ui.noResults}{supportHref && <> <Link href={supportHref} className="font-medium text-brand underline underline-offset-4">{ui.open}</Link></>}</p>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {[...new Set(pool.map((a) => a.category))].map((category) => (
            <div key={category} className="grid content-start gap-1">
              <h3 className="px-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">{names[category]}</h3>
              <ul className="grid gap-1">{pool.filter((a) => a.category === category).map(item)}</ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** One article, with who reviewed it and when, and the way to the team right after reading it. */
export function HelpArticleView({ locale, article, backHref, supportHref, supportLabel }: {
  locale: AppLocale; article: HelpArticle; backHref: string; supportHref: string; supportLabel?: string;
}) {
  const ui = HELP_UI[locale];
  const b = article.body[locale];
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(`${article.reviewedAt}T12:00:00Z`));
  return (
    <article className="grid max-w-2xl gap-4">
      <Link href={backHref} className="w-fit text-sm font-medium text-brand underline-offset-4 hover:underline">← {ui.back}</Link>
      <header className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{b.title}</h1>
        <p className="text-muted-foreground">{b.summary}</p>
      </header>
      <ol className="grid list-decimal gap-3 pl-5 text-sm leading-6 marker:font-semibold marker:text-muted-foreground">
        {b.steps.map((step, i) => <li key={i} className="pl-1">{step}</li>)}
      </ol>
      <p className="text-xs text-muted-foreground">{ui.reviewed.replace("{owner}", article.owner).replace("{date}", date)}</p>
      <div className="grid gap-2 rounded-xl border bg-card p-4 text-card-foreground">
        <p className="font-semibold">{ui.still}</p>
        <Button asChild className="w-fit min-h-11 bg-brand-button text-white hover:bg-brand-button/90"><Link href={supportHref}>{supportLabel ?? ui.open}</Link></Button>
      </div>
    </article>
  );
}
