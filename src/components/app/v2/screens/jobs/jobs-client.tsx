"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/app/v2/ui/toast";
import { useUrlLayer } from "@/components/app/v2/hooks/use-url-layer";
import { setAlertFrequency } from "@/app/actions/app-alerts";
import { JOBPREP_COPY } from "@/lib/app/copy-jobprep";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { appLocale } from "@/lib/app/copy";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { SojiJob } from "@/lib/app/jobs-feed";
import { JobsScreen } from "./jobs-screen";
import { JobPanel } from "./job-panel";

type C = (typeof JOBS_COPY)["en"];
type AlertFreq = "DAILY" | "WEEKLY" | "OFF";

export type JobsClientProps = {
  jobs: SojiJob[];
  c: C;
  locale: string;
  now: string;
  scored: boolean;
  hasProfile: boolean;
  canEdit: boolean;
  /** Free plan: the 7 free days were never used. */
  trialAvailable: boolean;
  trialErrors: Record<string, string>;
  billingHref: string;
  cvBase: string;
  appsHref: string;
  scamHref: string;
  prepared: Record<string, string>;
  /** Current job alert frequency when the plan can edit alerts (APP-516); null hides Alertas. */
  alert: AlertFreq | null;
};

/**
 * Vagas v2, client side (APP-517 replaces the APP-515 bridge): the screen (APP-515/516) and the v2 job panel.
 *
 * - The panel lives in the URL (`?job=slug`) with `useUrlLayer("job", { shallow: true })`: it opens at once with the
 *   row's data, with no server round trip, and the back button closes it.
 * - Statuses changed in the panel (save, undo, applied) override the list's until the next server render.
 * - Alertas: the same action as v1, optimistic; only the latest request may put the old value back (APP-516 QA M3).
 */
export function JobsClient({ jobs, c, locale, now, scored, hasProfile, canEdit, trialAvailable, trialErrors, billingHref, cvBase, appsHref, scamHref, prepared, alert }: JobsClientProps) {
  const router = useRouter();
  const panel = useUrlLayer("job", { shallow: true });
  const l = appLocale(locale);

  // One pair of formatters per locale (APP-515 QA M6), pt-PT/es-ES like the rows.
  const names = React.useMemo(() => {
    const intl = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en";
    const regions = new Intl.DisplayNames([intl], { type: "region" });
    const langs = new Intl.DisplayNames([intl], { type: "language" });
    return { country: (code: string) => regions.of(code) ?? code, language: (code: string) => langs.of(code) ?? code };
  }, [locale]);

  const [overrides, setOverrides] = React.useState<Record<string, string | null>>({});
  const list = React.useMemo(() => (Object.keys(overrides).length ? jobs.map((j) => (j.slug in overrides ? { ...j, status: overrides[j.slug] } : j)) : jobs), [jobs, overrides]);
  const onStatus = React.useCallback(
    (slug: string, status: string | null) => {
      setOverrides((o) => ({ ...o, [slug]: status }));
      router.refresh();
    },
    [router],
  );

  const [freq, setFreq] = React.useState(alert);
  const seq = React.useRef(0);
  const confirmed = React.useRef(alert);
  const alertError = (code?: string) => {
    const e = c.v2.bar.alertErrors;
    return code === "signed_out" ? e.signed_out : code === "forbidden" ? e.forbidden : e.default;
  };
  const changeAlert = (v: AlertFreq) => {
    if (v === freq) return;
    const id = ++seq.current;
    setFreq(v);
    const fail = (code?: string) => {
      if (id !== seq.current) return; // a newer choice is on its way; it decides
      setFreq(confirmed.current);
      toast.error(alertError(code));
    };
    void setAlertFrequency(v).then(
      (r) => {
        if (!r.ok) return fail(r.error);
        confirmed.current = v;
        if (id === seq.current) toast.success(c.alerts.saved);
      },
      () => fail(),
    );
  };

  return (
    <>
      <JobsScreen
        jobs={list}
        c={c}
        locale={locale}
        now={now}
        scored={scored}
        hasProfile={hasProfile}
        prepared={prepared}
        alerts={freq ? { value: freq, onChange: changeAlert } : undefined}
        onLocked={() => router.push(billingHref)}
        onOpen={panel.open}
      />
      <JobPanel
        job={list.find((j) => j.slug === panel.value) ?? null}
        c={c}
        prepCopy={JOBPREP_COPY[l]}
        appsCopy={APPLICATIONS_COPY[l]}
        locale={locale}
        now={now}
        names={names}
        paid={scored}
        canEdit={canEdit}
        trialAvailable={trialAvailable}
        trialErrors={trialErrors}
        billingHref={billingHref}
        cvBase={cvBase}
        appsHref={appsHref}
        scamHref={scamHref}
        onClose={panel.close}
        onStatus={onStatus}
      />
    </>
  );
}
