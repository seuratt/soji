"use client";

import { useActionState, useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { AlertCapture } from "@/components/alert-capture";
import { subscribeToNewsletter, type SubscribeState } from "@/app/actions/newsletter";
import { markSubscribed } from "@/lib/track";
import { JobCard, type JobCardData } from "@/components/job-card";
import { Link } from "@/i18n/navigation";
import { canSave, useSavedJobs } from "@/hooks/use-saved-jobs";
import { track } from "@/lib/track";

type Loaded = (Omit<JobCardData, "verifiedAt"> & { verifiedAt: string | null; open: boolean });

export function SavedJobsView({ locale }: { locale: string }) {
  const t = useTranslations("saved");
  const { saved } = useSavedJobs();
  const [jobs, setJobs] = useState<Loaded[] | null>(null);
  const storage = useSyncExternalStore(() => () => {}, canSave, () => true);
  const slugKey = saved.map((s) => s.slug).join(",");
  const [mail, mailAction, mailPending] = useActionState(subscribeToNewsletter, { status: "idle" } as SubscribeState);

  useEffect(() => {
    if (mail.status === "success") markSubscribed();
  }, [mail]);

  useEffect(() => {
    track("saved_page_view", { locale, count: saved.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!slugKey) return;
    let live = true;
    fetch("/api/jobs/by-slugs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slugs: slugKey.split(","), locale }) })
      .then((r) => r.json())
      .then((d: { jobs: Loaded[] }) => live && setJobs(d.jobs))
      .catch(() => live && setJobs([]));
    return () => {
      live = false;
    };
  }, [slugKey, locale]);

  if (!storage) return <p className="mt-10 rounded-2xl border border-surface-border bg-surface p-6 text-sm text-text-muted">{t("noStorage")}</p>;
  if (slugKey && jobs === null) return <p className="mt-10 text-sm text-text-muted">{t("loading")}</p>;

  // Newest saved first, keeping only roles that still exist.
  const order = new Map(saved.map((s, i) => [s.slug, i]));
  const list = [...(slugKey ? (jobs ?? []) : [])].filter((j) => order.has(j.slug)).sort((a, b) => order.get(a.slug)! - order.get(b.slug)!);

  if (list.length === 0) {
    return (
      <div className="mt-10 max-w-3xl">
        <div className="rounded-2xl border border-surface-border bg-surface p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold text-text">{t("emptyTitle")}</h2>
          <p className="mt-2 text-sm text-text-muted">{t("emptyBody")}</p>
          <Link href="/jobs" className="mt-5 inline-flex rounded-full bg-accent-button px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
            {t("browse")} →
          </Link>
        </div>
        <div className="mt-8">
          <AlertCapture context="jobs-list" variant="inline" source="saved" locale={locale} />
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((j) => (
        <div key={j.slug} className={j.open ? "" : "opacity-70"}>
          {!j.open && (
            <p className="mb-2 flex flex-wrap items-center gap-x-3 text-xs font-semibold text-text-muted">
              <span className="rounded-full border border-surface-border px-2.5 py-1">{t("closed")}</span>
              <Link href="/jobs" className="text-accent-strong hover:underline">
                {t("similar")} →
              </Link>
            </p>
          )}
          <JobCard job={{ ...j, verifiedAt: j.verifiedAt ? new Date(j.verifiedAt) : null }} />
        </div>
      ))}
    </div>

    <section className="mt-10 max-w-xl rounded-2xl border border-surface-border bg-surface p-6">
      <h2 className="font-display text-lg font-semibold text-text">{t("emailTitle")}</h2>
      <p className="mt-2 text-sm text-text-muted">{t("emailBody")}</p>
      {mail.status === "success" ? (
        <p className="mt-4 text-sm font-medium text-accent-strong">{t("emailSuccess")}</p>
      ) : (
        <form action={mailAction} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="context" value="saved" />
          <input type="hidden" name="slugs" value={slugKey} />
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
          <input type="email" name="email" required autoComplete="email" placeholder="you@example.com" className="w-full rounded-full border border-line bg-white/[0.03] px-5 py-3 text-sm text-text placeholder:text-text-muted focus:border-accent/60 focus:outline-none" />
          <button type="submit" disabled={mailPending} className="shrink-0 rounded-full bg-accent-button px-6 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
            {t("emailButton")}
          </button>
        </form>
      )}
    </section>
    </>
  );
}

