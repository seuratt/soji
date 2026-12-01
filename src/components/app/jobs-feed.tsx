"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, Bell, Check, ChevronRight, Quote, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Pill, EmptyState, type PillTone } from "./states";
import { TopBanner } from "./top-banner";
import { JobPanel } from "./job-panel";
import { pickForYou } from "@/lib/app/for-you-pick";
import { JOBPREP_COPY } from "@/lib/app/copy-jobprep";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { appLocale, appPath } from "@/lib/app/copy";
import { createApplication } from "@/app/actions/app-applications";
import { setAlertFrequency } from "@/app/actions/app-alerts";
import type { FeedJob, SojiJob } from "@/lib/app/jobs-feed";
import type { EligibilityReason, EligibilityStatus } from "@/lib/app/eligibility";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import { Briefcase } from "lucide-react";

type C = (typeof JOBS_COPY)["en"];
const TONE: Record<EligibilityStatus, PillTone> = { ok: "success", check: "warning", no: "danger" };
const ICON = { ok: Check, check: AlertTriangle, no: X };

/** Eligibility box (APP-080): result, reasons and the ad's own words. Reused by the weekly Market Match (APP-207). */
export function EligibilityBox({ elig, c, names, employer = false }: { elig: FeedJob["elig"]; c: C; names: { country: (code: string) => string; language: (code: string) => string }; employer?: boolean }) {
  const Icon = ICON[elig.status];
  const line = (r: EligibilityReason) => {
    switch (r.kind) {
      case "worldwide":
        return c.elig.worldwide;
      case "country_ok":
        return c.elig.countryOk.replace("{country}", names.country(r.country));
      case "country_no":
        return c.elig.countryNo.replace("{countries}", r.allowed.slice(0, 6).map(names.country).join(", "));
      case "country_unknown":
        return c.elig.countryUnknown;
      case "language_ok":
        return c.elig.languageOk.replace("{language}", names.language(r.language));
      case "language_missing":
        return c.elig.languageMissing.replace("{language}", names.language(r.language));
      case "rules_excluded":
        return c.elig.rulesExcluded.replace("{country}", names.country(r.country));
      case "signup_no":
        return c.elig.signupNo.replace("{countries}", r.allowed.slice(0, 6).map(names.country).join(", "));
      case "payout_no":
        return c.elig.payoutNo.replace("{countries}", r.allowed.slice(0, 6).map(names.country).join(", "));
    }
  };
  return (
    <div className="grid gap-2">
      <p className="flex flex-wrap items-center gap-1.5 font-semibold">
        <Icon className={cn("size-4", elig.status === "ok" ? "text-success" : elig.status === "check" ? "text-warning" : "text-destructive")} aria-hidden />
        {c.elig.title} <Pill tone={TONE[elig.status]}>{c.elig[elig.status]}</Pill>
      </p>
      <ul className="grid gap-1 text-sm text-muted-foreground">
        {elig.reasons.map((r, i) => (
          <li key={i}>{line(r)}</li>
        ))}
        {elig.status !== "no" && elig.notes.length > 0 && (
          <li>
            {c.elig.notes}: {elig.notes.map((n) => c.elig.note[n]).join(" · ")}
          </li>
        )}
      </ul>
      {elig.excerpt && (
        <blockquote className="flex gap-2 rounded-r-lg border-l-[3px] bg-muted px-3 py-2 text-sm text-muted-foreground italic">
          <Quote className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            <span className="not-italic font-medium">{c.elig.excerpt}:</span> “{elig.excerpt}”
          </span>
        </blockquote>
      )}
      <p className="text-xs text-muted-foreground">{employer ? c.elig.disclaimerEmployer : c.elig.disclaimer}</p>
    </div>
  );
}

const PAGE = 30;

/**
 * "SOJI jobs" (spec 2026-11-12 §4): every open SOJI job. Paid plans with a profile: fits first (score), then the other eligible
 * ones, then the ones the person cannot apply to, marked. Free: the full list without score or eligibility, and a note.
 */
export function JobsFeed({
  jobs,
  c,
  locale,
  alert,
  canEdit,
  scored,
  hasProfile,
  billingHref,
  profileHref,
  statusLabel,
  now,
  prepared = {},
  proMonthCents = null,
}: {
  jobs: SojiJob[];
  c: C;
  locale: string;
  alert: string;
  canEdit: boolean;
  /** Paid plan: score, eligibility, order by profile, alerts. */
  scored: boolean;
  hasProfile: boolean;
  billingHref: string;
  profileHref: string;
  statusLabel: Record<string, string>;
  now: string;
  /** Roles with an AI preparation (asked, running or ready), by row slug. */
  prepared?: Record<string, string>;
  /** Free accounts: the SOJI Pro price for the popup on "Open the listing" (null = paid, no popup). */
  proMonthCents?: number | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const pathname = usePathname();
  const params = useSearchParams();
  // "For you" (audit 2026-11-25 step 5): the 10 best fits of the week, the default view for paid plans with a profile.
  const forYouTop = new Set(pickForYou(jobs).map((j) => j.slug));
  // Audit 2026-11-25 C6: when the scores barely differ, a number does not help to choose; show a word instead.
  const scores = jobs.map((j) => j.score).filter((x): x is number => x !== null);
  const flat = scores.length > 1 && Math.max(...scores) - Math.min(...scores) < 8;
  const fitWord = (n: number) => (n >= 85 ? c.fitWord.high : n >= 70 ? c.fitWord.good : c.fitWord.fair);
  const [filter, setFilter] = useState<"all" | "match" | "ok" | "check" | "new" | "tech" | "prepared">(
    scored && hasProfile && forYouTop.size > 0 && params.get("view") !== "all" ? "match" : "all",
  );
  const [hideNo, setHideNo] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const open = params.get("job");
  const pushed = useRef(false);
  // ?job=<slug> opens the panel: links from emails and notifications land on the role, and "back" closes it.
  const setOpen = useCallback(
    (slug: string | null) => {
      const next = new URLSearchParams(params.toString());
      if (slug) next.set("job", slug);
      else next.delete("job");
      const url = next.size ? `${pathname}?${next}` : pathname;
      if (slug) {
        router.push(url, { scroll: false });
        pushed.current = true;
      } else if (pushed.current) {
        pushed.current = false;
        router.back();
      } else router.replace(url, { scroll: false });
    },
    [params, pathname, router],
  );
  useEffect(() => {
    if (!open) pushed.current = false;
  }, [open]);
  const [freq, setFreq] = useState(alert === "INSTANT" ? "DAILY" : alert);
  const intl = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en";
  const regions = new Intl.DisplayNames([intl], { type: "region" });
  const langs = new Intl.DisplayNames([intl], { type: "language" });
  const names = { country: (code: string) => regions.of(code) ?? code, language: (code: string) => langs.of(code) ?? code };
  const isNew = (iso: string) => new Date(now).getTime() - new Date(iso).getTime() <= 7 * 86_400_000;
  const hasTech = jobs.some((j) => j.source === "tech");
  const hasPrepared = Object.keys(prepared).length > 0;
  const tabs = (scored ? (["all", "match", "prepared", "new", "ok", "check", "tech"] as const) : (["all", "new", "tech"] as const)).filter(
    (f) => (f !== "match" || hasProfile) && (f !== "tech" || hasTech) && (f !== "prepared" || hasPrepared),
  );

  const shown = jobs.filter(
    (j) =>
      (filter === "all" || (filter === "new" ? isNew(j.createdAt) : filter === "match" ? forYouTop.has(j.slug) : filter === "tech" ? j.source === "tech" : filter === "prepared" ? !!prepared[j.slug] : j.elig?.status === filter)) &&
      (!hideNo || j.elig?.status !== "no") &&
      (!q || `${j.title} ${j.company}`.toLowerCase().includes(q.toLowerCase())),
  );
  const page = shown.slice(0, limit);

  const track = (slug: string, status: "SAVED" | "APPLIED") =>
    start(async () => {
      const r = await createApplication({ jobSlug: slug, status, source: "SITE" });
      if (r.ok) {
        toast.success(c.saved);
        router.refresh();
      } else toast.error(r.error === "free_limit" ? APPLICATIONS_COPY[appLocale(locale)].errors.free_limit : r.error);
    });

  return (
    <div className="flex flex-col gap-4">
      {!scored && (
        <TopBanner
          tone="info"
          action={
            <Button size="sm" variant="outline" asChild>
              <Link href={billingHref}>{c.freeCta}</Link>
            </Button>
          }
        >
          {c.freeNote}
        </TopBanner>
      )}
      {scored && !hasProfile && (
        <TopBanner
          tone="info"
          action={
            <Button size="sm" variant="outline" asChild>
              <Link href={profileHref}>{c.empty.cta}</Link>
            </Button>
          }
        >
          {c.noProfile}
        </TopBanner>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="hidden text-muted-foreground sm:block">{c.intro}</p>
        </div>
        {scored && (
          <label className="flex items-center gap-2 text-sm">
            <Bell className="size-4 text-muted-foreground" aria-hidden />
            <select
              aria-label={c.alerts.label}
              value={freq}
              disabled={!canEdit || pending}
              onChange={(e) => {
                const v = e.target.value;
                setFreq(v);
                start(async () => {
                  const r = await setAlertFrequency(v);
                  if (r.ok) toast.success(c.alerts.saved);
                  else toast.error(r.error ?? "error");
                });
              }}
              className="h-9 rounded-md border bg-card px-2"
            >
              {(["DAILY", "WEEKLY", "OFF"] as const).map((f) => (
                <option key={f} value={f}>
                  {c.alerts.label}: {c.alerts[f]}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 basis-full sm:max-w-xs sm:flex-1 sm:basis-auto">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(PAGE);
            }}
            placeholder={c.search}
            aria-label={c.search}
            className="h-10 bg-card pl-9"
          />
        </div>
        <div className="-mx-4 flex gap-0.5 overflow-x-auto px-4 max-lg:fade-x sm:mx-0 sm:rounded-lg sm:bg-muted sm:p-[3px]" role="tablist">
          {tabs.map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              onClick={() => {
                setFilter(f);
                setLimit(PAGE);
              }}
              className={cn("min-h-9 shrink-0 rounded-md px-2.5 text-xs whitespace-nowrap text-muted-foreground", filter === f && "bg-card text-foreground shadow-xs")}
            >
              {c.filter[f]}
            </button>
          ))}
        </div>
        {scored && hasProfile && (
          <label className="flex min-h-9 items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={hideNo} onChange={(e) => setHideNo(e.target.checked)} className="size-4 accent-[var(--color-brand)]" />
            {c.hideNo}
          </label>
        )}
        <span className="ml-auto text-xs text-muted-foreground tabular-nums">{c.count.replace("{n}", String(shown.length))}</span>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={<Briefcase />} title={c.none} />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {page.map((j) => {
            const Icon = j.elig ? ICON[j.elig.status] : null;
            return (
              <li key={j.slug} className={cn(j.elig?.status === "no" && "bg-muted/30")}>
                <button type="button" aria-haspopup="dialog" onClick={() => setOpen(j.slug)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 sm:px-5">
                  {scored && !flat && (
                    <span
                      className={cn("grid size-10 shrink-0 place-items-center rounded-[10px] font-semibold tabular-nums", j.score !== null && j.score >= 85 ? "bg-brand-soft text-brand" : "bg-muted text-muted-foreground")}
                      aria-label={j.score !== null ? `${j.score} ${c.fit}` : undefined}
                    >
                      {j.score ?? "–"}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className={cn("truncate font-medium", j.elig?.status === "no" && "text-muted-foreground")}>{j.title}</span>
                      {flat && j.score !== null && <Pill tone={j.score >= 85 ? "brand" : "neutral"}>{fitWord(j.score)}</Pill>}
                      {prepared[j.slug] && (
                        <Pill tone={prepared[j.slug]!.startsWith("READY") ? "success" : "brand"}>{prepared[j.slug] === "READY_MESSAGE" ? c.prep.readyMessage : prepared[j.slug] === "READY" ? c.prep.ready : c.prep.running}</Pill>
                      )}
                      {j.earlyUntil ? (
                        <Pill tone="brand">{c.early.replace("{date}", new Date(j.earlyUntil).toLocaleDateString(locale, { day: "numeric", month: "short" }))}</Pill>
                      ) : (
                        isNew(j.createdAt) && <Pill tone="brand">{c.isNew}</Pill>
                      )}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {j.source === "tech" && <span className="mr-1.5 rounded border px-1 py-px text-[11px] font-medium text-foreground/80">{c.source.tech}</span>}
                      {j.company}
                      {j.salaryText && ` · ${j.salaryText}`}
                      {j.salary.min != null && ` · ${c.pay.replace("{min}", String(j.salary.min)).replace("{max}", String(j.salary.max ?? j.salary.min)).replace("{cur}", j.salary.currency)}`}
                      {j.status && ` · ${c.onBoard.replace("{status}", statusLabel[j.status] ?? j.status)}`}
                    </span>
                  </span>
                  {j.elig && Icon && (
                    <Pill tone={TONE[j.elig.status]} icon={<Icon />} className={cn(j.elig.status === "no" ? "inline-flex" : "hidden sm:inline-flex")}>
                      {c.elig[j.elig.status]}
                    </Pill>
                  )}
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <JobPanel
        job={jobs.find((j) => j.slug === open) ?? null}
        locale={locale}
        c={c}
        names={names}
        canEdit={canEdit}
        pending={pending}
        onClose={() => setOpen(null)}
        onTrack={track}
        prepCopy={JOBPREP_COPY[appLocale(locale)]}
        billingHref={billingHref}
        cvBase={appPath(locale, "/cv")}
        proMonthCents={proMonthCents}
      />
      {shown.length > limit && (
        <Button variant="outline" className="self-center" onClick={() => setLimit(limit + PAGE)}>
          {c.more.replace("{n}", String(shown.length - limit))}
        </Button>
      )}
    </div>
  );
}
