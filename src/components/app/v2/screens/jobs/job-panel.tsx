"use client";

import { ProViewBeacon } from "@/components/app/v2/screens/billing/pro-view-beacon";
import { MatchRingEmpty, MatchRingLocked } from "@/components/app/v2/ui/match-ring";
import * as React from "react";
import { useSkeletonSwap } from "@/components/app/v2/hooks/use-skeleton-swap";
import { SHARED_TITLE_CLASS } from "@/components/app/v2/ui/shared-title";
import Link from "next/link";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Banknote, BookmarkCheck, Bookmark, CircleCheck, CircleDashed, Clock, Copy, Ellipsis, ExternalLink, Link2, Quote, ShieldCheck, Sparkles, TriangleAlert } from "lucide-react";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/app/v2/ui/sheet";
import { Button } from "@/components/app/v2/ui/button";
import { Chip } from "@/components/app/v2/ui/chip";
import { EligibilityIcon, type EligibilityStatus } from "@/components/app/v2/ui/eligibility-icon";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/app/v2/ui/menu";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { Skeleton, LoadingStatus } from "@/components/app/v2/ui/skeleton";
import { toast } from "@/components/app/v2/ui/toast";
import { useUndoable } from "@/components/app/v2/hooks/use-undoable";
import { useDelayedFlag } from "@/components/app/v2/hooks/use-delayed-flag";
import { restoreFocusSoon } from "@/components/app/v2/hooks/focus-return";
import { jobPanelData } from "@/app/actions/app-jobs";
import { createApplication, deleteApplication } from "@/app/actions/app-applications";
import { fmtDate, fmtRelative } from "@/lib/app/format";
import { formatPay } from "@/lib/app/format-pay";
import { jobWhere } from "@/lib/app/job-row";
import { FitScore } from "@/components/app/v2/ui/fit-score";
import { fitPercent } from "@/lib/app/fit-band";
import { eligLines, hoursLabel, WHY_MAX, type Names } from "@/lib/app/job-panel";
import type { ClosedJob, JobDetail } from "@/lib/app/job-detail";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import { jobPrepCopyFor, type JOBPREP_COPY } from "@/lib/app/copy-jobprep";
import type { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import type { SojiJob } from "@/lib/app/jobs-feed";
import { useJobPrep, type JobPrepState } from "./use-job-prep";
import { useUpgrade } from "@/components/app/v2/trial/trial-dialog";
import { ApplyDialog, type ApplyStep, type OpenedApp } from "./apply-dialog";
import { createReturnWatch } from "./return-watch";
import { EntrySetup } from "./entry-setup";
import { needsEntrySetup } from "@/lib/app/entry-setup";
import { applyProfileDraft } from "@/app/actions/app-profile";
import type { ProfileDraft } from "@/lib/app/profile";
import { useRouter } from "next/navigation";
import { startApply } from "@/app/actions/app-apply";
import { aiOption, applyStage, shouldAskApplied, type ApplyStage } from "@/lib/app/apply-flow";
import type { ApplyData } from "@/lib/app/apply-data";
import { applyCopyFor, type APPLY_V2_COPY } from "@/lib/app/copy-apply-v2";
import { CV_V2_COPY } from "@/lib/app/copy-cv-v2";
import { ONDA_A_COPY } from "@/lib/app/copy-onda-a";
import { ApplyDoneDialog } from "./apply-done";
import { PRO_CARD_COPY, PRO_CARD_PLAIN } from "@/lib/app/copy-apply-done";
import { PREP_LETTERS_COPY } from "@/lib/app/copy-prep-letters";
import { CV_FIRST_APP_COPY, fillCfa } from "@/lib/app/copy-cv-first-app";
import { PLAN_CREDITS, PRO_CREDITS } from "@/lib/app/ai/credits";
import type { ChecklistItem } from "@/lib/app/job-cv-checklist";
import { intlLocale } from "@/lib/app/money";
import { Panel } from "@/components/app/v2/ui/panel";
import { COUNTER_WARN_LEFT } from "@/lib/pro/onda-b";
import { setAlertFrequency } from "@/app/actions/app-alerts";
import { appLocale, appPath, type AppLocale } from "@/lib/app/copy";
import { answerApplied, undoApplyAnswer } from "@/app/actions/app-apply";
import { celebrate } from "@/components/app/v2/celebrate/celebrations";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";
import { VisaTag } from "@/components/app/v2/ui/visa-tag";
import { JOB_FILTERS_COPY } from "@/lib/app/copy-job-filters";
import { countryList, countryPhrase } from "@/lib/app/country-grammar";
import { useDockSpace, useDockedPanels, useSelectedRow, useV3 } from "@/components/app/v2/hooks/use-v3";

type C = (typeof JOBS_COPY)["en"];
type PrepC = (typeof JOBPREP_COPY)["en"];

/** Onda B: fills {left} / {used} / {limit}. */
const fillN = (s: string, v: Record<string, number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

const ELIG: Record<"ok" | "check" | "no", EligibilityStatus> = { ok: "ok", check: "warn", no: "no" };
/** Description shown before "Ler tudo": 12 lines of 22 px (ticket §4). */
const DESC_LINES = 12;
const DESC_LINE_PX = 22;

export type JobPanelProps = {
  /** The row that was opened (from the list); null closes the panel. */
  job: SojiJob | null;
  /** On close: return true when the caller moved (or will move) focus itself (opened from compare, APP-518 QA M7). */
  onReturnFocus?: () => boolean;
  c: C;
  prepCopy: PrepC;
  appsCopy: (typeof APPLICATIONS_COPY)["en"];
  locale: string;
  /** Request time (ISO), same as the list, for "há 2 dias". */
  now: string;
  names: Names;
  /** Pro or trial: eligibility, "Porque te serve", AI preparation. */
  paid: boolean;
  /** Can save to Applications (every plan, free has a limit). */
  canEdit: boolean;
  /** Free plan: the 7 free days were never used (the primary opens the trial dialog). */
  trialAvailable: boolean;
  billingHref: string;
  /** Plan page messages for `startTrial` errors (BILLING_COPY.errors). */
  trialErrors: Record<string, string>;
  cvBase: string;
  appsHref: string;
  scamHref: string;
  onClose: () => void;
  /** The role's status on the board changed here (save, undo, applied), so the list follows without a reload. */
  onStatus: (slug: string, status: string | null) => void;
  /** APP-549 QA M1: paid plan without the wizard's "Onde e como" answers: where to answer them. */
  wizardHref?: string;
  /** Round 3: residence without a work authorisation there — a one-line question on roles in that country. */
  residenceHint?: { country: string; href: string };
  /** Funnel wave 0 (F1.1): the job the account signed up from while its profile is empty; its panel shows `EntrySetup`. */
  entrySlug?: string | null;
  /**
   * Onda A (free plan, switch on): `matchHref` = the 3-step wizard, offered once the role is applied to while there is no
   * usable profile; `alert` = the stored alert frequency (WEEKLY / OFF / null), the weekly alert offered when not on.
   */
  onda?: { matchHref: string | null; alert: "WEEKLY" | "OFF" | null } | null;
  /** Onda B (free plan, switch on): the free AI preparation, the weekly job limit and the sale moments (texts with prices). */
  ondaB?: PanelOndaB | null;
  /** Onda C: opened from "Prepare this one now" (?apply=1): the apply dialog opens by itself once the panel has loaded. */
  autoApply?: boolean;
  /** CV-first (2026-12-16): this job holds the free message offered before the account; it shows on any plan. */
  gift?: boolean;
  /** CV-first (Pedro 17/12): numbers for the plan comparison that replaces the Pro card once the gift message is ready. */
  giftNote?: { week: number | null; credits: number; pro: number } | null;
};

/** Onda B texts for the panel, prices already filled on the server ({left} / {used} / {limit} are filled here). */
export type PanelOndaB = {
  moments: string[];
  pct: { title: string; body: string };
  prep: { title: string; body: string };
  counter: string;
  limit: { title: string; body: string };
  applyOut: string;
  cta: string;
};

/** The last non-null value, so the panel keeps its content during the exit animation. */
function useLast<T>(value: T | null): T | null {
  const [last, setLast] = React.useState(value);
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}

/**
 * Job panel v2 (APP-517): the moment of decision. In 5 seconds: can I apply, how much it pays, what to do.
 *
 * - Opens at once with the row's data (title, company, pay, region, eligibility, score); the description, hours and the
 *   preparation state load in the panel, with a skeleton only after 300 ms.
 * - Header: title (initial focus), company · region · age, chips pay / hours / Tech & Startups. No frame inside the body.
 * - Body: preparation (when there is one), eligibility in line, "Porque te serve · 94/100" (paid), the description cut at
 *   12 lines with "Ler tudo".
 * - Footer: one primary (`primaryState`) with its caption, then Guardar · Anúncio · ⋯.
 * - Closing (Esc, scrim, ×, back) returns focus to the row's title.
 */
export function JobPanel(props: JobPanelProps) {
  const { job: current, onClose, onStatus } = props;
  const job = useLast(current);
  const open = current !== null;
  const slug = job?.slug ?? null;
  // App v3 (2026-12-13): beside the list on wide screens, not over it.
  const docked = useDockedPanels();
  useDockSpace(docked && open);
  useSelectedRow(docked && open && slug ? `[data-job="${CSS.escape(slug)}"]` : null);

  const { onReturnFocus } = props;
  const onCloseAutoFocus = React.useCallback(
    (e: Event) => {
      // Opened from the compare dialog (APP-518 QA M7): the client decides (Comparar, or the reopened dialog).
      if (onReturnFocus?.()) {
        e.preventDefault();
        return;
      }
      // Back to the row that opened it (also after the back button or a direct link). Only if it is in the list.
      const row = slug ? document.querySelector<HTMLElement>(`[data-job="${CSS.escape(slug)}"] .v2-row-hit`) : null;
      if (row) {
        e.preventDefault();
        row.focus({ preventScroll: false });
      }
    },
    [slug, onReturnFocus],
  );

  return (
    <Sheet open={open} modal={!docked} onOpenChange={(o) => !o && onClose()}>
      <SheetContent dock={docked} aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus}>
        {job && <PanelBody key={job.slug} {...props} job={job} onStatus={onStatus} />}
      </SheetContent>
    </Sheet>
  );
}

function PanelBody({ job, c, prepCopy: prepCopyBase, appsCopy, locale, now, names, paid, canEdit, trialAvailable, billingHref, cvBase, appsHref, scamHref, onClose, onStatus, wizardHref, residenceHint, entrySlug = null, onda = null, ondaB = null, autoApply = false, gift = false, giftNote = null }: JobPanelProps & { job: SojiJob }) {
  // Onda B: the free plan has 1 AI preparation, so the preparation state is read like on a paid plan.
  // CV-first: the message offered before the account shows on the free plan too.
  const prepOn = paid || !!ondaB || gift;
  const moment = (k: string) => !!ondaB && ondaB.moments.includes(k);
  const nav = useNavigate();
  const t = c.v2.panel;
  const run = useUndoable();

  // One server call on open (APP-517 Lead review): detail (description, hours, listing) + preparation state (paid).
  // QA I1: a failed call is its own state ("error", with "Tentar outra vez"), never "closed"; QA I5: closed roles too.
  type Data = { state: "loading" } | { state: "ok"; detail: JobDetail } | { state: "error" } | { state: "closed"; closed: ClosedJob | null } | { state: "limited"; limited: { applyHref: string | null; used: number; limit: number } };
  // Onda B: jobs opened this week on the free plan (null on paid plans or with the switch off).
  const [week, setWeek] = React.useState<{ used: number; limit: number; left: number } | null>(null);
  // Free plan: applications marked this week (10 a week); null on Pro.
  const [appliedWk, setAppliedWk] = React.useState<{ used: number; limit: number; left: number } | null>(null);
  const [data, setData] = React.useState<Data>({ state: "loading" });
  const [seed, setSeed] = React.useState<JobPrepState | null | undefined>(undefined);
  // APP-544: what this posting asks that the person said (wizard) they don't have.
  const [hints, setHints] = React.useState<string[]>([]);
  // Part 2 (prep_letters): the Pro card offers the letter and message; the rules checklist shows what the CV does not.
  const [letters, setLetters] = React.useState(false);
  const [checklist, setChecklist] = React.useState<{ items: ChecklistItem[]; versionId: string | null } | null>(null);
  const [levelHint, setLevelHint] = React.useState<string | undefined>(undefined);
  // APP-552: the person's CVs and the role's application (for "Candidatar" and "Já te candidataste?").
  const [applyData, setApplyData] = React.useState<ApplyData | null>(null);
  // The role's application as the flow knows it (server row, then local changes), and whether "Já te candidataste?" shows.
  const [app, setApp] = React.useState<ApplyData["app"]>(null);
  const [asking, setAsking] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);
  const refocusTitle = React.useRef(false);
  React.useEffect(() => {
    let alive = true;
    jobPanelData(locale, job.slug, { prep: prepOn })
      .then((d) => {
        if (!alive) return;
        setWeek(d.week ?? null);
        setAppliedWk(d.applied ?? null);
        if (d.limited) setData({ state: "limited", limited: d.limited });
        else if (d.detail) {
          setData({ state: "ok", detail: d.detail });
          setSeed(d.prep ?? null);
          setHints(d.hints ?? []);
          setLetters(!!d.letters);
          setChecklist(d.checklist ?? null);
          setLevelHint(d.levelHint);
          setApplyData(d.apply ?? null);
          setApp(d.apply?.app ?? null);
          setAsking(shouldAskApplied(d.apply?.app));
        } else setData({ state: "closed", closed: d.closed });
      })
      .catch(() => alive && setData({ state: "error" }));
    return () => {
      alive = false;
    };
  }, [job.slug, locale, prepOn, attempt]);
  const retry = () => {
    refocusTitle.current = true;
    setData({ state: "loading" });
    setAttempt((n) => n + 1);
  };
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    // "Tentar outra vez" disappears with the error, and the closed view replaces the title element: focus goes to the
    // (new) title, never to <body> or the sheet container.
    const lost = () => {
      const a = document.activeElement as HTMLElement | null;
      return !a || a === document.body || a.classList.contains("v2-sheet");
    };
    if ((refocusTitle.current && data.state !== "loading") || (data.state === "closed" && lost())) {
      refocusTitle.current = false;
      titleRef.current?.focus({ preventScroll: true });
    }
  }, [data.state]);
  const detail = data.state === "ok" ? data.detail : null;
  const loadingDetail = data.state === "loading";
  const showSkeleton = useDelayedFlag(loadingDetail);
  const fromSkeleton = useSkeletonSwap(showSkeleton); // motion M8

  // AI preparation (paid plans only; the free plan never asks). Polls while it is being prepared.
  const { state: prep, reload } = useJobPrep(prepOn ? job.slug : null, { manual: true, seed });
  const prepInput = prep === undefined ? undefined : prep === null ? { enabled: false, paid: prepOn, status: null, left: 0 } : { enabled: prep.enabled, paid: prep.paid, status: prep.prep?.status ?? null, left: prep.usage.left };
  const ai = aiOption({ paid, elig: job.elig?.status ?? null, prep: prepInput, trialAvailable, freePrep: !!ondaB });
  const [applyOpen, setApplyOpen] = React.useState(false);
  const [applyKey, setApplyKey] = React.useState(0);
  const openApply = () => {
    setApplyKey((k) => k + 1);
    setApplyOpen(true);
  };
  // The free week starts on this first Pro action (AI preparation); once the plan flips, the apply dialog reopens by itself.
  const upgrade = useUpgrade();
  const [reopenApply, setReopenApply] = React.useState(false);
  // Funnel wave 0 (F1.1): the job this account signed up from, with an empty profile: 2 questions + the CV inside the panel.
  const router = useRouter();
  const oa = ONDA_A_COPY[appLocale(locale)];
  const [alertOn, setAlertOn] = React.useState(onda?.alert === "WEEKLY");
  const [alertBusy, setAlertBusy] = React.useState(false);
  const turnOnAlerts = async () => {
    setAlertBusy(true);
    const r = await setAlertFrequency("WEEKLY").catch(() => null);
    setAlertBusy(false);
    if (r?.ok) setAlertOn(true);
    else toast.error(oa.panel.alertError);
  };
  const [entryOpen, setEntryOpen] = React.useState(() => needsEntrySetup({ entryJobSlug: entrySlug, jobSlug: job.slug, profile: null }));
  // The CV the person added here; on the free plan only its basics were saved, the rest is saved when the free week starts.
  const entryDraft = React.useRef<ProfileDraft | null>(null);
  const flushEntryDraft = () => {
    const d = entryDraft.current;
    if (!d) return;
    entryDraft.current = null;
    void applyProfileDraft(d, { quiet: true })
      .then(() => router.refresh())
      .catch(() => undefined);
  };
  // Onda C: "Prepare this one now" at the end of the wizard lands here with ?apply=1: open the apply dialog once, when ready.
  const autoApplied = React.useRef(false);
  React.useEffect(() => {
    if (!autoApply || autoApplied.current || data.state !== "ok" || (prepOn && prep === undefined)) return;
    autoApplied.current = true;
    openApply();
    // openApply only bumps local state
  }, [autoApply, data.state, prepOn, prep]);
  React.useEffect(() => {
    if (reopenApply && paid && prep !== undefined) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot flag cleared as the dialog reopens
      setReopenApply(false);
      openApply();
    }
    // openApply only bumps local state
  }, [reopenApply, paid, prep]);
  const l = appLocale(locale);
  // Codex provider · the admin switch "ai_codex_consent" (from the server, with the panel state): on → the consent texts
  // naming Anthropic and OpenAI; off → the production texts.
  const codexOn = prep?.codexConsent === true;
  const ac = applyCopyFor(l, codexOn);
  const prepCopy = codexOn ? jobPrepCopyFor(l, true) : prepCopyBase;

  const at = new Date(now);
  const pay = formatPay(job, locale);
  const where = job.where ?? jobWhere(job, locale, c.v2);
  const hours = hoursLabel(detail?.hoursPerWeek, t.hours);
  // QA I1: the same rule as the row (fitPercent): no % and no "Porque te serve" on a role that is not a fit.
  // CV-first (Pedro 17/12): the offered message is already here, so the "write it with Pro" card would confuse; show the plans instead.
  const giftReady = gift && prep?.prep?.status === "READY";
  const score = fitPercent(job, paid);
  const why = score !== null ? (job.why ?? []).slice(0, WHY_MAX) : [];
  const notFit = paid && score === null ? job.notFitText : undefined;
  // QA R2-M6: the level is said once, in "Não conta como compatível", when that section shows it.
  const shownHints = notFit && job.notFit?.kind === "level" ? hints.filter((h) => h !== levelHint) : hints;
  const elig = paid ? job.elig : null;

  // Save → "Guardada", with Desfazer (QA I2–I4): one request at a time; Desfazer only deletes a row THIS click created;
  // focus moves to the element that takes the button's place ("Guardada" after saving, "Guardar" after undoing).
  const [status, setStatus] = React.useState(job.status);
  const stage: ApplyStage = applyStage({ data: data.state === "limited" ? "closed" : data.state, prepLoading: prepOn && prep === undefined && data.state === "ok", prepStatus: prep?.prep?.status, appStatus: app?.status ?? status });
  // "Já te candidataste?": on opening the panel (the listing was opened earlier), or when the person comes back to the App
  // after opening it here (visibility/focus after leaving). Never twice in a row: an answer after the last opening ends it.
  // QA I1: armed synchronously in the click (before the server answers), so a tab switch while it records is not lost.
  const [watch] = React.useState(createReturnWatch);
  React.useEffect(() => {
    const away = () => watch.away();
    const back = () => {
      if (document.visibilityState === "visible" && watch.back()) setAsking(true);
    };
    const vis = () => (document.visibilityState === "hidden" ? away() : back());
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("blur", away);
    window.addEventListener("focus", back);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("blur", away);
      window.removeEventListener("focus", back);
    };
  }, [watch]);
  // The listing or the e-mail was recorded (startApply): the role is on the board with the CV chosen.
  const opened = (a: OpenedApp) => {
    setApp((cur) => ({ id: a.id, status: a.status, cvVersionId: a.cvVersionId, cvChoice: a.cvChoice, listingOpenedAt: a.listingOpenedAt, applyAskedAt: cur?.applyAskedAt ?? null }));
    if (status !== a.status) {
      setStatus(a.status);
      onStatus(job.slug, a.status);
    }
  };
  // QA I4: the direct "Anúncio" also records the application (with the suggested CV) and arms the question; still 1 tap.
  const openDirect = () => {
    if (!canEdit) return;
    watch.arm();
    void startApply({ jobRef: job.slug, cvKey: applyData?.cvs[0]?.key ?? null })
      .catch(() => null)
      .then((r) => {
        if (r?.ok) opened({ id: r.id, status: r.status, listingOpenedAt: r.listingOpenedAt, cvVersionId: r.cvVersionId, cvChoice: r.cvChoice });
        else watch.disarm();
      });
  };
  const askRef = React.useRef<HTMLParagraphElement>(null);
  React.useEffect(() => {
    if (asking) restoreFocusSoon(() => askRef.current);
  }, [asking]);
  const [saving, setSaving] = React.useState(false);
  const inFlight = React.useRef(false);
  const savedLinkRef = React.useRef<HTMLAnchorElement>(null);
  const saveBtnRef = React.useRef<HTMLButtonElement>(null);
  const saveTracked = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      const r = await createApplication({ jobSlug: job.slug, status: "SAVED", source: "SITE" }).catch(() => null);
      if (!r || !r.ok) {
        toast.error(r && !r.ok && r.error === "free_limit" ? appsCopy.errors.free_limit : c.v2.bar.alertErrors.default, { action: { label: t.retry, onClick: () => void saveTracked() } });
        return;
      }
      setStatus(r.status);
      onStatus(job.slug, r.status);
      if (!r.created || !r.id) {
        toast(t.alreadySaved);
        restoreFocusSoon(() => savedLinkRef.current);
        return;
      }
      const id = r.id;
      void celebrate("first-application", null, locale); // APP-535: the account's first application ever
      void run({
        do: () => undefined, // already done above; run() only offers Desfazer and moves focus
        undo: async () => {
          const d = await deleteApplication(id);
          if (!d.ok) throw new Error(d.error);
          setStatus(null);
          onStatus(job.slug, null);
          restoreFocusSoon(() => saveBtnRef.current);
        },
        message: t.savedToast,
        undoneMessage: t.unsavedToast,
        focusAfter: () => savedLinkRef.current,
      });
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  const markApplied = async () => {
    const r = await createApplication({ jobSlug: job.slug, status: "APPLIED", source: "SITE" });
    if (r.ok) {
      setStatus("APPLIED");
      onStatus(job.slug, "APPLIED");
      toast.success(t.appliedToast);
      setAppliedWk((w) => (w ? { ...w, used: w.used + 1, left: Math.max(0, w.left - 1) } : w));
      celebrateLater.current = !!r.created;
      setDoneOpen(true);
    } else toast.error(r.error === "free_limit" || r.error === "week_limit" ? appsCopy.errors[r.error] : c.v2.bar.alertErrors.default);
  };

  // "Sim, candidatei-me" → Candidatada (with the CV used, linked at "Abrir anúncio"), with Desfazer. "Ainda não" → stays,
  // a task in Hoje 2 days later.
  const answer = async (applied: boolean) => {
    if (!app) return;
    const id = app.id;
    setAsking(false);
    if (!applied) {
      const r = await answerApplied({ id, applied: false }).catch(() => null);
      if (r?.ok) {
        setApp((a) => (a ? { ...a, applyAskedAt: new Date().toISOString() } : a));
        toast(ac.ask.noToast);
      } else toast.error(ac.error);
      return;
    }
    let token: string | undefined;
    void run({
      do: async () => {
        const r = await answerApplied({ id, applied: true });
        if (!r.ok) throw new Error(r.error);
        token = r.undo;
        setStatus("APPLIED");
        setApp((a) => (a ? { ...a, status: "APPLIED", applyAskedAt: new Date().toISOString() } : a));
        onStatus(job.slug, "APPLIED");
        setAppliedWk((w) => (w ? { ...w, used: w.used + 1, left: Math.max(0, w.left - 1) } : w));
        // The milestone waits for "Candidatura registada" to close (two dialogs never stack).
        celebrateLater.current = true;
        setDoneOpen(true);
      },
      undo: async () => {
        setDoneOpen(false);
        celebrateLater.current = false;
        const u = token ? await undoApplyAnswer({ id, token }) : null;
        if (!u || !u.ok) throw new Error(u ? u.error : "invalid");
        setStatus("SAVED");
        setApp((a) => (a ? { ...a, status: "SAVED" } : a));
        onStatus(job.slug, "SAVED");
      },
      // QA I3: the toast names the CV only when one is linked.
      message: app?.cvChoice === "version" || (!app?.cvChoice && app?.cvVersionId) ? ac.ask.yesToast : app?.cvChoice === "file" ? ac.ask.yesToastFile : ac.ask.yesToastPlain,
      undoneMessage: ac.ask.undone,
      errorMessage: ac.error,
      focusAfter: () => applyBtnRef.current,
    });
  };
  const applyBtnRef = React.useRef<HTMLButtonElement>(null);
  // Pedro 13/12: "Candidatura registada" (4-tap wizard) right after the person says they applied, never before.
  const [doneOpen, setDoneOpen] = React.useState(false);
  const celebrateLater = React.useRef(false);

  const copyLink = () => {
    const href = `${window.location.origin}${window.location.pathname}?job=${encodeURIComponent(job.slug)}`;
    void navigator.clipboard
      .writeText(href)
      .then(() => toast.success(t.linkCopied))
      .catch(() => undefined);
  };

  const listingHref = detail?.applyHref ?? null;
  const usage = prep?.usage;
  const quotaText = usage ? (usage.trial ? prepCopy.leftTrial : prepCopy.left).replace("{n}", String(usage.left)).replace("{limit}", String(usage.limit)) : "";

  if (data.state === "limited") {
    // Onda B: the free plan opened its weekly jobs. Says so, when it starts again, that applying stays free, and Pro.
    const lim = data.limited;
    return (
      <>
        <SheetHeader closeLabel={c.panel.close}>
          <SheetTitle ref={titleRef} className={SHARED_TITLE_CLASS}>{job.title}</SheetTitle>
          <SheetDescription>
            <span className="font-[550] text-v2-fg-2">{job.company}</span>
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          <ProViewBeacon name="limit-view" />
          <Panel data-onda-b-moment="limit" role="status">
            <p className="v2-label">{fillN(ondaB?.limit.title ?? "", { limit: lim.limit })}</p>
            <p className="v2-body mt-1">{fillN(ondaB?.limit.body ?? "", { limit: lim.limit })}</p>
          </Panel>
          {/* Pedro 14/12: at the weekly limit the Pro card (blurred tailored CV) takes the place of the details. */}
          <div className="mt-4">
            <ProCard l={l} letters={letters} href={billingHref} plain />
          </div>
        </SheetBody>
        <SheetFooter>
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <Button asChild size="lg" className="flex-1">
              <Link href={billingHref}>{ondaB?.cta}</Link>
            </Button>
            {lim.applyHref && (
              <Button asChild size="lg" variant="secondary" className="flex-1">
                <a href={lim.applyHref} target="_blank" rel="noopener noreferrer">
                  {ondaB?.applyOut}
                </a>
              </Button>
            )}
          </div>
        </SheetFooter>
      </>
    );
  }

  if (data.state === "closed") {
    // QA I5 (Lead decision): the role exists but closed. Title, company, when it closed; the only action goes back to the list.
    const cl = data.closed;
    return (
      <>
        <SheetHeader closeLabel={c.panel.close}>
          <SheetTitle ref={titleRef} className={SHARED_TITLE_CLASS}>{cl?.title ?? job.title}</SheetTitle>
          <SheetDescription>
            <span className="font-[550] text-v2-fg-2">{cl?.company ?? job.company}</span>
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          <p className="v2-body text-v2-fg-2" role="status">
            {cl?.closedAt ? t.closedOn.replace("{date}", fmtDate(cl.closedAt, "list", locale)) : t.closed}
          </p>
        </SheetBody>
        <SheetFooter>
          <Button size="lg" block onClick={onClose}>
            {t.otherJobs}
          </Button>
        </SheetFooter>
      </>
    );
  }

  return (
    <>
      <SheetHeader closeLabel={c.panel.close}>
        <SheetTitle ref={titleRef} className={SHARED_TITLE_CLASS}>{job.title}</SheetTitle>
        <SheetDescription asChild>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-[550] text-v2-fg-2">{job.company}</span>
            <span aria-hidden>·</span>
            {/* Full country list here (APP-537, O7): the row shows "A, B +40"; the panel is the keyboard/touch path to it.
                v3 (2026-12-13): the short label first, the full list one tap away (a 100-country list filled the phone screen). */}
            <WherePlace label={where.label} full={where.full} />
            <span aria-hidden>·</span>
            <span>{fmtRelative(job.createdAt, locale, { now: at })}</span>
          </div>
        </SheetDescription>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <Chip icon={<Banknote />} className="num">
            {pay ?? c.v2.payNone}
          </Chip>
          {hours && <Chip icon={<Clock />}>{hours}</Chip>}
          {job.source === "tech" && <Chip>{c.source.tech}</Chip>}
          {job.source === "world" && <Chip>{c.source.world}</Chip>}
        </div>
      </SheetHeader>

      <SheetBody>
        {moment("counter") && week && week.left <= COUNTER_WARN_LEFT && (
          <p className="v2-meta" data-onda-b-moment="counter" role="status">
            {fillN(ondaB?.counter ?? "", { left: week.left, used: week.used, limit: week.limit })}{" "}
            <Button variant="link" size="sm" asChild>
              <Link href={billingHref}>{ondaB?.cta}</Link>
            </Button>
          </p>
        )}
        {moment("prep") && !paid && ai === "quota" && (
          <Panel data-onda-b-moment="prep">
            <ProViewBeacon name="credits-view" />
            <p className="v2-label">{ondaB?.prep.title}</p>
            <p className="v2-meta mt-1">
              {ondaB?.prep.body}{" "}
              <Button variant="link" size="sm" asChild>
                <Link href={billingHref}>{ondaB?.cta}</Link>
              </Button>
            </p>
          </Panel>
        )}
        <div className="flex flex-col gap-6">
          {entryOpen && (
            <EntrySetup
              c={t.entry}
              locale={locale}
              names={names}
              onLater={() => setEntryOpen(false)}
              onDone={() => {
                // The whole CV is saved on every plan now (Pedro 13/12), so nothing waits for the free week.
                entryDraft.current = null;
                setEntryOpen(false);
                // Eligibility and the match are computed on the server from the new profile; then straight into "Candidatar".
                router.refresh();
                // Bug 13/12: the dialog read the CVs loaded before the upload and asked for the CV again. Read the panel's data
                // again first, so "Candidatar" opens with the CV just added already chosen.
                void jobPanelData(locale, job.slug, { prep: prepOn })
                  .then((d) => {
                    if (d.applied) setAppliedWk(d.applied);
                    if (d.apply) {
                      setApplyData(d.apply);
                      setApp(d.apply.app ?? null);
                    }
                    if (d.levelHint !== undefined) setLevelHint(d.levelHint);
                    if (d.hints) setHints(d.hints);
                  })
                  .catch(() => undefined)
                  .finally(() => {
                    if (prepOn) void reload();
                    if (detail) openApply();
                  });
              }}
            />
          )}
          {paid && elig ? (
            <section aria-label={c.elig.title} className="flex flex-col gap-2">
              <div className="flex items-start gap-3">
                <EligibilityIcon status={ELIG[elig.status]} label={c.elig[elig.status]} />
                <div className="min-w-0">
                  <p className="v2-label">{c.elig[elig.status]}</p>
                  {eligLines(elig, c.elig, names).map((line) => (
                    <p key={line} className="v2-meta">
                      {line}
                    </p>
                  ))}
                </div>
              </div>
              {(elig.excerpt ?? job.location) && (
                <p className="v2-caption flex gap-1.5 pl-10">
                  <Quote className="mt-0.5 size-3 shrink-0" aria-hidden />
                  <span>
                    {c.elig.excerpt}: “{elig.excerpt ?? job.location?.trim().slice(0, 240)}”
                  </span>
                </p>
              )}
              <p className="v2-caption pl-10">{job.source === "tech" || job.source === "world" ? c.elig.disclaimerEmployer : c.elig.disclaimer}</p>
            </section>
          ) : paid && wizardHref ? (
            <section className="flex items-start gap-3">
              <EligibilityIcon status="warn" label={t.wizardElig} />
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <p className="v2-meta">{t.wizardElig}</p>
                <Button variant="link" size="sm" asChild>
                  <Link href={wizardHref}>{t.wizardOpen}</Link>
                </Button>
              </div>
            </section>
          ) : !paid && onda && job.level ? (
            // Onda A: the free match level, the % / why / what is missing behind an honest lock (no number shown).
            <section aria-labelledby="jp-level" className="flex flex-col gap-2" data-testid="panel-level">
              <h3 id="jp-level" className="v2-heading flex flex-wrap items-center gap-2">
                {oa.panel.levelTitle}
                <MatchRingLocked size="md" label={oa.lockedPctLabel} />
              </h3>
              {moment("pct") && ondaB ? (
                <div className="flex flex-col gap-1" data-onda-b-moment="pct">
                  <p className="v2-label">{ondaB.pct.title}</p>
                  <p className="v2-meta">
                    {ondaB.pct.body}{" "}
                    <Button variant="link" size="sm" asChild>
                      <Link href={billingHref}>{ondaB.cta}</Link>
                    </Button>
                  </p>
                </div>
              ) : (
                <p className="v2-meta">
                  {oa.panel.lockLine}{" "}
                  <Button variant="link" size="sm" asChild>
                    <Link href={billingHref}>{oa.panel.lockCta}</Link>
                  </Button>
                </p>
              )}
              {/* Pedro 13/12: the sale comes right after the free analysis — the tailored version, blurred. */}
              {giftReady ? <GiftReadyCard l={l} href={billingHref} note={giftNote} /> : <ProCard l={l} letters={letters} href={billingHref} />}
            </section>
          ) : !paid ? (
            <>
              {/* Pedro 14/12: no CV yet → the empty ring and the way to a match (the applied stage has its own card). */}
              {onda?.matchHref && stage !== "applied" && (
                <section className="flex items-center gap-3" data-testid="panel-ring-empty">
                  <MatchRingEmpty label={oa.panel.ringEmpty} />
                  <div className="flex min-w-0 flex-col items-start">
                    <p className="v2-label">{oa.panel.levelTitle}</p>
                    <Button variant="link" size="sm" asChild>
                      <Link href={onda.matchHref}>{oa.panel.ringEmpty}</Link>
                    </Button>
                  </div>
                </section>
              )}
              {/* Pedro 14/12: the blurred tailored CV shows on every job, also without a free match level (plain copy). */}
              {giftReady ? <GiftReadyCard l={l} href={billingHref} note={giftNote} /> : <ProCard l={l} letters={letters} href={billingHref} plain />}
            </>
          ) : null /* Test 13/12: the free "Podes candidatar-te? · Porque te serve" padlock row is gone (read as a locked job). */}

          {(paid ? [...(job.fitText ?? []), ...shownHints] : shownHints).length > 0 && (
            <ul className="flex flex-col gap-1.5" aria-label={c.elig.title}>
              {(paid ? [...(job.fitText ?? []), ...shownHints] : shownHints).map((h) => (
                <li key={h} className="v2-meta flex gap-2">
                  <TriangleAlert className="v2-hint-icon mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          )}

          {checklist && <CvChecklist l={l} locale={locale} checklist={checklist} slug={job.slug} />}

          {/* APP-553: the visa state for this person, with its source; never a promise. */}
          {job.visa && <VisaSection visa={job.visa} locale={locale} names={names} />}
          {residenceHint && [...(job.facets?.allCountries ?? job.facets?.countries ?? []), ...(job.visa?.country ? [job.visa.country] : [])].includes(residenceHint.country) && (
            <p className="v2-meta flex flex-wrap items-baseline gap-x-2">
              <span>{JOB_FILTERS_COPY[appLocale(locale)].residenceHint.replace("{inC}", countryPhrase(residenceHint.country, names.country(residenceHint.country), appLocale(locale)).in)}</span>
              <Button variant="link" size="sm" asChild>
                <Link href={residenceHint.href}>{JOB_FILTERS_COPY[appLocale(locale)].residenceCta}</Link>
              </Button>
            </p>
          )}

          {prepOn && prep?.prep && prep.prep.status !== "FAILED" && (
            <section aria-labelledby="jp-prep" className="flex flex-col gap-3">
              <h3 id="jp-prep" className="v2-heading">
                {t.prepTitle}
              </h3>
              <PrepResult c={prepCopy} t={t} prep={prep.prep} cvBase={cvBase} usingLabel={prep.prep.kind === "MESSAGE" ? ac.review.using.replace("{cv}", applyData?.cvs.find((x) => x.id === prep.prep?.sourceVersionId)?.label ?? ac.review.noCv) : null} />
            </section>
          )}

          {/* Funnel audit F0.2: a failed preparation says so, that it cost nothing, and offers another try. */}
          {prepOn && prep?.prep?.status === "FAILED" && (
            <section aria-labelledby="jp-prep-failed" className="flex flex-col items-start gap-2" role="status">
              <h3 id="jp-prep-failed" className="v2-heading">
                {t.prepTitle}
              </h3>
              <p className="v2-body">{prepCopy.failed}</p>
              <Button variant="secondary" size="sm" onClick={openApply}>
                {prepCopy.retry}
              </Button>
            </section>
          )}

          {!paid && onda && stage === "applied" && onda.matchHref && (
            <section aria-labelledby="jp-match-offer" className="rounded-v2-md bg-v2-surface-2 p-4" data-testid="panel-match-offer">
              <h3 id="jp-match-offer" className="v2-heading">
                {oa.panel.title}
              </h3>
              <p className="v2-meta mt-1">{oa.panel.body}</p>
              <Button asChild className="mt-3">
                <Link href={onda.matchHref}>{oa.panel.cta}</Link>
              </Button>
            </section>
          )}
          {!paid && onda && stage === "applied" && (
            <section aria-labelledby="jp-alert-offer" className="flex flex-col items-start gap-2" data-testid="panel-alert-offer">
              <h3 id="jp-alert-offer" className="v2-heading">
                {oa.panel.alertTitle}
              </h3>
              {alertOn ? (
                <p className="v2-meta" role="status">
                  {oa.panel.alertOn}
                </p>
              ) : (
                <>
                  <p className="v2-meta">{oa.panel.alertBody}</p>
                  <Button variant="secondary" size="sm" loading={alertBusy} onClick={() => void turnOnAlerts()}>
                    {oa.panel.alertCta}
                  </Button>
                </>
              )}
            </section>
          )}

          {why.length > 0 && (
            <section aria-labelledby="jp-why" className="flex flex-col gap-2">
              {/* APP-551: the compatibility % beside the heading, coloured by band (same FitScore as the row). */}
              <h3 id="jp-why" className="v2-heading flex flex-wrap items-center gap-2">
                {t.why}
                {score !== null && (
                  <FitScore
                    inline
                    motionKey={`fit:${job.slug}`}
                    score={score}
                    text={t.score.replace("{n}", String(score))}
                    label={t.fit.replace("{n}", String(score))}
                  />
                )}
              </h3>
              <div className="v2-prose">
                <ul>
                  {why.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {notFit && (
            <section aria-labelledby="jp-notfit" className="flex flex-col gap-2">
              <h3 id="jp-notfit" className="v2-heading">
                {t.notFitTitle}
              </h3>
              <p className="v2-body text-v2-fg-2">{notFit}</p>
            </section>
          )}

          <section aria-labelledby="jp-about" className="flex flex-col gap-2" aria-busy={loadingDetail || undefined}>
            <h3 id="jp-about" className="v2-heading">
              {c.panel.about}
            </h3>
            <LoadingStatus loading={showSkeleton} label={c.panel.loading} />
            {loadingDetail ? (
              showSkeleton && (
                <div className="flex flex-col gap-2.5" aria-hidden>
                  <Skeleton width="92%" />
                  <Skeleton width="84%" />
                  <Skeleton width="88%" />
                  <Skeleton width="60%" />
                </div>
              )
            ) : data.state === "error" ? (
              <div className="flex flex-col items-start gap-2" role="alert">
                <p className="v2-body text-v2-fg-2">{t.loadError}</p>
                <Button variant="secondary" size="sm" onClick={retry}>
                  {t.retry}
                </Button>
              </div>
            ) : detail ? (
              <div data-v2-loaded={fromSkeleton ? "" : undefined}>
                <Description markdown={detail.description} more={t.readMore} less={t.readLess} newTab={t.newTab} />
              </div>
            ) : null}
            {detail?.verifiedAt && <p className="v2-caption">{t.checked.replace("{date}", fmtDate(detail.verifiedAt, "list", locale))}</p>}
          </section>
        </div>
      </SheetBody>

      <SheetFooter>
        {asking && app && shouldAskApplied(app) ? (
          <div className="flex flex-col gap-2" role="group" aria-labelledby="jp-ask">
            <p id="jp-ask" ref={askRef} tabIndex={-1} className="v2-label outline-none" aria-live="polite">
              {ac.ask.question.replace("{title}", job.title)}
            </p>
            {/* Test 13/12: "Ainda não" is gone (it confused and the question simply waits); only the real answer stays. */}
            <Button block onClick={() => void answer(true)}>
              <CircleCheck aria-hidden /> {ac.ask.yes}
            </Button>
          </div>
        ) : (
          <ApplyPrimary
            stage={stage}
            ac={ac}
            t={t}
            quotaText={
              appliedWk
                ? appliedWk.left > 0
                  ? t.appliedLeft.replace("{left}", String(appliedWk.left)).replace("{limit}", String(appliedWk.limit))
                  : t.appliedNone
                : ai === "ok" || ai === "check" || ai === "retry"
                  ? quotaText
                  : ""
            }
            messageOnly={prep?.prep?.kind === "MESSAGE"}
            statusLabel={appsCopy.status[(app?.status ?? status ?? "SAVED") as keyof typeof appsCopy.status] ?? t.saved}
            appsHref={appsHref}
            btnRef={applyBtnRef}
            onApply={openApply}
            onOtherJobs={onClose}
          />
        )}
        <div className="flex gap-2">
          {canEdit &&
            (status ? (
              <Button asChild variant="secondary" className="flex-1">
                <Link href={appsHref} ref={savedLinkRef}>
                  {/* QA M11: Desisti is not a done state: no check icon. */}
                  {status === "WITHDRAWN" ? <Bookmark aria-hidden /> : <BookmarkCheck aria-hidden />} {status === "SAVED" ? t.saved : appsCopy.status[status as keyof typeof appsCopy.status] ?? t.saved}
                </Link>
              </Button>
            ) : (
              <Button ref={saveBtnRef} variant="secondary" className="flex-1" loading={saving} onClick={() => void saveTracked()}>
                <Bookmark aria-hidden /> {t.save}
              </Button>
            ))}
          {(
            listingHref ? (
              <Button asChild variant="secondary" className="flex-1">
                <a href={listingHref} target="_blank" rel="noopener" onClick={openDirect}>
                  <ExternalLink aria-hidden /> {t.listing}
                </a>
              </Button>
            ) : loadingDetail ? (
              <Button variant="secondary" className="flex-1" loading>
                <ExternalLink aria-hidden /> {t.listing}
              </Button>
            ) : null
          )}

          <Menu>
            <MenuTrigger asChild>
              <Button variant="icon" aria-label={t.more}>
                <Ellipsis aria-hidden />
              </Button>
            </MenuTrigger>
            <MenuContent>
              <MenuItem icon={<ShieldCheck />} onSelect={() => nav.push(`${scamHref}?job=${encodeURIComponent(job.slug)}`)}>
                {t.safe}
              </MenuItem>
              <MenuItem icon={<Link2 />} onSelect={copyLink}>
                {t.copyLink}
              </MenuItem>
              {canEdit && stage !== "applied" && (
                <MenuItem icon={<CircleCheck />} onSelect={() => void markApplied()}>
                  {prepCopy.markApplied}
                </MenuItem>
              )}
            </MenuContent>
          </Menu>
        </div>
      </SheetFooter>

      <ApplyDoneDialog
        open={doneOpen}
        onOpenChange={(o) => {
          setDoneOpen(o);
          if (!o && celebrateLater.current) {
            celebrateLater.current = false;
            void celebrate("first-application", null, locale);
          }
        }}
        locale={locale}
        job={{ title: job.title, company: job.company }}
        jobsHref={appPath(l, "/jobs")}
        appsHref={appsHref}
        profileHref={appPath(l, "/profile")}
        billingHref={billingHref}
      />
      {detail && (
        <ApplyDialog
          key={applyKey}
          open={applyOpen}
          onOpenChange={setApplyOpen}
          startAt={(stage === "preparing" ? "progress" : stage === "review" ? "review" : "choose") as ApplyStep}
          job={{ slug: job.slug, title: job.title, company: job.company }}
          detail={detail}
          t={ac}
          prepCopy={prepCopy}
          locale={locale}
          ai={ai}
          quotaText={quotaText}
          prep={prep}
          cvs={applyData?.cvs ?? []}
          sourceLabels={CV_V2_COPY[l].source}
          cvBase={cvBase}
          profileHref={`${appPath(l, "/profile")}?job=${encodeURIComponent(job.slug)}`}
          cvStartHref={{ upload: `${appPath(l, "/profile")}?cv-start=upload&job=${encodeURIComponent(job.slug)}#cvs`, create: `${appPath(l, "/profile")}?cv-start=create&job=${encodeURIComponent(job.slug)}#cvs` }}
          onUpgrade={() => {
            setApplyOpen(false);
            if (trialAvailable)
              upgrade.gate({
                onStarted: () => {
                  flushEntryDraft();
                  setReopenApply(true);
                },
              });
            else nav.push(billingHref);
          }}
          onRequested={() => void reload()}
          onConsentStale={() => void reload()}
          consentHref={`${appPath(l, "/settings")}#ai`}
          onOpening={() => watch.arm()}
          onOpenFailed={() => watch.disarm()}
          onOpened={opened}
          onMarkApplied={() => {
            setApplyOpen(false);
            void markApplied();
          }}
          freeLimit={appsCopy.errors.free_limit}
        />
      )}
    </>
  );
}

/**
 * The footer's one primary (APP-552): "Candidatar" (no star: the AI is one of the options inside), with what is under way;
 * the role's state once applied; "Ver outras vagas" when it closed.
 */
function ApplyPrimary({
  stage,
  ac,
  t,
  quotaText,
  messageOnly,
  statusLabel,
  appsHref,
  btnRef,
  onApply,
  onOtherJobs,
}: {
  stage: ApplyStage;
  ac: (typeof APPLY_V2_COPY)["en"];
  t: C["v2"]["panel"];
  quotaText: string;
  messageOnly: boolean;
  statusLabel: string;
  appsHref: string;
  btnRef: React.Ref<HTMLButtonElement>;
  onApply: () => void;
  onOtherJobs: () => void;
}) {
  switch (stage) {
    case "error":
      // QA I1: no primary while the data failed; the body offers "Tentar outra vez".
      return null;
    case "closed":
      return (
        <Button size="lg" block onClick={onOtherJobs}>
          {t.otherJobs}
        </Button>
      );
    case "loading":
      // Keeps the footer's height while the state loads (no jump when the button arrives).
      return <div className="h-12" aria-hidden />;
    case "applied":
      return (
        <Button asChild size="lg" block variant="secondary">
          <Link href={appsHref}>
            <CircleCheck aria-hidden /> {statusLabel} · {ac.appliedView}
          </Link>
        </Button>
      );
    default: {
      const caption = stage === "preparing" ? ac.preparingCaption : stage === "review" ? (messageOnly ? ac.reviewCaptionMessage : ac.reviewCaption) : quotaText;
      return (
        <div className="flex flex-col gap-1.5">
          <Button ref={btnRef} size="lg" block onClick={onApply}>
            {ac.cta}
          </Button>
          {caption && (
            <p className="v2-caption num text-center" role={stage === "preparing" ? "status" : undefined}>
              {caption}
            </p>
          )}
        </div>
      );
    }
  }
}

/** The place in the panel header: v2 shows the full list; v3 shows the short label and expands it on demand. */
function WherePlace({ label, full }: { label: string; full?: string | null }) {
  const v3 = useV3();
  const [open, setOpen] = React.useState(false);
  if (!full || full === label) return <span>{label}</span>;
  if (!v3) return <span>{full}</span>;
  return (
    <button type="button" className="v3-where" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
      {open ? full : label}
    </button>
  );
}

/** Markdown description, cut at 12 lines with "Ler tudo" when longer (expands in place, the scroll does not jump). */
function Description({ markdown, more, less, newTab }: { markdown: string; more: string; less: string; newTab: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [long, setLong] = React.useState(false);
  const [full, setFull] = React.useState(false);
  const max = DESC_LINES * DESC_LINE_PX;
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (el) setLong(el.scrollHeight > max + DESC_LINE_PX);
  }, [markdown, max]);
  const id = React.useId();
  return (
    <>
      <div id={id} ref={ref} className="v2-prose" style={long && !full ? { maxHeight: max, overflow: "hidden", maskImage: "linear-gradient(to bottom, black 70%, transparent)" } : undefined}>
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            // QA M7: links in an ad never take the person out of the App; they open in a new tab and say so.
            a: ({ href, children }) =>
              href && /^https?:\/\//i.test(href) ? (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {children}
                  <ExternalLink className="ml-0.5 inline size-3.5 align-[-2px]" aria-hidden />
                  <span className="sr-only"> {newTab}</span>
                </a>
              ) : (
                <a href={href}>{children}</a>
              ),
          }}
        >
          {markdown}
        </ReactMarkdown>
      </div>
      {long && (
        // QA M4: 24 px target on desktop, 44 px on phones — now from the library's link button (APP-521).
        <Button variant="link" className="self-start" aria-expanded={full} aria-controls={id} onClick={() => setFull((f) => !f)}>
          {full ? less : more}
        </Button>
      )}
    </>
  );
}

type PrepRow = NonNullable<NonNullable<ReturnType<typeof useJobPrep>["state"]>["prep"]>;

/** "A tua preparação": being prepared, or the message and the CV with Copiar, PDF, Word and Editar CV. */
function PrepResult({ c, t, prep, cvBase, usingLabel }: { c: PrepC; t: C["v2"]["panel"]; prep: PrepRow; cvBase: string; usingLabel: string | null }) {
  const [tab, setTab] = React.useState<"message" | "cv">("message");
  if (prep.status === "QUEUED" || prep.status === "RUNNING") {
    return (
      <div className="flex flex-col gap-2">
        <p className="v2-meta" role="status">
          {t.runningReason}
        </p>
        <div className="flex flex-col gap-2" aria-hidden>
          <Skeleton width="90%" />
          <Skeleton width="76%" />
          <Skeleton width="82%" />
        </div>
      </div>
    );
  }
  // APP-552 QA M6: a message-only preparation shows only the message (the person's own CV was not touched).
  const messageOnly = prep.kind === "MESSAGE";
  const text = tab === "cv" && !messageOnly ? (prep.cvText ?? "") : (prep.message ?? "");
  return (
    <div className="flex flex-col gap-3">
      {usingLabel && <p className="v2-meta">{usingLabel}</p>}
      {!messageOnly && <Segmented
        ariaLabel={t.prepTitle}
        value={tab}
        onChange={setTab}
        size="sm"
        options={[
          { value: "message", label: c.messageTab },
          { value: "cv", label: c.cvTab },
        ]}
      />}
      <pre className="v2-prose max-h-96 overflow-y-auto rounded-v2-md bg-v2-surface-2 p-4 font-sans whitespace-pre-wrap text-v2-fg" tabIndex={0}>
        {text}
      </pre>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            void navigator.clipboard
              .writeText(text)
              .then(() => toast.success(c.copied))
              .catch(() => undefined)
          }
        >
          <Copy aria-hidden /> {c.copy}
        </Button>
        {tab === "cv" && !messageOnly && prep.versionId && (
          <>
            <Button size="sm" variant="secondary" asChild>
              <a href={`${cvBase}/${prep.versionId}/export?format=pdf`}>{c.pdf}</a>
            </Button>
            <Button size="sm" variant="secondary" asChild>
              <a href={`${cvBase}/${prep.versionId}/export?format=docx`}>{c.word}</a>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link href={cvBase}>{c.edit}</Link>
            </Button>
          </>
        )}
      </div>
      {prep.notes.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="v2-label">{c.tips}</p>
          <div className="v2-prose">
            <ul>
              {prep.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

/** APP-553 · Visa: the state (coloured tag), where it comes from (the ad, an official register with its date) and the rule. */
function VisaSection({ visa, locale, names }: { visa: NonNullable<SojiJob["visa"]>; locale: string; names: { country: (code: string) => string } }) {
  const v = JOB_FILTERS_COPY[appLocale(locale)];
  const intl = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en";
  // QA M4: register dates by language ("30/11/2026", "30 Nov 2026"); quarters and fiscal years stay as written ("2026 T2").
  const when = (d: string) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return new Intl.DateTimeFormat(intl, { day: "numeric", month: locale === "en" ? "short" : "2-digit", year: "numeric" }).format(new Date(`${d}T12:00:00Z`));
    const q = /^(\d{4})Q(\d)$/i.exec(d);
    return q ? `${q[1]} ${locale === "en" ? "Q" : "T"}${q[2]}` : d;
  };
  const nf = new Intl.NumberFormat(intl);
  const ad = visa.sources.find((x) => x.kind === "ad");
  const regs = visa.sources.filter((x): x is Extract<typeof x, { kind: "register" }> => x.kind === "register");
  const lines: string[] = [];
  if (ad) lines.push(v.visaSourceAd[ad.says]);
  for (const r of regs)
    lines.push(r.date ? v.visaRegister[r.register].replace("{n}", nf.format(r.count ?? 0)).replace("{date}", when(r.date)) : v.visaSourceRegisterGeneric.replace("{country}", names.country(r.country)).replace("{register}", v.registerName[r.register]));
  // R6: the register covers its own country only; the role's other countries have no register data.
  const lc = appLocale(locale);
  const phrase = (c: string) => countryPhrase(c, names.country(c), lc);
  if (visa.only) {
    lines.push(v.visaOnlyPanel.replace("{ofC}", phrase(visa.only).of));
    if (visa.others?.length) lines.push(v.visaOthersPanel.replace("{list}", countryList(visa.others, names.country, lc)));
  }
  if (visa.state !== "free" && !ad) lines.push(v.visaSourceNone);
  // QA M3: with the ad's "no" and a register, say which one counts.
  if (ad?.says === "no" && regs.length) lines.push(v.visaAdWins);
  const state = visa.only ? v.visaOnlyLabel.replace("{inC}", phrase(visa.only).in) : v.visaStates[visa.state] + (visa.country && visa.state !== "free" ? ` (${names.country(visa.country)})` : "");
  // Round 3 N3-1: the panel tag names the register country too.
  const tagText = visa.only ? v.visaOnlyTag.replace("{inC}", phrase(visa.only).in) : v.visaStates[visa.state];
  return (
    <section aria-labelledby="jp-visa" className="flex flex-col gap-2">
      {/* QA M2: the heading reads "Visto" once; the tag's words follow without repeating it. */}
      <h3 id="jp-visa" className="v2-heading flex flex-wrap items-center gap-2">
        {v.visaPanelTitle}
        <VisaTag size="md" state={visa.state} text={tagText} label={`: ${state}`} />
      </h3>
      {lines.map((l) => (
        <p key={l} className="v2-meta">
          {l}
        </p>
      ))}
      <p className="v2-caption">{v.visaRule}</p>
      {/* L6 / QA M3: "sponsored in the past is no guarantee" only when a register says so; with the ad as source, confirm. */}
      {visa.state === "sponsors" && <p className="v2-caption">{regs.length && ad?.says !== "yes" ? v.visaNoPromise : v.visaConfirm}</p>}
    </section>
  );
}

/**
 * Part 2 (prep_letters, Pedro 16/12) · "O que esta vaga pede e o teu CV não mostra": rules only, every plan. The button opens
 * CV Studio on the CV the list was read against (or the CV list when there is none yet).
 */
function CvChecklist({ l, locale, checklist, slug }: { l: AppLocale; locale: string; checklist: { items: ChecklistItem[]; versionId: string | null }; slug: string }) {
  const k = PREP_LETTERS_COPY[l].checklist;
  const titleId = React.useId();
  const langNames = React.useMemo(() => new Intl.DisplayNames([intlLocale(locale)], { type: "language" }), [locale]);
  const label = (it: ChecklistItem) => {
    if (it.k === "skill") return k.skill.replace("{skill}", it.label);
    if (it.k === "language") {
      const n = langNames.of(it.code) ?? it.code;
      return k.language.replace("{language}", n.charAt(0).toLocaleUpperCase(intlLocale(locale)) + n.slice(1));
    }
    return (it.cvYears === null ? k.yearsUnknown : k.years).replace("{years}", String(it.years)).replace("{cv}", String(it.cvYears ?? 0));
  };
  const studio = checklist.versionId ? `${appPath(l, "/profile")}?cv=${encodeURIComponent(checklist.versionId)}&job=${encodeURIComponent(slug)}#cvs` : `${appPath(l, "/profile")}?job=${encodeURIComponent(slug)}#cvs`;
  return (
    <section className="flex flex-col gap-2" aria-labelledby={titleId} data-testid="panel-cv-checklist">
      <p id={titleId} className="v2-label">
        {k.title}
      </p>
      {checklist.items.length === 0 ? (
        <p className="v2-meta">{k.none}</p>
      ) : (
        <>
          <p className="v2-meta">{k.body}</p>
          <ul className="flex flex-col gap-1.5">
            {checklist.items.map((it) => (
              <li key={`${it.k}:${it.k === "skill" ? it.label : it.k === "language" ? it.code : it.years}`} className="v2-body flex gap-2">
                <CircleDashed className="mt-0.5 size-4 shrink-0 text-v2-fg-3" aria-hidden />
                <span>{label(it)}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" asChild>
              <Link href={studio}>{k.add}</Link>
            </Button>
            {checklist.versionId && (
              <Button size="sm" variant="link" asChild>
                <Link href={`${appPath(l, "/profile")}#cvs`}>{k.other}</Link>
              </Button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/** CV-first (Pedro 17/12): on a job whose offered message is ready, the free plan's limits next to Pro's, instead of the
 * blurred "write it with Pro" card. `note.week` is null when the weekly job limit (Onda B) is off. */
function GiftReadyCard({ l, href, note }: { l: AppLocale; href: string; note: { week: number | null; credits: number; pro: number } | null }) {
  const t = CV_FIRST_APP_COPY[l].ready;
  const n = note ?? { week: null, credits: PLAN_CREDITS.free, pro: PRO_CREDITS.month };
  return (
    <div className="v2-cf-ready" data-testid="panel-gift-ready">
      <p className="v2-label">{t.title}</p>
      <p className="v2-meta">{n.week ? fillCfa(t.limits, { week: n.week, credits: n.credits }) : fillCfa(t.limitsNoWeek, { credits: n.credits })}</p>
      <p className="v2-meta">{fillCfa(t.pro, { pro: n.pro })}</p>
      <Button size="sm" className="self-start" asChild>
        <Link href={href}>
          <Sparkles aria-hidden /> {t.cta}
        </Link>
      </Button>
    </div>
  );
}

/** The tailored CV, blurred, and the way to Pro (Pedro 13/12 and 14/12). `plain`: no match level, so no "3 gaps" claim.
 * Part 2 (`letters`): the cover letter and message for this job, blurred (no tailored CV any more). */
function ProCard({ l, href, plain = false, letters = false }: { l: AppLocale; href: string; plain?: boolean; letters?: boolean }) {
  const lc = PREP_LETTERS_COPY[l].card;
  const k = letters ? { title: lc.title, body: lc.body, cta: lc.cta, docLabel: lc.docLabel } : PRO_CARD_COPY[l];
  const p = letters ? (plain ? { title: lc.plainTitle, body: lc.plainBody } : k) : plain ? PRO_CARD_PLAIN[l] : k;
  return (
    <div className="v2-procard" data-testid="panel-procard">
      <div className="v2-grain" aria-hidden />
      <p className="v2-label">{p.title}</p>
      <div className="v2-procard-doc" role="img" aria-label={k.docLabel}>
        {[92, 70, 84, 55, 78].map((w) => (
          <span key={w} style={{ width: `${w}%` }} />
        ))}
      </div>
      <p className="v2-meta">{p.body}</p>
      <Button size="sm" className="self-start" asChild>
        <Link href={href}>
          <Sparkles aria-hidden /> {k.cta}
        </Link>
      </Button>
    </div>
  );
}
