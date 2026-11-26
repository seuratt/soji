"use client";

import { useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "./v2/ui/toast";
import { JobPanel } from "./job-panel";
import { JobsScreen } from "./v2/screens/jobs/jobs-screen";
import { useUrlLayer } from "./v2/hooks/use-url-layer";
import { JOBPREP_COPY } from "@/lib/app/copy-jobprep";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { appLocale, appPath } from "@/lib/app/copy";
import { createApplication } from "@/app/actions/app-applications";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { SojiJob } from "@/lib/app/jobs-feed";

type C = (typeof JOBS_COPY)["en"];

/**
 * Temporary bridge (APP-515 → removed by APP-517): the v2 Jobs screen with the v1 job panel, which still opens on
 * `?job=slug`. It lives outside `v2/` because the v2 screens may not import v1 components (library guard). APP-517
 * replaces the panel with the v2 Sheet and the page renders `JobsScreen` directly.
 */
export function JobsV2Bridge({
  jobs,
  c,
  locale,
  now,
  scored,
  hasProfile,
  canEdit,
  billingHref,
}: {
  jobs: SojiJob[];
  c: C;
  locale: string;
  now: string;
  scored: boolean;
  hasProfile: boolean;
  canEdit: boolean;
  billingHref: string;
}) {
  const router = useRouter();
  const panel = useUrlLayer("job");
  const [pending, start] = useTransition();
  // QA M6: one pair of formatters per locale, not two new ones on every render.
  const names = useMemo(() => {
    const intl = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en";
    const regions = new Intl.DisplayNames([intl], { type: "region" });
    const langs = new Intl.DisplayNames([intl], { type: "language" });
    return { country: (code: string) => regions.of(code) ?? code, language: (code: string) => langs.of(code) ?? code };
  }, [locale]);
  const track = (slug: string, status: "SAVED" | "APPLIED") =>
    start(async () => {
      const r = await createApplication({ jobSlug: slug, status, source: "SITE" });
      if (r.ok) {
        toast.success(c.saved);
        router.refresh();
      } else toast.error(r.error === "free_limit" ? APPLICATIONS_COPY[appLocale(locale)].errors.free_limit : r.error);
    });
  return (
    <>
      <JobsScreen jobs={jobs} c={c} locale={locale} now={now} scored={scored} hasProfile={hasProfile} onOpen={panel.open} />
      <JobPanel
        job={jobs.find((j) => j.slug === panel.value) ?? null}
        locale={locale}
        c={c}
        names={names}
        canEdit={canEdit}
        pending={pending}
        onClose={panel.close}
        onTrack={track}
        prepCopy={JOBPREP_COPY[appLocale(locale)]}
        billingHref={billingHref}
        cvBase={appPath(locale, "/cv")}
      />
    </>
  );
}
