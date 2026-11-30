"use client";

import * as React from "react";
import Link from "next/link";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Banknote, BookmarkCheck, Bookmark, CircleCheck, Clock, Copy, Ellipsis, ExternalLink, Link2, Quote, ShieldCheck, Sparkles, TriangleAlert } from "lucide-react";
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
import { eligLines, hoursLabel, primaryState, WHY_MAX, type Names } from "@/lib/app/job-panel";
import type { ClosedJob, JobDetail } from "@/lib/app/job-detail";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { JOBPREP_COPY } from "@/lib/app/copy-jobprep";
import type { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import type { SojiJob } from "@/lib/app/jobs-feed";
import { useJobPrep, type JobPrepState } from "./use-job-prep";
import { PrepDialog, TrialDialog } from "./job-panel-dialogs";
import { celebrate } from "@/components/app/v2/celebrate/celebrations";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";

type C = (typeof JOBS_COPY)["en"];
type PrepC = (typeof JOBPREP_COPY)["en"];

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
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus}>
        {job && <PanelBody key={job.slug} {...props} job={job} onStatus={onStatus} />}
      </SheetContent>
    </Sheet>
  );
}

function PanelBody({ job, c, prepCopy, appsCopy, locale, now, names, paid, canEdit, trialAvailable, billingHref, trialErrors, cvBase, appsHref, scamHref, onClose, onStatus, wizardHref }: JobPanelProps & { job: SojiJob }) {
  const nav = useNavigate();
  const t = c.v2.panel;
  const run = useUndoable();

  // One server call on open (APP-517 Lead review): detail (description, hours, listing) + preparation state (paid).
  // QA I1: a failed call is its own state ("error", with "Tentar outra vez"), never "closed"; QA I5: closed roles too.
  type Data = { state: "loading" } | { state: "ok"; detail: JobDetail } | { state: "error" } | { state: "closed"; closed: ClosedJob | null };
  const [data, setData] = React.useState<Data>({ state: "loading" });
  const [seed, setSeed] = React.useState<JobPrepState | null | undefined>(undefined);
  // APP-544: what this posting asks that the person said (wizard) they don't have.
  const [hints, setHints] = React.useState<string[]>([]);
  const [levelHint, setLevelHint] = React.useState<string | undefined>(undefined);
  const [attempt, setAttempt] = React.useState(0);
  const refocusTitle = React.useRef(false);
  React.useEffect(() => {
    let alive = true;
    jobPanelData(locale, job.slug, { prep: paid })
      .then((d) => {
        if (!alive) return;
        if (d.detail) {
          setData({ state: "ok", detail: d.detail });
          setSeed(d.prep ?? null);
          setHints(d.hints ?? []);
          setLevelHint(d.levelHint);
        } else setData({ state: "closed", closed: d.closed });
      })
      .catch(() => alive && setData({ state: "error" }));
    return () => {
      alive = false;
    };
  }, [job.slug, locale, paid, attempt]);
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

  // AI preparation (paid plans only; the free plan never asks). Polls while it is being prepared.
  const { state: prep, reload } = useJobPrep(paid ? job.slug : null, { manual: true, seed });
  const kind = primaryState({
    paid,
    elig: job.elig?.status ?? null,
    prep: prep === undefined ? undefined : prep === null ? { enabled: false, paid, status: null, left: 0 } : { enabled: prep.enabled, paid: prep.paid, status: prep.prep?.status ?? null, left: prep.usage.left },
    trialAvailable,
    data: data.state,
  });
  const [prepOpen, setPrepOpen] = React.useState(false);
  const [trialOpen, setTrialOpen] = React.useState(false);

  const at = new Date(now);
  const pay = formatPay(job, locale);
  const where = job.where ?? jobWhere(job, locale, c.v2);
  const hours = hoursLabel(detail?.hoursPerWeek, t.hours);
  // QA I1: the same rule as the row (fitPercent): no % and no "Porque te serve" on a role that is not a fit.
  const score = fitPercent(job, paid);
  const why = score !== null ? (job.why ?? []).slice(0, WHY_MAX) : [];
  const notFit = paid && score === null ? job.notFitText : undefined;
  // QA R2-M6: the level is said once, in "Não conta como compatível", when that section shows it.
  const shownHints = notFit && job.notFit?.kind === "level" ? hints.filter((h) => h !== levelHint) : hints;
  const elig = paid ? job.elig : null;

  // Save → "Guardada", with Desfazer (QA I2–I4): one request at a time; Desfazer only deletes a row THIS click created;
  // focus moves to the element that takes the button's place ("Guardada" after saving, "Guardar" after undoing).
  const [status, setStatus] = React.useState(job.status);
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
      if (r.created) void celebrate("first-application", null, locale);
    } else toast.error(r.error === "free_limit" ? appsCopy.errors.free_limit : c.v2.bar.alertErrors.default);
  };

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

  if (data.state === "closed") {
    // QA I5 (Lead decision): the role exists but closed. Title, company, when it closed; the only action goes back to the list.
    const cl = data.closed;
    return (
      <>
        <SheetHeader closeLabel={c.panel.close}>
          <SheetTitle ref={titleRef}>{cl?.title ?? job.title}</SheetTitle>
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
          <Primary
            kind="closed"
            t={t}
            prepCopy={prepCopy}
            quotaText=""
            listingHref={null}
            billingHref={billingHref}
            onPrepare={() => undefined}
            onTrial={() => undefined}
            onOtherJobs={onClose}
            usage={undefined}
          />
        </SheetFooter>
      </>
    );
  }

  return (
    <>
      <SheetHeader closeLabel={c.panel.close}>
        <SheetTitle ref={titleRef}>{job.title}</SheetTitle>
        <SheetDescription asChild>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-[550] text-v2-fg-2">{job.company}</span>
            <span aria-hidden>·</span>
            {/* Full country list here (APP-537, O7): the row shows "A, B +40"; the panel is the keyboard/touch path to it. */}
            <span>{where.full ?? where.label}</span>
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
        <div className="flex flex-col gap-6">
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
              {elig.excerpt && (
                <p className="v2-caption flex gap-1.5 pl-10">
                  <Quote className="mt-0.5 size-3 shrink-0" aria-hidden />
                  <span>
                    {c.elig.excerpt}: “{elig.excerpt}”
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
          ) : !paid ? (
            <section className="flex items-start gap-3">
              <EligibilityIcon status="locked" label={c.v2.eligLocked} />
              <div className="min-w-0">
                <p className="v2-label">{t.lockedTitle}</p>
                <p className="v2-meta">{t.lockedBody}</p>
              </div>
            </section>
          ) : null}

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

          {paid && prep?.prep && prep.prep.status !== "FAILED" && (
            <section aria-labelledby="jp-prep" className="flex flex-col gap-3">
              <h3 id="jp-prep" className="v2-heading">
                {t.prepTitle}
              </h3>
              <PrepResult c={prepCopy} t={t} prep={prep.prep} cvBase={cvBase} />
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
              <Description markdown={detail.description} more={t.readMore} less={t.readLess} newTab={t.newTab} />
            ) : null}
            {detail?.verifiedAt && <p className="v2-caption">{t.checked.replace("{date}", fmtDate(detail.verifiedAt, "list", locale))}</p>}
          </section>
        </div>
      </SheetBody>

      <SheetFooter>
        <Primary
          kind={kind}
          t={t}
          prepCopy={prepCopy}
          quotaText={quotaText}
          listingHref={listingHref}
          billingHref={billingHref}
          onPrepare={() => setPrepOpen(true)}
          onTrial={() => setTrialOpen(true)}
          onOtherJobs={onClose}
          usage={usage}
        />
        <div className="flex gap-2">
          {canEdit &&
            (status ? (
              <Button asChild variant="secondary" className="flex-1">
                <Link href={appsHref} ref={savedLinkRef}>
                  <BookmarkCheck aria-hidden /> {status === "SAVED" ? t.saved : appsCopy.status[status as keyof typeof appsCopy.status] ?? t.saved}
                </Link>
              </Button>
            ) : (
              <Button ref={saveBtnRef} variant="secondary" className="flex-1" loading={saving} onClick={() => void saveTracked()}>
                <Bookmark aria-hidden /> {t.save}
              </Button>
            ))}
          {kind !== "listing" && kind !== "ready" && (
            listingHref ? (
              <Button asChild variant="secondary" className="flex-1">
                <a href={listingHref} target="_blank" rel="noopener">
                  <ExternalLink aria-hidden /> {t.listing}
                </a>
              </Button>
            ) : loadingDetail ? (
              <Button variant="secondary" className="flex-1" loading>
                <ExternalLink aria-hidden /> {t.listing}
              </Button>
            ) : null
          )}
          {kind === "ready" && canEdit && status !== "APPLIED" && (
            <Button variant="secondary" className="flex-1" onClick={() => void markApplied()}>
              {prepCopy.markApplied}
            </Button>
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
              {canEdit && status !== "APPLIED" && kind !== "ready" && (
                <MenuItem icon={<CircleCheck />} onSelect={() => void markApplied()}>
                  {prepCopy.markApplied}
                </MenuItem>
              )}
            </MenuContent>
          </Menu>
        </div>
      </SheetFooter>

      {paid && prep && prep.paid && (
        <PrepDialog
          open={prepOpen}
          onOpenChange={setPrepOpen}
          c={prepCopy}
          jobRef={job.slug}
          versions={prep.versions}
          onDone={() => void reload()}
        />
      )}
      {!paid && trialAvailable && <TrialDialog open={trialOpen} onOpenChange={setTrialOpen} t={t.trial} errors={trialErrors} />}
    </>
  );
}

/** The footer's one primary action and its caption (`primaryState`). */
function Primary({
  kind,
  t,
  prepCopy,
  quotaText,
  listingHref,
  billingHref,
  onPrepare,
  onTrial,
  onOtherJobs,
  usage,
}: {
  kind: ReturnType<typeof primaryState>;
  t: C["v2"]["panel"];
  prepCopy: PrepC;
  quotaText: string;
  listingHref: string | null;
  billingHref: string;
  onPrepare: () => void;
  onTrial: () => void;
  onOtherJobs: () => void;
  usage: { left: number; limit: number; trial: boolean } | undefined;
}) {
  const icon = <Sparkles aria-hidden />;
  switch (kind) {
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
      // Keeps the footer's height while the preparation state loads (no jump when the button arrives).
      return <div className="h-12" aria-hidden />;
    case "prepare":
    case "check":
    case "retry":
      return (
        <div className="flex flex-col gap-1.5">
          <Button size="lg" block onClick={onPrepare}>
            {icon} {prepCopy.cta}
          </Button>
          <p className="v2-caption num text-center">{kind === "check" ? `${prepCopy.checkFirst} · ${quotaText}` : kind === "retry" ? t.failed : quotaText}</p>
        </div>
      );
    case "running":
      return (
        // QA M1: one message only; the preparation section says what happens (role=status there).
        <Button size="lg" block loading loadingLabel={t.running}>
          {icon} {t.running}
        </Button>
      );
    case "ready":
      return listingHref ? (
        <div className="flex flex-col gap-1.5">
          <Button asChild size="lg" block>
            <a href={listingHref} target="_blank" rel="noopener">
              <ExternalLink aria-hidden /> {t.applyListing}
            </a>
          </Button>
          <p className="v2-caption text-center">{t.readyCaption}</p>
        </div>
      ) : (
        <Button size="lg" block loading>
          <ExternalLink aria-hidden /> {t.applyListing}
        </Button>
      );
    case "no":
      return (
        <Button size="lg" block disabledReason={prepCopy.notEligible}>
          {icon} {prepCopy.cta}
        </Button>
      );
    case "quota":
      return (
        <Button size="lg" block disabledReason={(usage?.trial ? prepCopy.noneTrial : prepCopy.none).replace("{limit}", String(usage?.limit ?? 10))}>
          {icon} {prepCopy.cta}
        </Button>
      );
    case "trial":
      return (
        <Button size="lg" block onClick={onTrial}>
          {icon} {t.trialCta}
        </Button>
      );
    case "pro":
      return (
        <div className="flex flex-col gap-1.5">
          <Button asChild size="lg" block>
            <Link href={billingHref}>
              {icon} {t.seePro}
            </Link>
          </Button>
          <p className="v2-caption text-center">{prepCopy.locked.body}</p>
        </div>
      );
    case "listing":
      return listingHref ? (
        <Button asChild size="lg" block>
          <a href={listingHref} target="_blank" rel="noopener">
            <ExternalLink aria-hidden /> {t.applyListing}
          </a>
        </Button>
      ) : (
        <Button size="lg" block loading>
          <ExternalLink aria-hidden /> {t.applyListing}
        </Button>
      );
  }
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
function PrepResult({ c, t, prep, cvBase }: { c: PrepC; t: C["v2"]["panel"]; prep: PrepRow; cvBase: string }) {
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
  const text = tab === "cv" ? (prep.cvText ?? "") : (prep.message ?? "");
  return (
    <div className="flex flex-col gap-3">
      <Segmented
        ariaLabel={t.prepTitle}
        value={tab}
        onChange={setTab}
        size="sm"
        options={[
          { value: "message", label: c.messageTab },
          { value: "cv", label: c.cvTab },
        ]}
      />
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
        {tab === "cv" && prep.versionId && (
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
