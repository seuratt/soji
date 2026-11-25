"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, Download, ExternalLink, FileText, Languages, LayoutTemplate, ListChecks, Loader2, MoreHorizontal, Pencil, Plus, Sparkles, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { EmptyState, Pill } from "./states";
import { TopBanner } from "./top-banner";
import { GoalRing } from "./goal-ring";
import { analyzeVersion, createVersionFromProfile, deleteVersion, duplicateVersion, updateVersion, type CvResult } from "@/app/actions/app-cv";
import { discardAiVersion, requestCvAi, type CvAiActionError } from "@/app/actions/app-cv-ai";
import { CV_DOC_LOCALES, CV_TEMPLATES, type CvTemplate } from "@/lib/cv/cv-options";
import { CvEditor, TemplateSketch } from "./cv-editor";
import { CvCheckDialog } from "./cv-check-dialog";
import type { CV_COPY } from "@/lib/app/copy-cv";
import type { CvDoc } from "@/lib/cv/render";
import type { DocScore } from "@/lib/app/cv-score";

type C = (typeof CV_COPY)["en"];
type Source = "BASE" | "MANUAL" | "MM_WEEKLY" | "AI_REVIEW" | "AI_LANG" | "AI_JOB";
type Change = { field: string; role?: number; bullet?: number; before: string; after: string; why: string };
export type VersionRow = {
  id: string;
  label: string;
  source: Source;
  updatedAt: string;
  doc: CvDoc;
  locale: string;
  template: string;
  score: number | null;
  parentScore: number | null;
  parentLabel: string | null;
  usedIn: number;
  job: { title: string; company: string | null } | null;
  /** The AI review may start from this version (not Market Match versions). */
  reviewable: boolean;
  /** Latest AI request made from this version, while it is in progress or after it failed. */
  ai: { status: "QUEUED" | "CLAIMED" | "FAILED"; kind: "REVIEW" | "LANGUAGE" } | null;
  /** What the AI changed (AI versions only). */
  report: { changes: Change[]; notes: string[] } | null;
  /** Saved section order (null = default). */
  sectionOrder: string[] | null;
};
export type AiState = {
  /** Paid or trial: the AI buttons are shown (switched off in the trial). */
  visible: boolean;
  /** `cv_ai_enabled` flag. */
  enabled: boolean;
  /** Fully paid: may ask. */
  can: boolean;
  trialBlocked: boolean;
  quotaLeft: number;
  consented: boolean;
};

const isAi = (s: Source) => s === "AI_REVIEW" || s === "AI_LANG";
const asTemplate = (t: string): CvTemplate => ((CV_TEMPLATES as readonly string[]).includes(t) ? (t as CvTemplate) : "classic");

/**
 * CV versions (APP-063 + spec CV IA 2026-11-12): list with score and model, filters, links to applications and Market Match,
 * the editor (wording only: roles, employers and dates stay as in the profile), and the AI review / other language
 * (fully paid plan only, 3 a week, switched off in the trial and while `cv_ai_enabled` is off).
 */
export function CvVersions({
  rows,
  c,
  canEdit,
  exportBase,
  applicationsHref,
  matchesHref,
  billingHref,
  dateFmt,
  ai,
}: {
  rows: VersionRow[];
  c: C;
  canEdit: boolean;
  exportBase: string;
  applicationsHref: string;
  matchesHref: string;
  billingHref: string;
  dateFmt: string;
  ai: AiState;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<VersionRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [checking, setChecking] = useState(false);
  const [picking, setPicking] = useState<VersionRow | null>(null);
  const [analysing, setAnalysing] = useState<VersionRow | null>(null);
  const [changes, setChanges] = useState<VersionRow | null>(null);
  const [consentFor, setConsentFor] = useState<{ id: string; kind: "REVIEW" | "LANGUAGE"; target?: string } | null>(null);
  const [filter, setFilter] = useState<Source | "ALL">("ALL");
  const [sort, setSort] = useState<"date" | "score">("date");
  const fmt = new Intl.DateTimeFormat(dateFmt, { day: "numeric", month: "short", year: "numeric" });
  const langName = useMemo(() => {
    const names = new Intl.DisplayNames([dateFmt], { type: "language" });
    return (code: string) => {
      const n = names.of(code) ?? code;
      return n.charAt(0).toLocaleUpperCase(dateFmt) + n.slice(1);
    };
  }, [dateFmt]);

  // While a request is in progress, look again every minute (the notification also tells the person).
  const waiting = rows.some((r) => r.ai && r.ai.status !== "FAILED");
  useEffect(() => {
    if (!waiting) return;
    const t = window.setInterval(() => router.refresh(), 60_000);
    return () => window.clearInterval(t);
  }, [waiting, router]);

  const run = (p: Promise<CvResult>, ok?: string) =>
    start(async () => {
      const r = await p;
      if (r.ok) {
        if (ok) toast.success(ok);
        router.refresh();
      } else toast.error(c.errors[r.error]);
    });

  const askAi = (id: string, kind: "REVIEW" | "LANGUAGE", target?: string, consent = false) =>
    start(async () => {
      const r = await requestCvAi(id, kind, target ?? null, { consent });
      if (r.ok) {
        toast.success(c.ai.pending);
        router.refresh();
      } else if (r.error === "consent") setConsentFor({ id, kind, target });
      else toast.error(c.ai.errors[r.error as CvAiActionError]);
    });

  const shown = rows
    .filter((r) => filter === "ALL" || r.source === filter)
    .sort((a, b) => (sort === "score" ? (b.score ?? -1) - (a.score ?? -1) : b.updatedAt.localeCompare(a.updatedAt)));
  const sourcesPresent = (["BASE", "MANUAL", "MM_WEEKLY", "AI_REVIEW", "AI_LANG", "AI_JOB"] as const).filter((s) => rows.some((r) => r.source === s));
  const atLimit = rows.length >= 20;

  return (
    <div className="flex flex-col gap-4">
      {!canEdit && <TopBanner tone="warning">{c.readOnly}</TopBanner>}
      {canEdit && ai.trialBlocked && (
        <TopBanner
          tone="info"
          action={
            <Button size="sm" variant="outline" asChild>
              <a href={billingHref}>{c.ai.seePlan}</a>
            </Button>
          }
        >
          {c.ai.trialBanner}
        </TopBanner>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="text-muted-foreground">{c.intro}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setChecking(true)}>
            <ListChecks /> {c.check.open}
          </Button>
          {canEdit && (
            <Button disabled={pending || atLimit} onClick={() => setCreating(true)} className="bg-brand-button text-white hover:bg-brand-button/90">
              <Plus /> {c.create}
            </Button>
          )}
        </div>
      </div>
      {canEdit && atLimit && <p className="text-sm text-muted-foreground">{c.filters.limit}</p>}

      {rows.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label={c.filters.label} value={filter} onChange={(e) => setFilter(e.target.value as Source | "ALL")} className="h-10 rounded-md border bg-card px-2 text-sm">
            <option value="ALL">{c.filters.all}</option>
            {sourcesPresent.map((s) => (
              <option key={s} value={s}>
                {c.source[s]}
              </option>
            ))}
          </select>
          <select aria-label={c.filters.sort} value={sort} onChange={(e) => setSort(e.target.value as "date" | "score")} className="h-10 rounded-md border bg-card px-2 text-sm">
            <option value="date">{c.filters.byDate}</option>
            <option value="score">{c.filters.byScore}</option>
          </select>
          {ai.visible && ai.can && ai.enabled && (
            <span className="ml-auto text-xs text-muted-foreground" aria-live="polite">
              {ai.quotaLeft > 0 ? c.ai.quota.replace("{left}", String(ai.quotaLeft)) : c.ai.quotaOut}
            </span>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState icon={<FileText />} title={c.empty.title} body={c.empty.body} />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((v) => (
            <VersionCard
              key={v.id}
              v={v}
              c={c}
              ai={ai}
              canEdit={canEdit}
              pending={pending}
              fmt={fmt}
              langName={langName}
              exportBase={exportBase}
              applicationsHref={applicationsHref}
              matchesHref={matchesHref}
              billingHref={billingHref}
              onEdit={() => setEditing(v)}
              onTemplate={() => setPicking(v)}
              onAnalyse={() => setAnalysing(v)}
              onChanges={() => setChanges(v)}
              onDuplicate={() => run(duplicateVersion(v.id), c.saved)}
              onDelete={() => window.confirm(c.removeConfirm) && run(deleteVersion(v.id))}
              onAi={(kind, target) => askAi(v.id, kind, target)}
            />
          ))}
        </ul>
      )}

      {editing && (
        <CvEditor
          key={editing.id}
          v={editing}
          c={c}
          pending={pending}
          onClose={() => setEditing(null)}
          onSave={(x) => {
            run(updateVersion(editing.id, x), c.saved);
            setEditing(null);
          }}
        />
      )}
      {creating && (
        <NewVersionDialog
          c={c}
          pending={pending}
          langName={langName}
          onClose={() => setCreating(false)}
          onCreate={(name, lang) => {
            setCreating(false);
            run(createVersionFromProfile(name, lang), c.saved);
          }}
        />
      )}
      {checking && <CvCheckDialog c={c} versions={rows.map((r) => ({ id: r.id, label: r.label }))} onClose={() => setChecking(false)} />}
      {picking && (
        <TemplateDialog
          v={picking}
          c={c}
          canEdit={canEdit}
          pending={pending}
          exportBase={exportBase}
          onClose={() => setPicking(null)}
          onUse={(t) => {
            run(updateVersion(picking.id, { template: t }), c.saved);
            setPicking(null);
          }}
        />
      )}
      {analysing && <AnalysisSheet key={analysing.id} v={analysing} c={c} onClose={() => setAnalysing(null)} />}
      {changes && (
        <ChangesSheet
          v={changes}
          c={c}
          canEdit={canEdit}
          pending={pending}
          onClose={() => setChanges(null)}
          onEdit={() => {
            setEditing(changes);
            setChanges(null);
          }}
          onDiscard={() =>
            window.confirm(c.ai.changes.discardConfirm) &&
            start(async () => {
              const r = await discardAiVersion(changes.id);
              if (r.ok) {
                setChanges(null);
                router.refresh();
              } else toast.error(c.errors.not_found);
            })
          }
        />
      )}
      <Dialog open={!!consentFor} onOpenChange={(o) => !o && setConsentFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{c.ai.consent.title}</DialogTitle>
            <DialogDescription>{c.ai.consent.body}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConsentFor(null)}>
              {c.ai.consent.cancel}
            </Button>
            <Button
              className="bg-brand-button text-white hover:bg-brand-button/90"
              disabled={pending}
              onClick={() => {
                const x = consentFor!;
                setConsentFor(null);
                askAi(x.id, x.kind, x.target, true);
              }}
            >
              {c.ai.consent.ok}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function VersionCard({
  v,
  c,
  ai,
  canEdit,
  pending,
  fmt,
  langName,
  exportBase,
  applicationsHref,
  matchesHref,
  billingHref,
  onEdit,
  onTemplate,
  onAnalyse,
  onChanges,
  onDuplicate,
  onDelete,
  onAi,
}: {
  v: VersionRow;
  c: C;
  ai: AiState;
  canEdit: boolean;
  pending: boolean;
  fmt: Intl.DateTimeFormat;
  langName: (code: string) => string;
  exportBase: string;
  applicationsHref: string;
  matchesHref: string;
  billingHref: string;
  onEdit: () => void;
  onTemplate: () => void;
  onAnalyse: () => void;
  onChanges: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onAi: (kind: "REVIEW" | "LANGUAGE", target?: string) => void;
}) {
  const busy = v.ai && v.ai.status !== "FAILED";
  // Why the AI buttons are off, in the order the person can do something about it.
  const blocked: string | null = !ai.visible
    ? null
    : ai.trialBlocked
      ? c.ai.trialButton
      : !ai.can
        ? c.ai.freeLocked
        : !ai.enabled
          ? c.ai.soon
          : !v.reviewable
            ? c.ai.notReviewable
            : ai.quotaLeft <= 0
              ? c.ai.quotaOut
              : null;
  const tryAi = (kind: "REVIEW" | "LANGUAGE", target?: string) => (blocked ? toast.info(blocked) : onAi(kind, target));
  const tpl = asTemplate(v.template);

  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onAnalyse}
          className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`${c.score.analyze}: ${v.score ?? c.score.none}`}
        >
          {v.score === null ? (
            <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
              <FileText className="size-5" aria-hidden />
            </span>
          ) : (
            <GoalRing percent={v.score} size={44} suffix="" label={`${c.score.label}: ${v.score}`} />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-medium leading-5">{v.label}</p>
          <p className="truncate text-xs text-muted-foreground">{v.job ? c.mm.forJob.replace("{job}", [v.job.title, v.job.company].filter(Boolean).join(" · ")) : v.doc.headline || "—"}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon" variant="ghost" className="size-9 shrink-0" aria-label={`${c.more}: ${v.label}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onAnalyse}>
              <ListChecks /> {c.score.analyze}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onTemplate}>
              <LayoutTemplate /> {c.templates.label}: {c.templates.names[tpl]}
            </DropdownMenuItem>
            {v.job && (
              <DropdownMenuItem asChild>
                <a href={matchesHref}>
                  <ExternalLink /> {c.mm.open}
                </a>
              </DropdownMenuItem>
            )}
            {canEdit && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled={pending} onClick={onDuplicate}>
                  <Copy /> {c.duplicate}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={pending} onClick={onDelete} className="text-destructive focus:text-destructive">
                  <Trash2 /> {c.remove}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Pill tone={isAi(v.source) ? "brand" : "neutral"} icon={isAi(v.source) ? <Sparkles /> : undefined}>
          {c.source[v.source]}
        </Pill>
        <Pill>{v.locale.toUpperCase()}</Pill>
        {v.score !== null && v.parentScore !== null && isAi(v.source) && v.parentScore !== v.score && (
          <span className="tabular-nums" aria-label={`${c.score.label}: ${v.parentScore} → ${v.score}`}>
            {c.score.delta.replace("{from}", String(v.parentScore)).replace("{to}", String(v.score))}
          </span>
        )}
        <span>{c.updated.replace("{date}", fmt.format(new Date(v.updatedAt)))}</span>
      </div>

      {v.usedIn > 0 && (
        <a href={`${applicationsHref}?cv=${encodeURIComponent(v.id)}`} className="text-xs text-brand underline-offset-2 hover:underline">
          {v.usedIn === 1 ? c.usedIn.one : c.usedIn.many.replace("{n}", String(v.usedIn))}
        </a>
      )}

      {isAi(v.source) && (
        <p className="flex gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          <Sparkles className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden />
          <span>{c.ai.notice}</span>
        </p>
      )}

      <div aria-live="polite">
        {busy && (
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <Loader2 className="mt-0.5 size-3.5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />
            {c.ai.pendingBody}
          </p>
        )}
        {v.ai?.status === "FAILED" && (
          <p className="flex items-start gap-2 text-xs text-warning">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {c.ai.failed}
          </p>
        )}
      </div>

      <div className="mt-auto flex flex-wrap gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="outline">
              <Download /> {c.download}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {(["pdf", "docx", "txt"] as const).map((f) => (
              <DropdownMenuItem key={f} asChild>
                <a href={`${exportBase}/${v.id}/export?format=${f}`}>{c.formats[f]}</a>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {canEdit && (
          <Button size="sm" variant="outline" onClick={onEdit}>
            <Pencil /> {c.edit}
          </Button>
        )}
        {isAi(v.source) && v.report && (
          <Button size="sm" variant="outline" onClick={onChanges}>
            <ListChecks /> {c.ai.changes.open}
          </Button>
        )}
        {canEdit && ai.visible && (
          <>
            <Button
              size="sm"
              variant="outline"
              aria-disabled={!!blocked || !!busy}
             
              disabled={pending || !!busy}
              onClick={() => tryAi("REVIEW")}
              className={cn(blocked && "opacity-60")}
            >
              {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" /> : <Sparkles />} {busy ? c.ai.pending : c.ai.improve}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="ghost" aria-disabled={!!blocked} disabled={pending || !!busy} className={cn(blocked && "opacity-60")}>
                  <Languages /> {c.ai.translate}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {blocked ? (
                  <div className="max-w-64 p-2 text-xs text-muted-foreground">
                    {blocked}
                    {ai.trialBlocked && (
                      <a href={billingHref} className="mt-2 block text-brand underline">
                        {c.ai.seePlan}
                      </a>
                    )}
                  </div>
                ) : (
                  <>
                    <DropdownMenuLabel>{c.ai.translateTo}</DropdownMenuLabel>
                    {CV_DOC_LOCALES.filter((x) => x !== v.locale).map((x) => (
                      <DropdownMenuItem key={x} onClick={() => tryAi("LANGUAGE", x)}>
                        {langName(x)}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <p className="max-w-64 px-2 py-1 text-xs text-muted-foreground">{c.ai.languagesNote}</p>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>
    </li>
  );
}

/** Five one-column models (spec §5): a small sketch of each, a real PDF preview in a new tab, and "use". */
function TemplateDialog({ v, c, canEdit, pending, exportBase, onClose, onUse }: { v: VersionRow; c: C; canEdit: boolean; pending: boolean; exportBase: string; onClose: () => void; onUse: (t: CvTemplate) => void }) {
  const current = asTemplate(v.template);
  const [sel, setSel] = useState<CvTemplate>(current);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{c.templates.choose}</DialogTitle>
          <DialogDescription>{c.templates.note}</DialogDescription>
        </DialogHeader>
        <div role="radiogroup" aria-label={c.templates.label} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {CV_TEMPLATES.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={sel === t}
              onClick={() => setSel(t)}
              className={cn("flex flex-col gap-2 rounded-xl border p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", sel === t && "border-brand ring-2 ring-brand/20")}
            >
              <TemplateSketch t={t} />
              <span className="flex items-center gap-1.5 text-sm font-medium">
                {c.templates.names[t]}
                {t === current && <Pill tone="brand">{c.templates.current}</Pill>}
              </span>
              <span className="text-xs text-muted-foreground">{c.templates.hints[t]}</span>
            </button>
          ))}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" asChild>
            <a href={`${exportBase}/${v.id}/export?format=pdf&template=${sel}&inline=1`} target="_blank" rel="noreferrer">
              <ExternalLink /> {c.templates.preview}
            </a>
          </Button>
          {canEdit && (
            <Button className="bg-brand-button text-white hover:bg-brand-button/90" disabled={pending || sel === current} onClick={() => onUse(sel)}>
              {c.templates.use}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** "Analyse this version" (spec §6.3, §10.3): the rule engine on this version's text, no AI, no monthly counter. */
function AnalysisSheet({ v, c, onClose }: { v: VersionRow; c: C; onClose: () => void }) {
  const [res, setRes] = useState<DocScore | null | "error">(null);
  useEffect(() => {
    let alive = true;
    analyzeVersion(v.id)
      .then((r) => alive && setRes(r.ok ? r : "error"))
      .catch(() => alive && setRes("error"));
    return () => {
      alive = false;
    };
  }, [v.id]);
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>{c.score.title}</SheetTitle>
          <SheetDescription>{v.label}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-5 p-4" aria-live="polite" aria-busy={res === null}>
          {res === null && <Loader2 className="size-5 animate-spin text-muted-foreground motion-reduce:animate-none" aria-label="…" />}
          {res === "error" && <p className="text-sm text-destructive">{c.score.error}</p>}
          {res && res !== "error" && (
            <>
              {res.insufficient && <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">{c.score.thin}</p>}
              <div className="flex items-center gap-4">
                {res.score !== null ? (
                  <GoalRing percent={res.score} size={64} suffix="" label={`${c.score.label}: ${res.score}`} />
                ) : (
                  <span className="grid size-16 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground" aria-label={c.score.none}>
                    —
                  </span>
                )}
                <ul className="grid flex-1 grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  {res.categories.map((k) => (
                    <li key={k.key} className="flex justify-between gap-2">
                      <span className="text-muted-foreground">{c.score.categories[k.key as keyof C["score"]["categories"]] ?? k.key}</span>
                      <span className="tabular-nums">
                        {k.score}/{k.max}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <section>
                <h3 className="mb-2 text-sm font-semibold">{c.score.improve}</h3>
                {res.findings.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{c.score.empty}</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {res.findings.map((f) => (
                      <li key={f.id} className="rounded-lg border p-3">
                        <p className="flex items-center gap-2 text-sm font-medium">
                          <Pill tone={f.severity === "critical" ? "danger" : f.severity === "warning" ? "warning" : "info"}>{f.severity === "critical" ? "!" : f.severity === "warning" ? "•" : "i"}</Pill>
                          {f.title}
                        </p>
                        {f.why && <p className="mt-1 text-xs text-muted-foreground">{f.why}</p>}
                        {f.fix && <p className="mt-1 text-xs">{f.fix}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** "What the AI changed" (spec §7.5): before/after with the reason, tips, and keep / discard / edit. */
function ChangesSheet({ v, c, canEdit, pending, onClose, onEdit, onDiscard }: { v: VersionRow; c: C; canEdit: boolean; pending: boolean; onClose: () => void; onEdit: () => void; onDiscard: () => void }) {
  const list = v.report?.changes ?? [];
  const notes = v.report?.notes ?? [];
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader className="border-b">
          <SheetTitle>{c.ai.changes.title}</SheetTitle>
          <SheetDescription>{v.parentLabel ? `${v.parentLabel} → ${v.label}` : v.label}</SheetDescription>
          {v.score !== null && v.parentScore !== null && (
            <p className="text-sm tabular-nums">
              {c.score.label}: {c.score.delta.replace("{from}", String(v.parentScore)).replace("{to}", String(v.score))}
            </p>
          )}
        </SheetHeader>
        <div className="flex flex-col gap-5 p-4">
          <p className="flex gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
            <Sparkles className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden />
            {c.ai.notice}
          </p>
          {list.length === 0 ? (
            <p className="text-sm text-muted-foreground">{c.ai.changes.empty}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {list.map((x, i) => (
                <li key={i} className="rounded-lg border p-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{c.ai.changes.before}</p>
                      <p className="text-sm text-muted-foreground line-through decoration-muted-foreground/40">{x.before || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{c.ai.changes.after}</p>
                      <p className="text-sm">{x.after || "—"}</p>
                    </div>
                  </div>
                  {x.why && <p className="mt-2 text-xs text-muted-foreground">{x.why}</p>}
                </li>
              ))}
            </ul>
          )}
          {notes.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-semibold">{c.ai.changes.notes}</h3>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </section>
          )}
          <div className="flex flex-wrap gap-2 border-t pt-4">
            <Button className="bg-brand-button text-white hover:bg-brand-button/90" onClick={onClose}>
              {c.ai.changes.keep}
            </Button>
            {canEdit && (
              <>
                <Button variant="outline" onClick={onEdit}>
                  <Pencil /> {c.ai.changes.edit}
                </Button>
                <Button variant="ghost" className="ml-auto text-destructive hover:text-destructive" disabled={pending} onClick={onDiscard}>
                  <Trash2 /> {c.ai.changes.discard}
                </Button>
              </>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** "New version" (spec 2026-11-12 §1): name + the CV's own language, English by default (remote jobs). */
function NewVersionDialog({ c, pending, langName, onClose, onCreate }: { c: C; pending: boolean; langName: (code: string) => string; onClose: () => void; onCreate: (name: string, lang: string) => void }) {
  const [name, setName] = useState("");
  const [lang, setLang] = useState("en");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{c.newVersion.title}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="nv-name">{c.newVersion.name}</Label>
            <Input id="nv-name" value={name} maxLength={80} placeholder={c.newVersion.namePh} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="nv-lang">{c.newVersion.language}</Label>
            <select id="nv-lang" value={lang} onChange={(e) => setLang(e.target.value)} className="h-10 rounded-md border bg-card px-2 text-sm">
              {CV_DOC_LOCALES.map((x) => (
                <option key={x} value={x}>
                  {langName(x)}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">{c.newVersion.note}</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {c.newVersion.cancel}
          </Button>
          <Button className="bg-brand-button text-white hover:bg-brand-button/90" disabled={pending} onClick={() => onCreate(name, lang)}>
            {c.newVersion.create}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
