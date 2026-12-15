"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { Copy, Download, Ellipsis, ExternalLink, FileText, Languages, LayoutTemplate, ListChecks, Lock, Pencil, Plus, ScrollText, Sparkles, Trash2 } from "lucide-react";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Button } from "@/components/app/v2/ui/button";
import { Chip } from "@/components/app/v2/ui/chip";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/app/v2/ui/menu";
import { AlertDialog } from "@/components/app/v2/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/app/v2/ui/sheet";
import { Field, Input } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { ProgressRing } from "@/components/app/v2/ui/progress-ring";
import { Skeleton } from "@/components/app/v2/ui/skeleton";
import { toast } from "@/components/app/v2/ui/toast";
import { CvStudio } from "./cv-editor/cv-studio";
import { studioCopy } from "@/lib/app/copy-cv-studio";
import type { StudioState } from "@/lib/app/cv-studio";
import { useUrlLayer } from "@/components/app/v2/hooks/use-url-layer";
import { useAppWidth } from "@/components/app/v2/hooks/use-app-width";
import { fmtDate } from "@/lib/app/format";
import { intlLocale } from "@/lib/app/money";
import { CV_DOC_LOCALES, CV_TEMPLATES, type CvTemplate } from "@/lib/cv/cv-options";
import { cvAiBlock, cvDisplayLabel, isAiSource, MAX_CV_VERSIONS, type AiState, type CvAiBlock, type VersionRow } from "@/lib/app/cv-rows";
import { CV_V2_COPY, removeConsequence } from "@/lib/app/copy-cv-v2";
import { analyzeVersion, checkCvDraft, createVersionFromProfile, deleteVersion, duplicateVersion, updateVersion, type CvResult } from "@/app/actions/app-cv";
import { discardAiVersion, requestCvAi, type CvAiActionError } from "@/app/actions/app-cv-ai";
import type { CV_COPY } from "@/lib/app/copy-cv";
import type { DocScore } from "@/lib/app/cv-score";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";
import { AiCostDialog, clearCvDrafts, draftKey, CreateCvSheet, CreatedReady, CreatingBanner, CvAiReview, CvStartChoices, type CreatePrefill, type CreateStep } from "./cv-ai-parts";
import { AI_UI_COPY, costLine } from "@/lib/app/copy-ai-ui";
import { jobPrepCopyFor, redactedLine } from "@/lib/app/copy-jobprep";
const uiLocaleOf = (ui: (typeof AI_UI_COPY)["en"]) => (ui === AI_UI_COPY.pt ? "pt" : ui === AI_UI_COPY.es ? "es" : "en");

type C = (typeof CV_COPY)["en"];
type V = (typeof CV_V2_COPY)["en"];

export type CvListProps = {
  /** `cvVersions:view`: false on the free plan (one locked row, no list). */
  viewable: boolean;
  /** `cvVersions:edit`: false read-only (downgraded): download and analyse only. */
  canEdit: boolean;
  rows: VersionRow[];
  ai: AiState;
  locale: "en" | "pt" | "es";
  timeZone: string;
  /** `/app/cv` (export routes live under it: `${exportBase}/${id}/export?format=pdf`). */
  exportBase: string;
  jobsHref: string;
  billingHref: string;
  /** Name and e-mail printed at the top of the CV (preview, text, PDF). */
  contact: { name?: string; email?: string };
  c: C;
  /** APP-558 (A5): "Carregar CV" opens the page's upload (Perfil › Importar do CV). */
  onUpload?: () => void;
  /** APP-558 (A5): what "Criar o meu CV" starts with (from the profile and the wizard). */
  createPrefill?: CreatePrefill | null;
  /** QA I4: the account the local "Criar o meu CV" draft belongs to. */
  accountKey: string;
};

const asTemplate = (t: string): CvTemplate => ((CV_TEMPLATES as readonly string[]).includes(t) ? (t as CvTemplate) : "classic");
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

/**
 * Where focus goes when a layer opened from a row closes: that row's ⋯ (layers opened from a menu item have no opener
 * left), else its title, else the section's "Nova versão" / first focusable control. Deferred so it runs after the
 * layer's own focus return (which falls back to <main> when the menu item is gone).
 */
const refocus = (id: string | null) => {
  const target = () => {
    const row = id ? document.querySelector(`[data-cv-id="${CSS.escape(id)}"]`) : null;
    return (
      row?.querySelector<HTMLElement>(".v2-row-hover button") ??
      row?.querySelector<HTMLElement>(".v2-row-hit") ??
      document.querySelector<HTMLElement>("#cvs .v2-section-action button, #cvs .v2-row-hit, #cvs .v2-empty button")
    );
  };
  // After the v2 layer's own return (≈ immediate), then again while focus sits on <body>/<main> for up to two seconds: a
  // v1 modal's exit animation (the bridged editor) or Radix's return to a menu item that is gone can land later.
  const lost = () => {
    const a = document.activeElement;
    return !a || a === document.body || a.matches("main, .v2-main");
  };
  window.setTimeout(() => target()?.focus(), 60);
  for (let ms = 140; ms <= 2000; ms += 80) window.setTimeout(() => lost() && target()?.focus(), ms);
};

/** CV export: a file download from a route handler, through a temporary link (no navigation). */
const download = (href: string) => {
  const a = document.createElement("a");
  a.href = href;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
};

/**
 * Perfil › Os teus CVs (APP-530, PLANO_REDESIGN_UX_UI.md §6 Perfil, prototype "⋯ → Apagar CV"). One row per version:
 * icon (sparkles for AI versions), name, meta (language · job or headline · updated · used in N applications), score
 * and one visible action ("Descarregar", PDF); everything else in ⋯ (Editar, Melhorar com IA, Traduzir com IA, O que a
 * IA mudou, Analisar, Modelo, Word, texto, Duplicar, Apagar CV). Deleting a whole CV is one of the three AlertDialog
 * cases (no Desfazer), with the real consequence. AI actions are never greyed out: selecting one that can't run says why
 * (trial → "Ver plano"). The editor is CvEditorV2 (APP-532 D), a wide Sheet with the v2 "Sair sem guardar?".
 */
export function CvList(props: CvListProps) {
  const router = useRouter();
  const nav = useNavigate();
  const c = props.c;
  const t = CV_V2_COPY[props.locale];
  // "Market Match · …" names (weekly service) read "Preparado com IA · …" in v2.
  // Rows removed here before the refreshed page arrives (delete: focus moves at once, QA I2).
  const [gone, setGone] = React.useState<ReadonlySet<string>>(() => new Set());
  const p = React.useMemo(
    () => ({
      ...props,
      rows: props.rows
        .filter((r) => !gone.has(r.id))
        .map((r) => ({ ...r, label: cvDisplayLabel(r.label, t.source.MM_WEEKLY), parentLabel: r.parentLabel && cvDisplayLabel(r.parentLabel, t.source.MM_WEEKLY) })),
    }),
    [props, t, gone],
  );
  const narrow = useAppWidth() === "narrow";
  const [pending, start] = React.useTransition();
  // The editor lives in the URL (`?cv=<id>`, QA I1): the browser back button closes it like the other layers. Unsaved
  // changes are kept per version (same approach as the Perfil editor, APP-529) and come back when it reopens.
  const editor = useUrlLayer("cv", { shallow: true });
  const editing = editor.value ? (p.rows.find((r) => r.id === editor.value) ?? null) : null;
  const [drafts, setDrafts] = React.useState<ReadonlyMap<string, StudioState>>(() => new Map());
  const setDraft = React.useCallback((id: string, x: StudioState | null) => {
    setDrafts((m) => {
      if (!x && !m.has(id)) return m;
      const n = new Map(m);
      if (x) n.set(id, x);
      else n.delete(id);
      return n;
    });
  }, []);
  const removeEditor = editor.remove;
  const junkEditor = editor.value != null && editing === null && p.viewable && !props.rows.some((r) => r.id === editor.value);
  React.useEffect(() => {
    if (!junkEditor) return;
    const id = window.setTimeout(removeEditor, 0);
    return () => window.clearTimeout(id);
  }, [junkEditor, removeEditor]);
  // Closed by the back button (or any navigation that dropped ?cv=): focus goes back to that row.
  const lastEditing = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (lastEditing.current && !editor.value) refocus(lastEditing.current);
    lastEditing.current = editor.value ?? null;
  }, [editor.value]);
  // Reload or tab close with unsaved changes asks first.
  const dirtyEditor = !!editing && drafts.has(editing.id);
  React.useEffect(() => {
    if (!dirtyEditor) return;
    const guard = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirtyEditor]);
  const openEditor = (v: VersionRow) => {
    if (drafts.has(v.id)) toast(t.draftBack);
    editor.open(v.id);
  };
  const [leaving, setLeaving] = React.useState<(() => void) | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [removing, setRemoving] = React.useState<VersionRow | null>(null);
  const [discarding, setDiscarding] = React.useState<VersionRow | null>(null);
  const [picking, setPicking] = React.useState<VersionRow | null>(null);
  const [analysing, setAnalysing] = React.useState<VersionRow | null>(null);
  const [changes, setChanges] = React.useState<VersionRow | null>(null);
  const [translating, setTranslating] = React.useState<VersionRow | null>(null);
  const [consentFor, setConsentFor] = React.useState<{ id: string; kind: "REVIEW" | "LANGUAGE"; target?: string } | null>(null);
  const removed = React.useRef<string | null>(null);
  // APP-558 · AI UI: "Criar o meu CV", the cost said before "Melhorar", the pool line.
  const ui = AI_UI_COPY[p.locale];
  const [createOpen, setCreateOpen] = React.useState(false);
  const [createStep, setCreateStep] = React.useState<CreateStep>("role");
  const [improving, setImproving] = React.useState<VersionRow | null>(null);
  const pool = { left: p.ai.quotaLeft, limit: p.ai.quotaLimit, trial: !!p.ai.trial };
  const cost = costLine(ui.cost, pool, !!p.ai.paused);
  const usable = p.ai.can && p.ai.enabled && p.ai.quotaLeft > 0 && !p.ai.paused;
  // From the Candidatar dialog without a CV: `?cv-start=create|upload` opens the matching way in (once).
  // QA I4: drafts of another account on this device go (account switch); this account's stays.
  React.useEffect(() => clearCvDrafts(draftKey(props.accountKey)), [props.accountKey]);
  // A ref, so a new onUpload function on each parent render does not re-run (and cancel) the one-time start below.
  const uploadRef = React.useRef(props.onUpload);
  React.useEffect(() => {
    uploadRef.current = props.onUpload;
  });
  React.useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const start = q.get("cv-start");
    if (!start) return;
    // The parameter leaves the URL inside the timer, so a cancelled first run (React strict mode) still opens it once.
    const id = window.setTimeout(() => {
      q.delete("cv-start");
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${q.size ? `?${q}` : ""}${window.location.hash}`);
      if (start === "create") setCreateOpen(true);
      else if (start === "upload") uploadRef.current?.();
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  const newestCreated = p.rows.find((r) => r.createdFresh) ?? null;

  const langName = React.useMemo(() => {
    const names = new Intl.DisplayNames([intlLocale(p.locale)], { type: "language" });
    return (code: string) => {
      const n = names.of(code) ?? code;
      return n.charAt(0).toLocaleUpperCase(intlLocale(p.locale)) + n.slice(1);
    };
  }, [p.locale]);

  // While an AI request is in progress, look again every minute (the notification also tells the person).
  const waiting = p.rows.some((r) => r.ai && r.ai.status !== "FAILED");
  React.useEffect(() => {
    if (!waiting) return;
    const id = window.setInterval(() => router.refresh(), 60_000);
    return () => window.clearInterval(id);
  }, [waiting, router]);

  const run = (job: Promise<CvResult>, ok?: string) =>
    start(async () => {
      const r = await job.catch(() => null);
      if (r?.ok) {
        if (ok) toast.success(ok);
        router.refresh();
      } else toast.error(r ? c.errors[r.error] : c.errors.invalid);
    });

  // R4-M1 · agreeing sends the version of the consent text the dialog showed (same server render as `c`); a refusal
  // (the text changed meanwhile) reloads the page data so the dialog shows the new text.
  const askAi = (id: string, kind: "REVIEW" | "LANGUAGE", target?: string, consent = false) =>
    start(async () => {
      const r = await requestCvAi(id, kind, target ?? null, { consentVersion: consent ? (p.ai.consentVersion ?? null) : null }).catch(() => null);
      // v3 dock and rings: look at the AI queue now, not at the next poll.
      if (r && "ok" in r && r.ok) window.dispatchEvent(new Event("soji:ai-started"));
      if (!r) return void toast.error(c.ai.errors.rate_limited);
      if (r.ok) {
        toast.success(c.ai.pending);
        router.refresh();
      } else if (r.error === "consent") {
        if (consent) router.refresh();
        setConsentFor({ id, kind, target });
      }
      else toast.error(c.ai.errors[r.error as CvAiActionError]);
    });

  const blockText = (b: CvAiBlock): string =>
    ({ trial: c.ai.trialButton, free: c.ai.freeLocked, soon: c.ai.soon, not_reviewable: c.ai.notReviewable, quota: c.ai.quotaOut, busy: t.block.busy })[b];
  /** Runs an AI action, or explains why it can't (trial: with the plan page). */
  const tryAi = (v: VersionRow, go: () => void) => {
    const b = cvAiBlock(p.ai, v);
    if (!b) return go();
    if (b === "trial") toast(blockText(b), { action: { label: t.seePlan, onClick: () => nav.push(p.billingHref) } });
    else toast(blockText(b));
  };

  const atLimit = p.rows.length >= MAX_CV_VERSIONS;
  const aiShown = p.canEdit && p.ai.visible;
  const quota = p.ai.visible && p.ai.can && p.ai.enabled ? (p.ai.quotaLeft > 0 ? fill(c.ai.quota, { left: p.ai.quotaLeft, limit: Math.max(p.ai.quotaLimit, p.ai.quotaLeft) }) : fill(c.ai.quotaOut, { limit: p.ai.quotaLimit })) : undefined;

  if (!p.viewable) {
    // Free plan: the page's one invitation to Pro is the invite row above (APP-529 QA M4); this row only says what exists.
    return (
      <Section id="cvs" title={t.title}>
        <List>
          <Row leading={<RowIcon icon={<FileText />} />} title={t.locked.title} meta={t.locked.meta} trailing={<Chip tone="brand" className="v2-pro-chip" icon={<Lock aria-hidden="true" />}>Pro</Chip>} />
        </List>
      </Section>
    );
  }

  const newButton = p.canEdit ? (
    <Button variant="secondary" size={narrow ? "md" : "sm"} disabled={pending} disabledReason={atLimit ? c.filters.limit : undefined} reasonPlacement="tooltip" onClick={() => setCreating(true)}>
      <Plus aria-hidden /> {t.newVersion}
    </Button>
  ) : undefined;

  return (
    <Section id="cvs" title={t.title} meta={quota} action={p.rows.length ? newButton : undefined}>
      {!p.canEdit && <p className="v2-caption mb-2.5 text-v2-fg-2">{c.readOnly}</p>}
      {p.canEdit && p.ai.trialBlocked && p.rows.length > 0 && <p className="v2-caption mb-2.5 text-v2-fg-2">{c.ai.trialBanner}</p>}
      {p.ai.creating && <CreatingBanner ui={ui} state={p.ai.creating} paused={!!p.ai.paused} onRetry={() => setCreateOpen(true)} />}
      {newestCreated && p.canEdit && <CreatedReady ui={ui} onOpen={() => openEditor(newestCreated)} flagsOpen={(newestCreated.flags ?? []).filter((f) => !f.confirmed).length} />}
      {p.rows.length === 0 ? (
        p.canEdit && !p.ai.creating ? (
          <CvStartChoices ui={ui} canEdit={p.canEdit} onUpload={() => props.onUpload?.()} onCreate={() => setCreateOpen(true)} />
        ) : (
          <List>
            <EmptyState illustration="prep" headingLevel={3} title={t.empty.title} body={t.empty.body} />
          </List>
        )
      ) : (
        <List>
          {p.rows.map((v) => (
            <CvRow
              key={v.id}
              v={v}
              c={c}
              t={t}
              locale={p.locale}
              timeZone={p.timeZone}
              canEdit={p.canEdit}
              aiShown={aiShown}
              exportBase={p.exportBase}
              jobsHref={p.jobsHref}
              pending={pending}
              narrow={narrow}
              onOpen={() => (p.canEdit ? openEditor(v) : setAnalysing(v))}
              onEdit={() => openEditor(v)}
              onImprove={() => tryAi(v, () => setImproving(v))}
              onTranslate={() => tryAi(v, () => setTranslating(v))}
              onChanges={() => setChanges(v)}
              onAnalyse={() => setAnalysing(v)}
              onTemplate={() => setPicking(v)}
              onDuplicate={() => run(duplicateVersion(v.id), c.saved)}
              onRemove={() => setRemoving(v)}
            />
          ))}
        </List>
      )}
      {p.canEdit && atLimit && <p className="v2-caption mt-2 text-v2-fg-3">{c.filters.limit}</p>}

      {editing && (
        <CvStudio
          key={editing.id}
          v={editing}
          c={c}
          s={studioCopy(p.locale)}
          locale={p.locale}
          initial={drafts.get(editing.id) ?? null}
          onDraft={(x) => setDraft(editing.id, x)}
          onClose={() => {
            setDraft(editing.id, null);
            editor.close();
          }}
          onCheck={(d) => checkCvDraft(editing.id, d)}
          onImprove={
            aiShown
              ? () =>
                  tryAi(editing, () => {
                    const v = editing;
                    setDraft(v.id, null);
                    editor.close();
                    setImproving(v);
                  })
              : undefined
          }
          onSave={async (x) => {
            // The editor shows the display name; an untouched name keeps the stored one (QA M3).
            const stored = props.rows.find((r) => r.id === editing.id)?.label;
            const input = stored !== undefined && x.label === editing.label ? { ...x, label: stored } : x;
            const r = await updateVersion(editing.id, input);
            if (!r.ok) return r; // the editor stays open and says why
            setDraft(editing.id, null);
            toast.success(c.saved);
            router.refresh();
            return { ok: true };
          }}
          onDiscardRequest={(discard) => setLeaving(() => discard)}
          fallbackContact={p.contact}
          pdfHref={`${p.exportBase}/${editing.id}/export?format=pdf`}
        />
      )}
      <AlertDialog
        open={leaving !== null}
        onOpenChange={(o) => !o && setLeaving(null)}
        title={t.leave.title}
        description={t.leave.body}
        confirmLabel={t.leave.confirm}
        cancelLabel={t.leave.cancel}
        onConfirm={() => {
          const go = leaving;
          if (editing) setDraft(editing.id, null);
          setLeaving(null);
          go?.();
        }}
      />

      <AlertDialog
        open={removing !== null}
        onOpenChange={(o) => {
          if (o || !removing) return;
          refocus(removed.current ?? removing.id);
          removed.current = null;
          setRemoving(null);
        }}
        title={removing ? fill(t.remove.title, { name: removing.label }) : ""}
        description={removing ? removeConsequence(t.remove, removing.usedIn) : ""}
        confirmLabel={t.remove.confirm}
        onConfirm={async () => {
          if (!removing) return;
          const r = await deleteVersion(removing.id).catch(() => null);
          if (!r?.ok) {
            toast.error(r ? c.errors[r.error] : c.errors.invalid);
            throw new Error("delete failed"); // keeps the dialog open to try again
          }
          // QA I2: the next row (or the previous one, or the section) is chosen before the row leaves, the row leaves at
          // once (flushSync) and focus moves there; the refreshed page then confirms the list.
          const i = p.rows.findIndex((r) => r.id === removing.id);
          removed.current = (p.rows[i + 1] ?? p.rows[i - 1])?.id ?? "";
          const id = removing.id;
          flushSync(() => setGone((g) => new Set(g).add(id)));
          refocus(removed.current);
          toast.success(t.remove.done);
          router.refresh();
        }}
      />
      <AlertDialog
        open={discarding !== null}
        onOpenChange={(o) => {
          if (o || !discarding) return;
          refocus(discarding.id);
          setDiscarding(null);
        }}
        title={t.discardAi.title}
        description={t.discardAi.body}
        confirmLabel={t.discardAi.confirm}
        onConfirm={async () => {
          if (!discarding) return;
          const r = await discardAiVersion(discarding.id).catch(() => null);
          if (!r?.ok) {
            toast.error(c.errors.not_found);
            throw new Error("discard failed");
          }
          toast.success(t.discardAi.done);
          setChanges(null);
          router.refresh();
        }}
      />

      <NewVersionDialog
        open={creating}
        onOpenChange={setCreating}
        c={c}
        note={t.newVersionNote}
        langName={langName}
        onCreate={async (name, lang) => {
          const r = await createVersionFromProfile(name, lang).catch(() => null);
          if (!r?.ok) return r ? c.errors[r.error] : c.errors.invalid;
          toast.success(t.created);
          router.refresh();
          return null;
        }}
      />
      <TemplateDialog
        v={picking}
        onOpenChange={(o) => {
          if (o || !picking) return;
          refocus(picking.id);
          setPicking(null);
        }}
        c={c}
        canEdit={p.canEdit}
        exportBase={p.exportBase}
        onUse={(tpl) => {
          if (!picking) return;
          run(updateVersion(picking.id, { template: tpl }), c.saved);
          refocus(picking.id);
          setPicking(null);
        }}
      />
      <AiCostDialog
        open={improving !== null}
        onOpenChange={(o) => {
          if (o || !improving) return;
          refocus(improving.id);
          setImproving(null);
        }}
        title={ui.cv.improve.title}
        description={improving?.label}
        body={ui.cv.improve.body}
        cost={cost}
        confirmLabel={ui.cv.improve.ok}
        cancelLabel={ui.confirm.cancel}
        disabledReason={usable ? undefined : p.ai.paused ? ui.cost.paused : ui.cost.none}
        onConfirm={() => {
          const v = improving;
          setImproving(null);
          if (v) {
            refocus(v.id);
            askAi(v.id, "REVIEW");
          }
        }}
      />
      {p.canEdit && (
        <CreateCvSheet
          open={createOpen}
          onOpenChange={setCreateOpen}
          ui={ui}
          c={c}
          prefill={props.createPrefill}
          cost={cost}
          usable={p.ai.enabled && p.ai.quotaLeft > 0 && !p.ai.paused}
          paused={!!p.ai.paused}
          consented={!!p.ai.prepConsented}
          consentVersion={p.ai.prepConsentVersion ?? null}
          consentBody={jobPrepCopyFor(p.locale, !!p.ai.codexConsent).dialog.consent}
          step={createStep}
          onStep={setCreateStep}
          accountKey={props.accountKey}
        />
      )}
      <TranslateDialog
        cost={cost}
        v={translating}
        onOpenChange={(o) => {
          if (o || !translating) return;
          refocus(translating.id);
          setTranslating(null);
        }}
        c={c}
        t={t}
        langName={langName}
        onPick={(lang) => {
          const v = translating;
          setTranslating(null);
          if (v) {
            refocus(v.id);
            askAi(v.id, "LANGUAGE", lang);
          }
        }}
      />
      <AnalysisSheet
        v={analysing}
        onOpenChange={(o) => {
          if (o || !analysing) return;
          refocus(analysing.id);
          setAnalysing(null);
        }}
        c={c}
      />
      <ChangesSheet
        v={changes}
        onOpenChange={(o) => {
          if (o || !changes) return;
          refocus(changes.id);
          setChanges(null);
        }}
        c={c}
        t={t}
        canEdit={p.canEdit}
        consented={p.ai.consented}
        consentVersion={p.ai.consentVersion ?? null}
        ui={ui}
        cost={cost}
        usable={usable}
        paused={!!p.ai.paused}
        onEdit={() => {
          const v = changes;
          setChanges(null);
          if (v) openEditor(v);
        }}
        onDiscard={() => changes && setDiscarding(changes)}
      />
      <Dialog open={consentFor !== null} onOpenChange={(o) => !o && setConsentFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{c.ai.consent.title}</DialogTitle>
            <DialogDescription>{c.ai.consent.body}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConsentFor(null)}>
              {c.ai.consent.cancel}
            </Button>
            <Button
              disabled={pending}
              onClick={() => {
                const x = consentFor;
                setConsentFor(null);
                if (x) askAi(x.id, x.kind, x.target, true);
              }}
            >
              {c.ai.consent.ok}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

function CvRow({
  v,
  c,
  t,
  locale,
  timeZone,
  canEdit,
  aiShown,
  exportBase,
  jobsHref,
  pending,
  narrow,
  onOpen,
  onEdit,
  onImprove,
  onTranslate,
  onChanges,
  onAnalyse,
  onTemplate,
  onDuplicate,
  onRemove,
}: {
  v: VersionRow;
  c: C;
  t: V;
  locale: string;
  timeZone: string;
  canEdit: boolean;
  aiShown: boolean;
  exportBase: string;
  jobsHref: string;
  pending: boolean;
  /** Phones: no "em N candidaturas" (a hidden meta item would leave its "·" behind, QA M7) and 44 px buttons (M6). */
  narrow: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onImprove: () => void;
  onTranslate: () => void;
  onChanges: () => void;
  onAnalyse: () => void;
  onTemplate: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const ai = isAiSource(v.source) || v.source === "MM_WEEKLY" || v.source === "AI_JOB";
  const busy = v.ai && v.ai.status !== "FAILED";
  const exportHref = (f: "pdf" | "docx" | "txt") => `${exportBase}/${encodeURIComponent(v.id)}/export?format=${f}`;
  const meta: React.ReactNode[] = [
    <Chip key="lang" size="sm">
      {v.locale.toUpperCase()}
    </Chip>,
    v.job ? fill(t.forJob, { job: [v.job.title, v.job.company].filter(Boolean).join(" · ") }) : t.source[v.source],
    fill(t.updated, { date: fmtDate(v.updatedAt, "list", locale, { timeZone }) }),
  ];
  if (v.usedIn > 0 && !narrow) meta.push(<span key="used">{v.usedIn === 1 ? t.usedIn.one : fill(t.usedIn.many, { n: v.usedIn })}</span>);
  if (busy) meta.push(<span key="ai">{t.status.pending}</span>);
  else if (v.ai?.status === "FAILED")
    meta.push(
      <span key="ai" className="text-v2-warn">
        {t.status.failed}
      </span>,
    );

  return (
    <Row
      data-cv-id={v.id}
      leading={<RowIcon icon={ai ? <Sparkles /> : <FileText />} tone={ai ? "brand" : "neutral"} />}
      title={v.label}
      meta={meta}
      onClick={onOpen}
      trailing={
        <span className="flex items-center gap-3">
          {v.score !== null && (
            <span className="v2-meta num v2-hide-narrow">
              <span aria-hidden>{fill(t.score, { n: v.score })}</span>
              <span className="sr-only">{fill(t.scoreSr, { n: v.score })}</span>
            </span>
          )}
          <Button variant="secondary" size={narrow ? "md" : "sm"} aria-label={fill(t.downloadFor, { name: v.label })} onClick={() => download(exportHref("pdf"))}>
            <Download aria-hidden />
            <span className="v2-hide-narrow">{t.download}</span>
          </Button>
        </span>
      }
      hoverActions={
        <Menu>
          <MenuTrigger asChild>
            <Button variant="icon" aria-label={fill(t.rowMenu, { name: v.label })}>
              <Ellipsis aria-hidden />
            </Button>
          </MenuTrigger>
          <MenuContent>
            {canEdit && (
              <MenuItem icon={<Pencil />} onSelect={onEdit}>
                {t.menu.edit}
              </MenuItem>
            )}
            {aiShown && (
              <>
                <MenuItem icon={<Sparkles />} onSelect={onImprove}>
                  {t.menu.improve}
                </MenuItem>
                <MenuItem icon={<Languages />} onSelect={onTranslate}>
                  {t.menu.translate}
                </MenuItem>
              </>
            )}
            {((isAiSource(v.source) && v.report) || v.review || (v.questions?.length ?? 0) > 0 || (v.flags?.length ?? 0) > 0) && (
              <MenuItem icon={<ScrollText />} onSelect={onChanges}>
                {t.menu.changes}
              </MenuItem>
            )}
            <MenuItem icon={<ListChecks />} onSelect={onAnalyse}>
              {t.menu.analyse}
            </MenuItem>
            <MenuItem icon={<LayoutTemplate />} onSelect={onTemplate}>
              {fill(t.menu.template, { name: c.templates.names[asTemplate(v.template)] })}
            </MenuItem>
            {v.job && (
              <MenuItem icon={<ExternalLink />} onSelect={() => (window.location.href = jobsHref)}>
                {t.menu.openJob}
              </MenuItem>
            )}
            <MenuSeparator />
            <MenuItem icon={<Download />} onSelect={() => download(exportHref("docx"))}>
              {t.menu.word}
            </MenuItem>
            <MenuItem icon={<Download />} onSelect={() => download(exportHref("txt"))}>
              {t.menu.text}
            </MenuItem>
            {canEdit && (
              <>
                <MenuItem icon={<Copy />} disabled={pending} onSelect={onDuplicate}>
                  {t.menu.duplicate}
                </MenuItem>
                <MenuSeparator />
                <MenuItem danger icon={<Trash2 />} onSelect={onRemove}>
                  {t.menu.remove}
                </MenuItem>
              </>
            )}
          </MenuContent>
        </Menu>
      }
    />
  );
}

/** "Nova versão" (spec 2026-11-12 §1): name + the CV's own language, English by default (remote jobs). */
function NewVersionDialog({
  open,
  onOpenChange,
  c,
  note,
  langName,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  c: C;
  /** The language hint, worded with the v2 action name ("Traduzir com IA", QA M5). */
  note: string;
  langName: (code: string) => string;
  /** Resolves with an error message, or null when created (the dialog closes). */
  onCreate: (name: string, lang: string) => Promise<string | null>;
}) {
  const [name, setName] = React.useState("");
  const [lang, setLang] = React.useState("en");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  // Reset when the dialog opens again (state adjusted during render, not in an effect).
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setName("");
      setLang("en");
      setError(null);
    }
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const err = await onCreate(name, lang);
    setBusy(false);
    if (err) setError(err);
    else onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent initialFocus="field">
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>{c.newVersion.title}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <Field label={c.newVersion.name} error={error ?? undefined}>
              <Input data-v2-autofocus value={name} maxLength={80} placeholder={c.newVersion.namePh} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label={c.newVersion.language} hint={note}>
              <Select value={lang} onValueChange={setLang} options={CV_DOC_LOCALES.map((x) => ({ value: x, label: langName(x) }))} />
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => onOpenChange(false)}>
              {c.newVersion.cancel}
            </Button>
            <Button type="submit" loading={busy}>
              {c.newVersion.create}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** "Traduzir com IA": which language the new version is in (the AI request itself is the existing action). */
function TranslateDialog({
  v,
  onOpenChange,
  c,
  t,
  langName,
  onPick,
  cost,
}: {
  cost: string;
  v: VersionRow | null;
  onOpenChange: (o: boolean) => void;
  c: C;
  t: V;
  langName: (code: string) => string;
  onPick: (lang: string) => void;
}) {
  const options = CV_DOC_LOCALES.filter((x) => x !== v?.locale).map((x) => ({ value: x, label: langName(x) }));
  const [lang, setLang] = React.useState("");
  const [forId, setForId] = React.useState(v?.id);
  if (v?.id !== forId) {
    setForId(v?.id);
    setLang("");
  }
  return (
    <Dialog open={v !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.translate.title}</DialogTitle>
          {v && <DialogDescription>{v.label}</DialogDescription>}
        </DialogHeader>
        <Field label={t.translate.field} hint={c.ai.languagesNote}>
          <Select value={lang} onValueChange={setLang} options={options} placeholder={c.ai.translateTo} />
        </Field>
        {/* APP-558 (A9): the cost in the shared pool, before it runs. */}
        <p className="v2-meta num">{cost}</p>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {c.ai.consent.cancel}
          </Button>
          <Button disabledReason={lang ? undefined : c.ai.translateTo} reasonPlacement="tooltip" onClick={() => lang && onPick(lang)}>
            {t.translate.submit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Five one-column templates (spec §5): pick one, preview the real PDF in a new tab, "Usar este modelo". */
function TemplateDialog({
  v,
  onOpenChange,
  c,
  canEdit,
  exportBase,
  onUse,
}: {
  v: VersionRow | null;
  onOpenChange: (o: boolean) => void;
  c: C;
  canEdit: boolean;
  exportBase: string;
  onUse: (t: CvTemplate) => void;
}) {
  const current = asTemplate(v?.template ?? "classic");
  const [sel, setSel] = React.useState<CvTemplate>(current);
  const [forId, setForId] = React.useState(v?.id);
  if (v?.id !== forId) {
    setForId(v?.id);
    setSel(current);
  }
  return (
    <Dialog open={v !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{c.templates.choose}</DialogTitle>
          <DialogDescription>{c.templates.note}</DialogDescription>
        </DialogHeader>
        <Field label={c.templates.label} hint={c.templates.hints[sel]}>
          <Select<CvTemplate>
            value={sel}
            onValueChange={setSel}
            options={CV_TEMPLATES.map((x) => ({ value: x, label: x === current ? `${c.templates.names[x]} · ${c.templates.current}` : c.templates.names[x] }))}
          />
        </Field>
        <DialogFooter>
          {v && (
            <Button variant="ghost" asChild>
              <a href={`${exportBase}/${encodeURIComponent(v.id)}/export?format=pdf&template=${sel}&inline=1`} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden /> {c.templates.preview}
              </a>
            </Button>
          )}
          {canEdit && (
            <Button disabledReason={sel === current ? c.templates.current : undefined} reasonPlacement="tooltip" onClick={() => onUse(sel)}>
              {c.templates.use}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** "Analisar esta versão" (spec §6.3): the rule findings on this version's text, no AI, no monthly counter. */
function AnalysisSheet({ v, onOpenChange, c }: { v: VersionRow | null; onOpenChange: (o: boolean) => void; c: C }) {
  const [res, setRes] = React.useState<DocScore | null | "error">(null);
  const [forId, setForId] = React.useState(v?.id);
  if (v?.id !== forId) {
    setForId(v?.id);
    setRes(null);
  }
  React.useEffect(() => {
    if (!v) return;
    let alive = true;
    analyzeVersion(v.id)
      .then((r) => alive && setRes(r.ok ? r : "error"))
      .catch(() => alive && setRes("error"));
    return () => {
      alive = false;
    };
  }, [v]);
  return (
    <Sheet open={v !== null} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{c.score.title}</SheetTitle>
          {v && <SheetDescription>{v.label}</SheetDescription>}
        </SheetHeader>
        <SheetBody>
          <div aria-live="polite" aria-busy={res === null}>
            {res === null && (
              <div className="flex flex-col gap-3">
                <Skeleton width={64} height={64} radius={32} />
                <Skeleton width="75%" height={14} />
                <Skeleton width="66%" height={14} />
              </div>
            )}
            {res === "error" && <p className="v2-body text-v2-danger">{c.score.error}</p>}
            {res && res !== "error" && (
              <div className="flex flex-col gap-6">
                {res.insufficient && <p className="v2-body text-v2-fg-2">{c.score.thin}</p>}
                <div className="flex items-center gap-4">
                  {res.score !== null ? <ProgressRing value={res.score} size="lg" label={`${c.score.label}: ${res.score}`} /> : <span className="v2-display text-v2-fg-3">—</span>}
                  <dl className="v2-meta grid flex-1 grid-cols-2 gap-x-4 gap-y-1">
                    {res.categories.map((k) => (
                      <React.Fragment key={k.key}>
                        <dt>{c.score.categories[k.key as keyof C["score"]["categories"]] ?? k.key}</dt>
                        <dd className="num text-right text-v2-fg">
                          {k.score}/{k.max}
                        </dd>
                      </React.Fragment>
                    ))}
                  </dl>
                </div>
                <section>
                  <h3 className="v2-heading mb-2.5">{c.score.improve}</h3>
                  {res.findings.length === 0 ? (
                    <p className="v2-body text-v2-fg-2">{c.score.empty}</p>
                  ) : (
                    <ul className="flex flex-col gap-4">
                      {res.findings.map((f) => (
                        <li key={f.id} className="flex gap-3">
                          <Chip size="sm" tone={f.severity === "critical" ? "no" : f.severity === "warning" ? "warn" : "neutral"}>
                            {f.severity === "critical" ? "!" : f.severity === "warning" ? "•" : "i"}
                          </Chip>
                          <div className="min-w-0">
                            <p className="v2-label">{f.title}</p>
                            {f.why && <p className="v2-meta mt-0.5">{f.why}</p>}
                            {f.fix && <p className="v2-body mt-1 text-v2-fg-2">{f.fix}</p>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            )}
          </div>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

/** "O que a IA mudou" (spec §7.5): before/after with the reason, tips, and keep / edit / discard. */
function ChangesSheet({
  v,
  onOpenChange,
  c,
  t,
  canEdit,
  consented,
  consentVersion,
  ui,
  cost,
  usable,
  paused,
  onEdit,
  onDiscard,
}: {
  v: VersionRow | null;
  onOpenChange: (o: boolean) => void;
  c: C;
  t: V;
  canEdit: boolean;
  consented: boolean;
  consentVersion: string | null;
  ui: (typeof AI_UI_COPY)["en"];
  cost: string;
  usable: boolean;
  paused: boolean;
  onEdit: () => void;
  onDiscard: () => void;
}) {
  const list = v?.report?.changes ?? [];
  const notes = v?.report?.notes ?? [];
  return (
    <Sheet open={v !== null} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{c.ai.changes.title}</SheetTitle>
          {v && <SheetDescription>{v.parentLabel ? `${v.parentLabel} → ${v.label}` : v.label}</SheetDescription>}
        </SheetHeader>
        <SheetBody>
          <div className="flex flex-col gap-6">
            {/* APP-558 (A6): per-change accept/decline + questions for real numbers (AI review / created CV). */}
            {v && (v.review || (v.questions?.length ?? 0) > 0 || (v.flags?.length ?? 0) > 0) ? <CvAiReview key={v.id} v={v} ui={ui} c={c} cost={cost} usable={usable} paused={paused} canEdit={canEdit} consented={consented} consentVersion={consentVersion} onEdit={onEdit} /> : null}
            {v && !v.review && v.score !== null && v.parentScore !== null && (
              <p className="v2-label num">
                {c.score.label}: {fill(c.score.delta, { from: v.parentScore, to: v.score })}
              </p>
            )}
            <p className="v2-meta">{c.ai.notice}</p>
            {v && redactedLine(uiLocaleOf(ui), v.report?.redactions) ? <p className="v2-meta">{redactedLine(uiLocaleOf(ui), v.report?.redactions)}</p> : null}
            {v?.review || (v?.questions?.length ?? 0) > 0 || (v?.flags?.length ?? 0) > 0 ? null : list.length === 0 ? (
              <p className="v2-body text-v2-fg-2">{c.ai.changes.empty}</p>
            ) : (
              <ul className="flex flex-col gap-5">
                {list.map((x, i) => (
                  <li key={i} className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <p className="v2-caption uppercase tracking-wide text-v2-fg-3">{c.ai.changes.before}</p>
                      <p className="v2-body text-v2-fg-3 line-through">{x.before || "—"}</p>
                    </div>
                    <div>
                      <p className="v2-caption uppercase tracking-wide text-v2-fg-3">{c.ai.changes.after}</p>
                      <p className="v2-body">{x.after || "—"}</p>
                    </div>
                    {x.why && <p className="v2-meta sm:col-span-2">{x.why}</p>}
                  </li>
                ))}
              </ul>
            )}
            {notes.length > 0 && (
              <section>
                <h3 className="v2-heading mb-2.5">{c.ai.changes.notes}</h3>
                <ul className="v2-body list-disc space-y-1 pl-5 text-v2-fg-2">
                  {notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </SheetBody>
        <SheetFooter>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => onOpenChange(false)}>{c.ai.changes.keep}</Button>
            {canEdit && (
              <>
                <Button variant="secondary" onClick={onEdit}>
                  <Pencil aria-hidden /> {c.ai.changes.edit}
                </Button>
                <Button variant="ghost" className="ml-auto" onClick={onDiscard}>
                  <Trash2 aria-hidden /> {t.discardAi.confirm}
                </Button>
              </>
            )}
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
