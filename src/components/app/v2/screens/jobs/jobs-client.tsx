"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "@/components/app/v2/ui/toast";
import { useUrlLayer } from "@/components/app/v2/hooks/use-url-layer";
import { setAlertFrequency } from "@/app/actions/app-alerts";
import { jobPanelData, moreRemoteJobs, moreWorldFits, moreWorldJobs, remoteJobsTotal, worldFilterCounts, worldJobsByRefs, worldJobsCount } from "@/app/actions/app-jobs";
import type { WorldFitCursor } from "@/lib/app/jobs-feed";
import { unpackFacets, type FacetCounts } from "@/lib/app/job-filters";
import { forYouCandidates } from "@/lib/app/for-you-pick";
import { REMOTE_AUTO_PAGES, type RemoteChain } from "@/lib/app/jobs-query";
import { parseCompare, writeCompare } from "@/lib/app/jobs-compare";
import { parseJobRef } from "@/lib/app/job-ref";
import { JOBPREP_COPY } from "@/lib/app/copy-jobprep";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { appLocale } from "@/lib/app/copy";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { SojiJob } from "@/lib/app/jobs-feed";
import { JobsScreen } from "./jobs-screen";
import { JobPanel, type PanelOndaB } from "./job-panel";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";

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
  /** APP-549: open Worldwide roles this list can reach (the "Origem" menu count; 0 hides "Pelo mundo"). */
  worldTotal?: number;
  /** QA M5: free plan without a known country (the Worldwide roles come from several countries; the caption says so). */
  worldMixed?: boolean;
  /** QA M1: paid plan without the wizard's "Onde e como" answers: the panel links here instead of an eligibility verdict. */
  wizardHref?: string;
  /** APP-553: countries the person may work in without a visa (null: no nationality nor authorisation in the profile). */
  visaRights?: string[] | null;
  /** APP-553: where to add nationality and work authorisation (Perfil › O que procuras). */
  profileWhereHref?: string;
  /** Round 3: the person's country of residence (not a right to work by itself). */
  residence?: string | null;
  /** Round 3 N3-5: the server's Worldwide read was cut or queued out; the list says so and offers a retry. */
  worldBusy?: boolean;
  /** Funnel wave 0 (F1.1): the job the account signed up from while its profile is still empty (the panel for it asks 2 questions + the CV). */
  entrySlug?: string | null;
  /** Onda A (free plan, switch on): levels + "Para ti", the match offer after applying, the weekly alert offer. */
  onda?: { teaser: boolean; lockedStrong?: number; matchHref: string | null; alert: "WEEKLY" | "OFF" | null } | null;
  /** Onda B (free plan, switch on): the panel's free AI preparation, weekly limit and sale moments. */
  ondaB?: PanelOndaB | null;
  /** CV-first: jobs with the free message offered before the account (shown on any plan). */
  giftRefs?: string[];
  /** CV-first (Pedro 17/12): numbers for the plan comparison on a job whose offered message is ready. */
  giftNote?: { week: number | null; credits: number; pro: number } | null;
  /** 02/12: the scored Worldwide rows (fits first): how many there are, and where the next page starts (null = all sent). */
  worldScored?: { total: number; fits: number; next: WorldFitCursor | null };
};

/**
 * Vagas v2, client side (APP-517 replaces the APP-515 bridge): the screen (APP-515/516) and the v2 job panel.
 *
 * - The panel lives in the URL (`?job=slug`) with `useUrlLayer("job", { shallow: true })`: it opens at once with the
 *   row's data, with no server round trip, and the back button closes it.
 * - Statuses changed in the panel (save, undo, applied) override the list's until the next server render.
 * - Alertas: the same action as v1, optimistic; only the latest request may put the old value back (APP-516 QA M3).
 */
/** 02/12 · A row as the server sends it (defaults left out, job-list-texts.ts `lighten`) → the full row the screen reads. */
function unpackRow(j: SojiJob): SojiJob {
  return {
    ...j,
    salary: j.salary ?? { min: null, max: null, currency: "USD" },
    status: j.status ?? null,
    earlyUntil: j.earlyUntil ?? null,
    score: j.score ?? null,
    elig: j.elig ?? null,
    ...(j.where ? { where: { label: j.where.label, full: j.where.full ?? null } } : {}),
    ...(j.visa ? { visa: { ...j.visa, country: j.visa.country ?? null, sources: j.visa.sources ?? [] } } : {}),
    ...(j.facets ? { facets: unpackFacets(j.facets) } : {}),
  };
}

export function JobsClient({ jobs: packedJobs, c, locale, now, scored, hasProfile, canEdit, trialAvailable, trialErrors, billingHref, cvBase, appsHref, scamHref, prepared, alert, worldTotal = 0, worldMixed = false, wizardHref, visaRights = null, profileWhereHref = "", residence = null, worldBusy = false, worldScored, entrySlug = null, onda = null, ondaB = null, giftRefs = [], giftNote = null }: JobsClientProps) {
  // 02/12: facets come without their defaults; restored once here, so every filter reads full facets.
  const jobs = React.useMemo(() => packedJobs.map(unpackRow), [packedJobs]);
  const router = useRouter();
  const nav = useNavigate();
  const panel = useUrlLayer("job", { shallow: true });
  const l = appLocale(locale);

  // One pair of formatters per locale (APP-515 QA M6), pt-PT/es-ES like the rows.
  const names = React.useMemo(() => {
    const intl = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en";
    const regions = new Intl.DisplayNames([intl], { type: "region" });
    const langs = new Intl.DisplayNames([intl], { type: "language" });
    return { country: (code: string) => regions.of(code) ?? code, language: (code: string) => langs.of(code) ?? code };
  }, [locale]);

  // APP-549 · "Ver mais vagas pelo mundo": pages of Worldwide roles read from the database, appended to the list so the
  // panel, compare and save work on them like on any row. QA I1: the pages skip the roles the list already shows (the
  // initial best fits and newest, by world id), so the first click always adds new roles. A new search or "Novas" filter
  // starts the pages again.
  const shownWorld = React.useMemo(() => jobs.filter((j) => j.source === "world" && j.worldId).map((j) => j.worldId!), [jobs]);
  type WorldPages = { key: string; rows: SojiJob[]; next: string | null; done: boolean; busy: boolean; slow?: boolean };
  const [world, setWorld] = React.useState<WorldPages>({ key: "", rows: [], next: null, done: false, busy: false });
  // APP-553: the App filters (as the URL writes them) are part of the key: new filters start the pages again.
  const loadMoreWorld = React.useCallback(
    async (q: string, fresh: boolean, filters = "", origin: "world" | null = null) => {
      // 04/12: the origin is part of the key ("Pelo mundo" pages skip the Tech mirrors on the server).
      const key = `${q}|${fresh}|${filters}|${origin ?? ""}`;
      const restart = world.key !== key;
      const after = restart ? null : world.next;
      setWorld((w) => ({ ...(restart ? { key, rows: [], next: null, done: false } : w), busy: true }));
      // A failed call is "slow" (try again), never the end of the list (QA I3).
      const res: { rows: SojiJob[]; next: string | null; slow?: boolean } = await moreWorldJobs(locale, after, q, { fresh, exclude: shownWorld, filters, origin }).catch(() => ({ rows: [] as SojiJob[], next: after, slow: true }));
      setWorld((w) => {
        // A newer key started while this page was on its way: drop it.
        if (w.key !== key) return w;
        const base = restart ? [] : w.rows;
        const have = new Set([...jobs.map((j) => j.slug), ...base.map((j) => j.slug)]);
        return { key, rows: [...base, ...res.rows.filter((r) => !have.has(r.slug))], next: res.next, done: res.next === null && !res.slow, busy: false, slow: !!res.slow };
      });
    },
    [world.key, world.next, locale, jobs, shownWorld],
  );

  // 04/12 · Vagas › Remotas: "Ver mais vagas remotas" pages the world store's remote roles (Tech & Startups mirrors come
  // back as their Tech rows). Same pattern as the Worldwide pages: a key per search, "Novas" and filters (a new key starts
  // again), a cursor from the server, rows already in the list skipped by slug, a failed call = slow (try again).
  // `chain`: the click the pages belong to (rows shown when it started, automatic pages left; "Só as que posso" loads up
  // to REMOTE_AUTO_PAGES more by itself while few rows show, `remoteChainStep`). `auto` = one of those automatic pages.
  type RemotePages = { key: string; rows: SojiJob[]; next: string | null; done: boolean; busy: boolean; slow?: boolean; chain: RemoteChain | null };
  const [remote, setRemote] = React.useState<RemotePages>({ key: "", rows: [], next: null, done: false, busy: false, chain: null });
  const loadMoreRemote = React.useCallback(
    async (q: string, fresh: boolean, filters = "", how: { base?: number; auto?: boolean } = {}) => {
      const key = `${q}|${fresh}|${filters}`;
      const restart = remote.key !== key;
      const after = restart ? null : remote.next;
      setRemote((r) => {
        const chain: RemoteChain | null = how.auto ? (r.chain && r.chain.key === key ? { ...r.chain, left: r.chain.left - 1 } : null) : { key, base: how.base ?? 0, left: REMOTE_AUTO_PAGES };
        return { ...(restart ? { key, rows: [], next: null, done: false } : r), busy: true, chain };
      });
      const res: { rows: SojiJob[]; next: string | null; slow?: boolean } = await moreRemoteJobs(locale, after, q, { fresh, filters }).catch(() => ({ rows: [] as SojiJob[], next: after, slow: true }));
      setRemote((r) => {
        if (r.key !== key) return r;
        const base = restart ? [] : r.rows;
        const have = new Set([...jobs.map((j) => j.slug), ...base.map((j) => j.slug)]);
        return { key, rows: [...base, ...res.rows.filter((x) => !have.has(x.slug))], next: res.next, done: res.next === null && !res.slow, busy: false, slow: !!res.slow, chain: r.chain };
      });
    },
    [remote.key, remote.next, locale, jobs],
  );
  // The caption's total (facets snapshot on the server), asked once when Remotas first shows.
  const [remoteTotal, setRemoteTotal] = React.useState<number | null>(null);
  const askedRemoteTotal = React.useRef(false);
  const requestRemoteTotal = React.useCallback(() => {
    if (askedRemoteTotal.current) return;
    askedRemoteTotal.current = true;
    void remoteJobsTotal()
      .then(setRemoteTotal)
      .catch(() => (askedRemoteTotal.current = false));
  }, []);

  // APP-553 · Worldwide counts for the filters (snapshot cube on the server), per "filters|q|fresh".
  const [facets, setFacets] = React.useState<Record<string, { counts: FacetCounts | null; cities: { city: string; n: number }[] }>>({});
  const askedFacets = React.useRef(new Set<string>());
  const requestFacets = React.useCallback((filters: string, q: string, fresh: boolean) => {
    const key = `${filters}|${q}|${fresh}`;
    if (askedFacets.current.has(key)) return;
    askedFacets.current.add(key);
    void worldFilterCounts(filters, q, fresh)
      .then((v) => setFacets((m) => ({ ...m, [key]: v })))
      .catch(() => askedFacets.current.delete(key));
  }, []);

  // QA B1/M2: a compare link (`?cmp=`) to Worldwide roles that came with "Ver mais" survives a reload: they are fetched by
  // reference once; the ones that closed leave the URL.
  // Read from the request's search params (the same on the server and in the browser, so the first render matches).
  const params = useSearchParams();
  const [pendingRefs, setPendingRefs] = React.useState<ReadonlySet<string>>(() => {
    if (!scored) return new Set();
    const known = new Set(jobs.map((j) => j.slug));
    return new Set(parseCompare(params).filter((r) => parseJobRef(r)?.source === "world" && !known.has(r)));
  });
  const [restored, setRestored] = React.useState<SojiJob[]>([]);
  const askedRefs = React.useRef(false);
  React.useEffect(() => {
    if (askedRefs.current || pendingRefs.size === 0) return;
    askedRefs.current = true;
    const refs = [...pendingRefs];
    worldJobsByRefs(locale, refs)
      .catch(() => [] as SojiJob[])
      .then((found) => {
        setRestored(found);
        setPendingRefs(new Set());
        const ok = new Set(found.map((j) => j.slug));
        const lost = refs.filter((r) => !ok.has(r));
        if (lost.length) {
          const p = new URLSearchParams(window.location.search);
          const keep = parseCompare(p).filter((r) => !lost.includes(r));
          const search = writeCompare(p, keep);
          window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}`);
        }
      });
  }, [pendingRefs, locale]);

  // QA I3: the "Origem" count of Worldwide roles follows the search and "Novas" (database count, cached on the server).
  const [worldCounts, setWorldCounts] = React.useState<Record<string, { n: number; atLeast: boolean }>>({ "|false": { n: worldTotal, atLeast: false } });
  const askedCounts = React.useRef(new Set<string>(["|false"]));
  const requestWorldCount = React.useCallback((q: string, fresh: boolean) => {
    const key = `${q}|${fresh}`;
    if (askedCounts.current.has(key)) return;
    askedCounts.current.add(key);
    void worldJobsCount(q, fresh)
      .then((v) => setWorldCounts((m) => ({ ...m, [key]: v })))
      .catch(() => askedCounts.current.delete(key));
  }, []);

  // 02/12 · "Ver mais vagas pelo mundo para o teu perfil": the next pages of scored Worldwide rows, from the server's
  // 5-minute set, appended to the list. No duplicates: the server pages after a cursor, and rows already in the list are
  // skipped here too.
  // A new server list (another first page) starts the pages again: reset while rendering (React's "derived state" pattern).
  const fitKey = `${worldScored?.total ?? 0}|${worldScored?.next?.slug ?? ""}`;
  const [fitPages, setFitPages] = React.useState<{ key: string; rows: SojiJob[]; next: WorldFitCursor | null; busy: boolean; failed: boolean }>({ key: fitKey, rows: [], next: worldScored?.next ?? null, busy: false, failed: false });
  if (fitPages.key !== fitKey) setFitPages({ key: fitKey, rows: [], next: worldScored?.next ?? null, busy: false, failed: false });
  const loadMoreFits = React.useCallback(async () => {
    if (!fitPages.next || fitPages.busy) return;
    const cursor = fitPages.next;
    setFitPages((f) => ({ ...f, busy: true, failed: false }));
    const res = await moreWorldFits(locale, cursor).catch(() => null);
    const rows = res ? res.rows.map(unpackRow) : [];
    setFitPages((f) => (res ? { ...f, rows: [...f.rows, ...rows], next: res.next, busy: false, failed: false } : { ...f, busy: false, failed: true }));
    // Focus the first new row once it has rendered (keyboard and screen-reader users land on what was added).
    if (rows[0]) {
      const slug = rows[0].slug;
      let tries = 0;
      const tick = () => {
        const el = document.querySelector<HTMLElement>(`[data-job="${CSS.escape(slug)}"] .v2-row-hit`);
        if (el) el.focus();
        else if (++tries < 20) setTimeout(tick, 50);
      };
      setTimeout(tick, 50);
    }
  }, [fitPages.next, fitPages.busy, locale]);

  // 04/12 (product owner): remote roles are part of every role, so rows Remotas brought also show in Todas (by slug, once).
  const merged = React.useMemo(() => {
    if (!world.rows.length && !restored.length && !fitPages.rows.length && !remote.rows.length) return jobs;
    const have = new Set(jobs.map((j) => j.slug));
    const fits = fitPages.rows.filter((j) => !have.has(j.slug) && (have.add(j.slug), true));
    const extra = [...world.rows, ...restored].filter((j) => !have.has(j.slug) && (have.add(j.slug), true));
    const remoteExtra = remote.rows.filter((j) => !have.has(j.slug) && (have.add(j.slug), true));
    // Appended where the person is (after the rows already shown), in the server's order; focus moves to the first new one.
    return [...jobs, ...fits, ...extra, ...remoteExtra];
  }, [jobs, world.rows, restored, fitPages.rows, remote.rows]);
  const [overrides, setOverrides] = React.useState<Record<string, string | null>>({});
  const list = React.useMemo(() => (Object.keys(overrides).length ? merged.map((j) => (j.slug in overrides ? { ...j, status: overrides[j.slug] } : j)) : merged), [merged, overrides]);
  const onStatus = React.useCallback(
    (slug: string, status: string | null) => {
      setOverrides((o) => ({ ...o, [slug]: status }));
      router.refresh();
    },
    [router],
  );

  // QA M7: "Abrir" in the compare dialog pushes a new entry with the panel instead of the dialog, so back from the panel
  // reopens the dialog. Closing the panel with Esc/×/scrim only closes it, and focus goes to "Comparar" (the dialog's
  // trigger) instead of the row; after back, the reopened dialog takes focus itself.
  const fromCompare = React.useRef<string | null>(null);
  const openFromCompare = React.useCallback((slug: string) => {
    const p = new URLSearchParams(window.location.search);
    p.delete("compare");
    p.set("job", slug);
    fromCompare.current = slug;
    window.history.pushState(null, "", `${window.location.pathname}?${p.toString().replace(/%2C/gi, ",").replace(/%3A/gi, ":")}`);
  }, []);
  const panelReturnFocus = React.useCallback((): boolean => {
    if (!fromCompare.current) return false;
    fromCompare.current = null;
    // Back: the dialog reopens in the same render as the panel closes, so move focus to its title once the panel's focus
    // scope has let go. Esc/×/scrim: the bar is inert until the panel has gone; focus Comparar once it is usable again.
    const target = new URLSearchParams(window.location.search).has("compare") ? '.v2-dialog[data-state="open"] .v2-layer-title' : "[data-compare-open]";
    // Layers animate out (and the bar stays inert while one is open), so retry until focus sticks (max ~1 s).
    let tries = 0;
    const tick = () => {
      const el = document.querySelector<HTMLElement>(target);
      if (el && !el.closest("[inert]")) el.focus({ preventScroll: true });
      if ((!el || document.activeElement !== el) && ++tries < 20) setTimeout(tick, 50);
    };
    setTimeout(tick, 50);
    return true;
  }, []);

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

  // QA I5: a link (bell, e-mail, "Copiar ligação") to a role that is not in the list. Ask the server once: open role →
  // a row built from its detail; closed → the panel's closed view; unknown → a toast and the parameter is removed.
  const inList = panel.value ? list.find((j) => j.slug === panel.value) ?? null : null;
  const [outside, setOutside] = React.useState<{ slug: string; job: SojiJob } | null>(null);
  const lookingUp = panel.value && !inList ? panel.value : null;
  const removeParam = panel.remove;
  React.useEffect(() => {
    if (!lookingUp || outside?.slug === lookingUp) return;
    let alive = true;
    jobPanelData(locale, lookingUp, { prep: false })
      .then((d) => {
        if (!alive) return;
        const base = d.detail ?? d.closed;
        if (!base) {
          toast(c.v2.panel.missing);
          removeParam();
          return;
        }
        setOutside({
          slug: lookingUp,
          job: {
            slug: lookingUp,
            title: base.title,
            company: base.company,
            createdAt: d.detail?.createdAt ?? now,
            salary: d.detail?.salary ?? { min: null, max: null, currency: "USD" },
            salaryText: d.detail?.salaryText ?? null,
            status: null,
            earlyUntil: null,
            source: parseJobRef(lookingUp)?.source ?? "soji",
            workMode: d.detail?.workMode,
            location: d.detail?.location,
            remote: d.detail?.remote,
            score: null,
            elig: null,
            matched: false,
            visa: d.visa ?? null,
          },
        });
      })
      .catch(() => {
        if (!alive) return;
        toast.error(c.v2.panel.loadError);
        removeParam();
      });
    return () => {
      alive = false;
    };
  }, [lookingUp, outside, locale, now, c, removeParam]);
  const panelJob = inList ?? (outside && outside.slug === panel.value ? outside.job : null);

  return (
    <>
      <JobsScreen
        jobs={list}
        c={c}
        locale={locale}
        now={now}
        scored={scored}
        teaser={!!onda?.teaser}
        lockedStrong={onda?.lockedStrong ?? 0}
        billingHref={billingHref}
        hasProfile={hasProfile}
        prepared={prepared}
        alerts={freq ? { value: freq, onChange: changeAlert } : undefined}
        onLocked={() => nav.push(billingHref)}
        onOpen={panel.open}
        onOpenFromCompare={openFromCompare}
        whereUnknown={!!wizardHref}
        remote={{ total: remoteTotal, requestTotal: requestRemoteTotal, more: loadMoreRemote, busy: remote.busy, done: remote.done, slow: !!remote.slow, key: remote.key, chain: remote.chain }}
        world={{ total: worldTotal, counts: worldCounts, requestCount: requestWorldCount, more: loadMoreWorld, busy: world.busy, done: world.done, slow: !!world.slow, key: world.key, mixed: worldMixed, pending: pendingRefs, facets, requestFacets }}
        visaRights={visaRights}
        profileWhereHref={profileWhereHref}
        worldBusy={worldBusy}
        // "por ver" = the real fits not loaded yet (level, language and eligibility passed): the wizard's set minus what the list has.
        fitMore={worldScored && (fitPages.next || fitPages.rows.length) ? { left: Math.max(0, worldScored.fits - forYouCandidates([...jobs, ...fitPages.rows].filter((j) => j.source === "world")).length), busy: fitPages.busy, failed: fitPages.failed, done: !fitPages.next, more: loadMoreFits } : undefined}
        onRetryWorld={() => router.refresh()}
      />
      <JobPanel
        job={panelJob}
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
        onReturnFocus={panelReturnFocus}
        onStatus={onStatus}
        wizardHref={wizardHref}
        entrySlug={entrySlug}
        onda={onda ? { matchHref: onda.matchHref, alert: onda.alert } : null}
        ondaB={ondaB}
        gift={!!panelJob && giftRefs.includes(panelJob.slug)}
        giftNote={giftNote}
        autoApply={params.get("apply") === "1"}
        residenceHint={residence && !(visaRights ?? []).includes(residence) ? { country: residence, href: profileWhereHref } : undefined}
      />
    </>
  );
}
