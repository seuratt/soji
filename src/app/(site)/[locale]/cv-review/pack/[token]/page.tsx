import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Check, ExternalLink, FileDown } from "lucide-react";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { CopyTextButton } from "@/components/cv-delivery-forms";
import { prisma } from "@/lib/prisma";
import { cvMessages, fill } from "@/lib/cv/i18n";
import { parseAnalysis } from "@/lib/cv/rebuild";
import { parsePrefs } from "@/lib/cv/prefs";
import { reportDeadline, shownJobs, type PackSummary } from "@/lib/cv/pack";
import { linkedinSearchUrl } from "@/lib/cv/market/linkedin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Market Match", robots: { index: false, follow: false } };

const card = "rounded-2xl border border-surface-border bg-surface p-5 sm:p-6";
const BTN = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold";

async function isAdmin() {
  try {
    const { auth } = await import("@/auth");
    return !!(await auth());
  } catch {
    return false;
  }
}

export default async function CvPackPage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const pack = /^[a-f0-9]{48}$/.test(token) ? await prisma.cvPack.findUnique({ where: { token } }) : null;
  const row = pack ? await prisma.cvReview.findUnique({ where: { id: pack.cvId } }) : null;
  const preview = !!pack && pack.status === "READY" && (await isAdmin());
  const m = cvMessages(row?.reportLocale ?? locale);
  const p = m.cv.pack;
  const wrap = (children: React.ReactNode) => (
    <Container className="py-14 sm:py-20">
      <div lang={row?.reportLocale ?? locale} className="mx-auto max-w-4xl space-y-8">{children}</div>
    </Container>
  );

  if (pack && row && pack.status === "BUILDING" && (await isAdmin())) {
    return wrap(
      <div className={`${card} text-center`}>
        <h1 className="font-display text-2xl font-semibold text-text">{p.buildingTitle}</h1>
        <p className="mt-3 text-text-muted">{p.buildingBody}</p>
      </div>,
    );
  }
  if (!pack || !row || row.status === "PURGED" || row.refundedAt || (pack.status !== "DELIVERED" && !preview)) {
    return wrap(
      <div className={`${card} text-center`}>
        <h1 className="font-display text-2xl font-semibold text-text">{p.notFoundTitle}</h1>
        <p className="mt-3 text-text-muted">{p.notFoundBody}</p>
      </div>,
    );
  }

  const analysis = parseAnalysis(row.aiResult);
  const shown = shownJobs(pack, analysis?.marketSelection);
  const jobs = shown.map((x) => x.job);
  const messages = new Map((analysis?.applicationMessages ?? []).map((x) => [x.jobId, x.text]));
  const versions = new Set((analysis?.tailoredCvs ?? []).map((t) => t.jobId));
  const summary = (pack.summary ?? null) as PackSummary | null;
  const fmt = (d: string | Date) => new Intl.DateTimeFormat(row.reportLocale, { dateStyle: "medium" }).format(new Date(d));
  const checkedAt = pack.verifiedAt ?? pack.createdAt;
  const deadline = pack.deliveredAt ? reportDeadline(pack.deliveredAt) : null;
  const prefs = parsePrefs(row.prefs as Record<string, unknown> | null);
  const regionNames = new Intl.DisplayNames([row.reportLocale], { type: "region" });
  const countryName = prefs?.countries.find((c) => /^[A-Z]{2}$/.test(c));
  const keywords = [...(summary?.topTerms.map((t) => t.term) ?? []), ...(analysis?.improvedCv.headline.split(/\W+/).filter((w) => w.length > 3) ?? [])].slice(0, 6);
  const linkedin = linkedinSearchUrl({ keywords, countryName: countryName ? regionNames.of(countryName) : undefined, remote: true });
  const mailto = `mailto:info@sojistudio.com?subject=${encodeURIComponent(`${p.reportSubject} ${token.slice(0, 8)}`)}&body=${encodeURIComponent(p.reportBody)}`;

  return wrap(
    <>
      {preview && <p role="status" className="rounded-xl border border-line bg-white/[0.04] p-3 text-sm text-text-muted">{p.previewNote}</p>}
      <header>
        <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">{p.title}</h1>
        <p className="mt-3 text-text-muted">{fill(p.intro, { n: jobs.length, date: fmt(checkedAt) })}</p>
      </header>

      {jobs.length === 0 ? (
        <div className={card}><p className="text-text-muted">{p.none}</p></div>
      ) : (
        <ol className="space-y-5">
          {shown.map(({ job: j, fit, why }, i) => {
            const msg = messages.get(j.id);
            return (
              <li key={j.id} className={card}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-text-muted">#{i + 1}</p>
                    <h2 className="font-display text-xl font-semibold text-text"><span lang="en">{j.title}</span></h2>
                    <p className="mt-1 text-sm text-text-muted"><span lang="en">{j.company}</span> · {j.location}{j.workplace && j.workplace !== "remote" ? ` · ${m.cv.flow.workplace[j.workplace]}` : ""}{j.countries === "worldwide" ? ` · ${p.worldwide}` : ""}</p>
                  </div>
                  <a href={j.applyUrl ?? j.url} target="_blank" rel="noopener noreferrer nofollow" className={`${BTN} bg-accent-button text-white hover:opacity-90`}>
                    {p.open}<ExternalLink className="size-4" aria-hidden />
                  </a>
                </div>
                {why && (
                  <p className="mt-3 text-sm text-text">
                    <span className="font-medium">{p.whyTitle}</span>{fit !== null ? ` · ${fill(p.fit, { n: fit })}` : ""}: {why}
                  </p>
                )}
                <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
                  <span className="inline-flex items-center gap-1 font-medium text-text"><Check className="size-3.5 text-accent-strong" aria-hidden />{fill(p.verifiedOn, { date: fmt(j.verifiedAt) })}</span>
                  {j.postedAt && <span>{fill(p.postedOn, { date: fmt(j.postedAt) })}</span>}
                  <a href={j.attribution.url} target="_blank" rel="noopener noreferrer" className="underline">{fill(p.via, { source: j.attribution.name })}</a>
                  {j.salary && <span>{j.salary}</span>}
                </p>
                {versions.has(j.id) && (
                  <div className="mt-4 rounded-xl bg-white/[0.04] p-4">
                    <a href={`${preview ? `/api/admin/cv/${row.id}/variant` : `/api/cv/pdf/${row.token}`}?job=${encodeURIComponent(j.id)}`} className={`${BTN} border border-line text-text hover:bg-white/[0.04]`}>
                      <FileDown className="size-4" aria-hidden />{p.cvForRole}
                    </a>
                    <p className="mt-2 text-xs text-text-muted">{p.cvForRoleNote}</p>
                  </div>
                )}
                {msg && (
                  <div className="mt-4 rounded-xl bg-white/[0.04] p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{p.messageTitle}</p>
                    <p lang="en" className="mt-2 whitespace-pre-line text-sm text-text">{msg}</p>
                    <div className="mt-3"><CopyTextButton text={msg} label={p.copyMessage} done={p.copied} /></div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {summary && summary.total > 0 && (
        <section className={card} aria-labelledby="market-title">
          <h2 id="market-title" className="font-semibold text-text">{p.marketTitle}</h2>
          <p className="mt-1 text-xs text-text-muted">{fill(p.marketNote, { date: fmt(summary.checkedAt) })}</p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-text">
            <li>{fill(p.marketTotal, { n: summary.total, w: summary.worldwide })}</li>
            {summary.topTerms.length > 0 && <li>{fill(p.marketTerms, { terms: summary.topTerms.map((t) => `${t.term} (${t.count})`).join(", ") })}</li>}
            {summary.sources.length > 0 && <li>{fill(p.marketSources, { sources: summary.sources.map((s) => `${s.name} (${s.count})`).join(", ") })}</li>}
            {summary.salaries.map((s) => <li key={`${s.company}-${s.title}`}>{fill(p.marketSalary, { title: s.title, company: s.company, salary: s.salary, source: s.source })}</li>)}
          </ul>
        </section>
      )}

      <section className={card}>
        <h2 className="font-semibold text-text">{p.linkedinTitle}</h2>
        <p className="mt-1 text-sm text-text-muted">{p.linkedinBody}</p>
        <a href={linkedin} target="_blank" rel="noopener noreferrer nofollow" className={`${BTN} mt-3 border border-line text-text hover:bg-white/[0.04]`}>{p.linkedinCta}<ExternalLink className="size-4" aria-hidden /></a>
      </section>

      <section className={card}>
        <h2 className="font-semibold text-text">{p.closedTitle}</h2>
        <p className="mt-1 text-sm text-text-muted">{deadline ? fill(p.closedBody, { days: 7, date: fmt(deadline) }) : p.closedBodyNoDate}</p>
        <a href={mailto} className={`${BTN} mt-3 border border-line text-text hover:bg-white/[0.04]`}>{p.closedCta}</a>
      </section>

      <footer className="space-y-2 border-t border-line pt-6 text-xs text-text-muted">
        <p>{p.footnote}</p>
        <p><Link href={`/cv-review/r/${row.token}`} className="underline">{p.backToCv}</Link> · <Link href={`/cv-review/delete/${row.token}`} className="underline">{m.cv.paid.delivery.deleteNote}</Link></p>
      </footer>
    </>,
  );
}
