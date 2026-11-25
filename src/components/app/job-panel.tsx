"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { BadgeCheck, ExternalLink, MapPin, Wallet } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { jobDetail } from "@/app/actions/app-jobs";
import type { JobDetail } from "@/lib/app/job-detail";
import type { SojiJob } from "@/lib/app/jobs-feed";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import { EligibilityBox } from "./jobs-feed";
import { Pill } from "./states";

type C = (typeof JOBS_COPY)["en"];
type Names = { country: (code: string) => string; language: (code: string) => string };

/**
 * Job panel (audit 2026-11-25, step 2): "View job" opens the role here instead of leaving the App. Right sheet of 560 px on
 * desktop, full screen on mobile. The list keeps its scroll; the URL carries ?job= so links and the back button work.
 */
export function JobPanel({
  job,
  locale,
  c,
  names,
  canEdit,
  pending,
  onClose,
  onTrack,
}: {
  job: SojiJob | null;
  locale: string;
  c: C;
  names: Names;
  canEdit: boolean;
  pending: boolean;
  onClose: () => void;
  onTrack: (slug: string, status: "SAVED" | "APPLIED") => void;
}) {
  const [detail, setDetail] = useState<{ slug: string; data: JobDetail | null } | null>(null);
  const [fullFor, setFullFor] = useState<string | null>(null);
  const slug = job?.slug ?? null;
  const full = !!slug && fullFor === slug;

  useEffect(() => {
    if (!slug) return;
    let alive = true;
    jobDetail(locale, slug)
      .then((data) => alive && setDetail({ slug, data }))
      .catch(() => alive && setDetail({ slug, data: null }));
    return () => {
      alive = false;
    };
  }, [slug, locale]);

  const d = detail?.slug === slug ? detail.data : undefined; // undefined = loading, null = gone
  const intl = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en";
  const salary = job && job.salary.min != null ? c.pay.replace("{min}", String(job.salary.min)).replace("{max}", String(job.salary.max ?? job.salary.min)).replace("{cur}", job.salary.currency) : (job?.salaryText ?? null);
  const long = (d?.description.length ?? 0) > 900;

  return (
    <Sheet open={!!job} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 data-[state=closed]:duration-200 data-[state=open]:duration-200 motion-reduce:animate-none sm:max-w-[560px]"
      >
        {job && (
          <>
            <SheetHeader className="gap-1.5 border-b px-5 pt-5 pb-4 pr-12">
              <SheetTitle className="text-lg leading-snug">{job.title}</SheetTitle>
              <SheetDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {job.source === "tech" && <span className="rounded border px-1.5 py-px text-xs font-medium text-foreground/80">{c.source.tech}</span>}
                <span className="font-medium text-foreground">{job.company}</span>
                {d && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5" aria-hidden />
                    {[d.remote ? c.panel.remote : null, d.location].filter(Boolean).join(" · ")}
                  </span>
                )}
                {salary && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Wallet className="size-3.5" aria-hidden />
                    {salary}
                  </span>
                )}
              </SheetDescription>
              {d && (
                <div>
                  {d.verifiedAt ? (
                    <Pill tone="brand" icon={<BadgeCheck />}>
                      {c.panel.verified.replace("{date}", new Date(d.verifiedAt).toLocaleDateString(intl, { day: "numeric", month: "short" }))}
                    </Pill>
                  ) : (
                    <span className="text-xs text-muted-foreground">{c.panel.notVerified}</span>
                  )}
                </div>
              )}
            </SheetHeader>

            <div className="flex-1 overflow-y-auto px-5 py-5">
              <div className="grid gap-6">
                {job.elig && (
                  <section className="rounded-xl border bg-card p-4">
                    <EligibilityBox elig={job.elig} c={c} names={names} employer={job.source === "tech"} />
                  </section>
                )}
                <section aria-labelledby="job-panel-about" className="grid gap-2">
                  <h3 id="job-panel-about" className="font-semibold">
                    {c.panel.about}
                  </h3>
                  {d === undefined ? (
                    <div className="grid gap-2" aria-label={c.panel.loading}>
                      <Skeleton className="h-4 w-11/12" />
                      <Skeleton className="h-4 w-10/12" />
                      <Skeleton className="h-4 w-9/12" />
                      <Skeleton className="h-4 w-11/12" />
                    </div>
                  ) : d === null ? (
                    <p className="text-sm text-muted-foreground">{c.panel.gone}</p>
                  ) : (
                    <>
                      <div
                        className={cn(
                          "relative text-sm leading-relaxed text-muted-foreground [&_a]:text-brand [&_a]:underline [&_h1]:mt-4 [&_h1]:font-semibold [&_h1]:text-foreground [&_h2]:mt-4 [&_h2]:font-semibold [&_h2]:text-foreground [&_h3]:mt-3 [&_h3]:font-medium [&_h3]:text-foreground [&_li]:mb-1 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-3 [&_strong]:text-foreground [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5",
                          long && !full && "max-h-72 overflow-hidden after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-16 after:bg-gradient-to-t after:from-background",
                        )}
                      >
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{d.description}</ReactMarkdown>
                      </div>
                      {long && (
                        <button type="button" onClick={() => setFullFor(full ? null : slug)} aria-expanded={full} className="justify-self-start text-sm font-medium text-brand hover:underline">
                          {full ? c.panel.readLess : c.panel.readMore}
                        </button>
                      )}
                    </>
                  )}
                </section>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t bg-card-header px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex">
              {d && (
                <Button asChild className="col-span-2 bg-brand-button text-white hover:bg-brand-button/90">
                  <a href={d.applyHref} target="_blank" rel="noopener">
                    <ExternalLink /> {c.panel.applyExternal}
                  </a>
                </Button>
              )}
              {canEdit && !job.status && (
                <Button variant="outline" disabled={pending} onClick={() => onTrack(job.slug, "SAVED")}>
                  {c.save}
                </Button>
              )}
              {canEdit && job.status !== "APPLIED" && (
                <Button variant="outline" disabled={pending} onClick={() => onTrack(job.slug, "APPLIED")}>
                  {c.applied}
                </Button>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
