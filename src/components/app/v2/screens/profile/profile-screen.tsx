"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { FileUp, Lock, Pencil, ScanSearch, Sparkles, UserRoundCheck } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Panel } from "@/components/app/v2/ui/panel";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Button } from "@/components/app/v2/ui/button";
import { ProgressRing } from "@/components/app/v2/ui/progress-ring";
import { useUrlLayer } from "@/components/app/v2/hooks/use-url-layer";
import { useUpgrade } from "@/components/app/v2/trial/trial-dialog";
import { initials } from "@/components/app/v2/shell/app-shell-v2";
import { appLocale } from "@/lib/app/copy";
import { PROFILE_COPY } from "@/lib/app/copy-profile";
import { CVCHECK_COPY } from "@/lib/app/copy-cvcheck";
import { PROFILE_V2_COPY } from "@/lib/app/copy-profile-v2";
import { EDITOR_SECTIONS, nextProfileStep, type EditorSection, type ProfileData } from "@/lib/app/profile-v2";
import { ProfileEditorSheet } from "./profile-editor-sheet";
import { CvCheckDialog, type CheckCut } from "./cv-check-dialog";
import { ImportCvDialog, type ImportAnswers } from "./import-cv-dialog";
import { CvList, type CvListProps } from "./cv-list";
import { cvCopyFor } from "@/lib/app/copy-cv";

export type ProfileScreenProps = {
  data: ProfileData;
  percent: number;
  /** `profile:edit` (paid plans): the full profile; otherwise preferences and eligibility basics (server rule). */
  paid: boolean;
  /** Onda B "cvcheck" moment on the free plan (null = every problem shown). */
  checkCut?: CheckCut | null;
  name: string;
  email: string;
  roles: { slug: string; label: string }[];
  fields: { slug: string; label: string }[];
  countries: { code: string; name: string }[];
  languages: { code: string; name: string }[];
  cvChecksLeft: number | "unlimited";
  hasProfileCv: boolean;
  /** Pro+ (or a review credit): the human review page; null hides the row. */
  humanReviewHref: string | null;
  /** Os teus CVs (`#cvs`, APP-530): the versions, AI state and links; the editor is CvEditorV2 (APP-532 D). */
  cvs: Omit<CvListProps, "c" | "locale">;
  /** `?check=1` (old /cv-check route, Hoje "Faz o CV check grátis"): open the CV check once. */
  openCheck: boolean;
  /** APP-544: the wizard answers (goal, start, experience, equipment) as texts, and where to review them. */
  wizard?: { groups: { title: string; href: string; rows: { label: string; value: string | null }[] }[]; reviewLabel: string; experience: string | null; none: string; /** APP-550: ESCO attribution when ESCO data is shown. */ escoNote?: string | null; /** V9 QA M1: the person's profession, shown first in the header. */ profession?: string | null };
  /** YYYY-MM in the account's time zone (experience can't start after it). */
  currentMonth: string;
  /** Pedro 16/12: the answers the import's quick questions ask about (only the empty ones are asked). */
  importAnswers?: ImportAnswers;
};

/**
 * Perfil v2 (APP-529, PLANO_REDESIGN_UX_UI.md §6 Perfil, prototype Perfil): one destination for the profile and the CV
 * tools. Header without a frame (64 px avatar, name, role · country · languages, "Editar perfil"); completeness as an
 * action (the heaviest missing step, opening the editor on that field); "O que procuras" as a read-only Panel; CV
 * check; Revisão humana for Pro+; "Os teus CVs" (`#cvs`, APP-530: the list of versions, `cv-list.tsx`). No primary on the page: the
 * editor's "Guardar alterações" and the CV check's "Verificar" are the primaries of their own layers. Free plan: the
 * only invitation to Pro is one invite row (useUpgrade), never a filled button.
 */
export function ProfileScreen(p: ProfileScreenProps) {
  const { locale } = useParams<{ locale: string }>();
  const l = appLocale(locale);
  const c = PROFILE_V2_COPY[l];
  const pc = PROFILE_COPY[l];
  const k = CVCHECK_COPY[l];
  const upgrade = useUpgrade();
  const editor = useUrlLayer("edit", { shallow: true });
  const [focusId, setFocusId] = React.useState<string | null>(null);
  const [checkOpen, setCheckOpen] = React.useState(p.openCheck);
  const [importOpen, setImportOpen] = React.useState(false);
  // The count from the last check run here wins until the refreshed page brings the same number from the server.
  const [ranLeft, setLeft] = React.useState<number | "unlimited" | null>(null);
  const left = ranLeft ?? p.cvChecksLeft;

  // `?check=1` opens the CV check once: drop the parameter so a reload (or a later router.refresh) does not reopen it.
  // Deferred: Next's router initialises its history entry after the page's effects, and would put the old URL back.
  React.useEffect(() => {
    if (!p.openCheck) return;
    const t = window.setTimeout(() => {
      const url = new URL(window.location.href);
      if (!url.searchParams.has("check")) return;
      url.searchParams.delete("check");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }, 0);
    return () => window.clearTimeout(t);
  }, [p.openCheck]);

  const openEditor = (section?: EditorSection, field?: string) => {
    setFocusId(field ?? (section ? `pf-sec-${section}` : null));
    editor.open(section ?? "all");
  };
  // A direct link (`?edit=preferences`) scrolls to that section; `?edit=all` opens at the top; anything else is ignored
  // and cleared (QA M1).
  const editValid = editor.value === "all" || (editor.value != null && (EDITOR_SECTIONS as readonly string[]).includes(editor.value));
  const linked = editValid && editor.value !== "all" ? `pf-sec-${editor.value}` : null;
  const removeEdit = editor.remove;
  const junkEdit = editor.value != null && !editValid;
  React.useEffect(() => {
    if (!junkEdit) return;
    const t = window.setTimeout(removeEdit, 0);
    return () => window.clearTimeout(t);
  }, [junkEdit, removeEdit]);
  // Layers opened by a direct link have no opener on the page: focus goes back to their trigger (QA M2).
  const editTrigger = React.useCallback(() => document.querySelector<HTMLElement>("[data-slot='v2-page-header'] .v2-ph-actions button"), []);
  const checkTrigger = React.useCallback(() => document.querySelector<HTMLElement>("[data-pf-check] .v2-row-hit"), []);

  const d = p.data;
  const country = d.eligibility.country ? (p.countries.find((x) => x.code === d.eligibility.country)?.name ?? d.eligibility.country) : "";
  // V9 QA M1: profession first, then the headline, then the first legacy role.
  const role = p.wizard?.profession?.trim() || d.about.headline.trim() || (d.preferences.targetRoles[0] ? (p.roles.find((r) => r.slug === d.preferences.targetRoles[0])?.label ?? "") : "");
  const langs = d.eligibility.languages.map((x) => x.code.toUpperCase()).join(", ");
  const metaParts = [role, country, langs, p.wizard?.experience ?? ""].filter(Boolean);
  const name = p.name.trim() || p.email.split("@")[0] || c.title;

  const next = nextProfileStep(d, p.paid);
  const stepText = next ? `${c.steps[next.step.key].missing} · ${next.locked ? c.lockedStep : c.steps[next.step.key].why}` : "";

  const roleNames = d.preferences.targetRoles.map((s) => p.roles.find((r) => r.slug === s)?.label ?? s);
  const fieldName = d.preferences.targetField ? (p.fields.find((f) => f.slug === d.preferences.targetField)?.label ?? d.preferences.targetField) : "";
  const where = [country, d.preferences.timezones.length ? c.wants.timezones.replace("{tz}", d.preferences.timezones.join(", ")) : ""].filter(Boolean).join(" · ");
  const unset = <span className="text-v2-fg-3">{c.wants.unset}</span>;
  const checkMeta = [c.check.meta, left === "unlimited" ? c.check.unlimited : left === 0 ? c.check.none : c.check.left.replace("{n}", String(left))];

  return (
    <>
      <PageHeader
        leading={
          <span className="v2-avatar v2-avatar--lg" aria-hidden="true">
            {initials(p.name, p.email)}
          </span>
        }
        title={name}
        description={metaParts.length ? metaParts.join(" · ") : c.metaEmpty}
        secondary={{ label: c.edit, icon: <Pencil />, onSelect: () => openEditor() }}
        menuLabel={c.more}
        menu={[{ label: c.importCv, icon: <FileUp />, onSelect: () => setImportOpen(true) }]}
      />

      {(next || !p.paid) && (
        <List aria-label={c.complete.replace("{n}", String(p.percent))}>
          {next &&
            (next.locked ? (
              // Only Pro steps are missing (free plan): the row says so; the one invitation is the invite row below (QA M4).
              <Row leading={<ProgressRing value={p.percent} />} title={c.complete.replace("{n}", String(p.percent))} meta={stepText} trailing={<Lock className="size-4 text-v2-fg-3" aria-hidden />} />
            ) : (
              <Row
                leading={<ProgressRing value={p.percent} />}
                title={c.complete.replace("{n}", String(p.percent))}
                meta={stepText}
                actionLabel={c.completeAction}
                chevron
                onClick={() => openEditor(next.step.section, next.step.field)}
              />
            ))}
          {!p.paid && (
            <Row
              className="v2-row--invite"
              leading={<RowIcon icon={<Sparkles />} tone="brand" />}
              title={c.invite.title}
              meta={c.invite.meta}
              actionLabel={upgrade.trialAvailable ? c.invite.trial : c.invite.plan}
              chevron
              onClick={() => upgrade.open()}
            />
          )}
        </List>
      )}

      {/* Codex provider · switch "ai_codex_consent" on → the CV-AI consent names Anthropic and OpenAI; off → production. */}
      <CvList {...p.cvs} c={cvCopyFor(l, p.cvs.ai?.codexConsent === true)} locale={l} onUpload={() => setImportOpen(true)} />

      <Section title={c.wants.title} action={<Button variant="link" aria-label={`${c.wants.edit} · ${c.wants.title}`} onClick={() => openEditor("preferences", "pf-sec-preferences")}>{c.wants.edit}</Button>}>
        {p.wizard ? (
          // APP-546 (QA I4): one view grouped like the wizard sections; older fields are merged on the server.
          <Panel>
            <div className="flex flex-col gap-4">
              {p.wizard.groups.map((g) => (
                <div key={g.title} className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <h3 className="v2-label">{g.title}</h3>
                    <Button variant="link" asChild>
                      <a href={g.href} aria-label={`${p.wizard!.reviewLabel} · ${g.title}`}>
                        {p.wizard!.reviewLabel}
                      </a>
                    </Button>
                  </div>
                  <dl className="v2-body grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-[10rem_minmax(0,1fr)] [&_dd]:mb-2 sm:[&_dd]:mb-0">
                    {g.rows.map((r) => (
                      <React.Fragment key={r.label}>
                        <dt className="v2-meta">{r.label}</dt>
                        <dd className={r.value ? undefined : "text-v2-fg-3"}>{r.value ?? p.wizard!.none}</dd>
                      </React.Fragment>
                    ))}
                  </dl>
                </div>
              ))}
              {p.wizard.escoNote ? <p className="v2-caption text-v2-fg-3">{p.wizard.escoNote}</p> : null}
            </div>
          </Panel>
        ) : (
          <Panel>
            <dl className="v2-body grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-[10rem_minmax(0,1fr)] [&_dd]:mb-2 sm:[&_dd]:mb-0">
              <dt className="v2-meta">{c.wants.roles}</dt>
              <dd>{roleNames.length ? roleNames.join(", ") : unset}</dd>
              <dt className="v2-meta">{c.wants.field}</dt>
              <dd>{fieldName || unset}</dd>
              <dt className="v2-meta">{c.wants.rate}</dt>
              <dd className="num">{d.preferences.minHourlyUsd != null ? c.wants.rateValue.replace("{n}", String(d.preferences.minHourlyUsd)) : unset}</dd>
              <dt className="v2-meta">{c.wants.hours}</dt>
              <dd className="num">{d.preferences.hoursPerWeek != null ? c.wants.hoursValue.replace("{n}", String(d.preferences.hoursPerWeek)) : unset}</dd>
              <dt className="v2-meta">{c.wants.where}</dt>
              <dd>{where || unset}</dd>
            </dl>
          </Panel>
        )}
      </Section>

      <Section title={c.check.title}>
        <List>
          <Row data-pf-check="" leading={<RowIcon icon={<ScanSearch />} />} title={c.check.row} meta={checkMeta} chevron onClick={() => setCheckOpen(true)} />
          {p.humanReviewHref && <Row leading={<RowIcon icon={<UserRoundCheck />} />} title={c.review.row} meta={c.review.meta} chevron href={p.humanReviewHref} />}
        </List>
      </Section>

      <ProfileEditorSheet
        open={editor.isOpen && editValid}
        onClose={editor.close}
        focusId={focusId ?? linked}
        fallbackFocus={editTrigger}
        currentMonth={p.currentMonth}
        data={p.data}
        paid={p.paid}
        c={c}
        pc={pc}
        roles={p.roles}
        fields={p.fields}
        countries={p.countries}
        languages={p.languages}
      />
      <CvCheckDialog open={checkOpen} onOpenChange={setCheckOpen} c={c} k={k} left={left} hasProfileCv={p.hasProfileCv} onLeft={setLeft} returnFocus={checkTrigger} cut={p.checkCut ?? null} />
      <ImportCvDialog open={importOpen} onOpenChange={setImportOpen} c={c} pc={pc} paid={p.paid} answers={p.importAnswers} />
    </>
  );
}
