"use client";

import * as React from "react";
import { AiConsentSection } from "./ai-consent";
import type { CvConsentSettingsCopy } from "@/lib/app/copy-cv";
import { GameSettingsSection, type GamePrefs } from "./game-settings";
import { SettingsSearch } from "./settings-search";
import type { APPLY_V2_COPY } from "@/lib/app/copy-apply-v2";
import { useRouter } from "next/navigation";
import { Download, ExternalLink, LifeBuoy, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { Combobox } from "@/components/app/v2/ui/combobox";
import { Switch } from "@/components/app/v2/ui/switch";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { AlertDialog } from "@/components/app/v2/ui/alert-dialog";
import { toast } from "@/components/app/v2/ui/toast";
import { useUnsavedGuard } from "@/components/app/v2/hooks/use-unsaved-guard";
import { deleteMyAccount, saveSettings } from "@/app/actions/app-settings";
import { savePublicProfile } from "@/app/actions/app-public-profile";
import type { SETTINGS_COPY } from "@/lib/app/copy-settings";
import type { PUBLIC_PROFILE_COPY } from "@/lib/app/copy-public-profile";
import type { SecondaryV2Copy } from "@/lib/app/copy-secondary-v2";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";

type C = (typeof SETTINGS_COPY)["en"];
type PP = (typeof PUBLIC_PROFILE_COPY)["en"];

export type SettingsValues = { name: string; locale: string; timezone: string; reminders: boolean; weeklyMatch: boolean; newsletter: boolean; /** Onda C: activation and follow-up e-mails. */ tips?: boolean };

/** "America/Sao_Paulo" ↔ "America/Sao Paulo" (what people type and read). */
export const tzLabel = (tz: string) => tz.replace(/_/g, " ");
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/[ _]+/g, " ").toLowerCase();
/**
 * What the person typed → a time zone (APP-532 A QA M1): the full IANA id ("Europe/Lisbon", "europe lisbon") or a city
 * ("Lisbon", "sao paulo") when exactly one zone ends with it; case and accents do not matter. Ambiguous or unknown → null.
 */
export function tzFromText(text: string, zones: readonly string[]): string | null {
  const t = norm(text);
  if (!t) return null;
  const full = zones.find((z) => norm(z) === t || norm(z.replace("/", " ")) === t);
  if (full) return full;
  const city = zones.filter((z) => norm(z.split("/").pop() ?? "") === t);
  return city.length === 1 ? city[0]! : null;
}

/**
 * Definições v2 (APP-532 part A, PLANO §5.2): grouped Sections (Conta, E-mails, Perfil público, Os teus dados, Apagar
 * conta), library controls only, one primary ("Guardar", end of the account + e-mail form). Same server actions as v1.
 * Deleting the account is one of the three losses that use an AlertDialog; it keeps v1's typed e-mail confirmation.
 */
export function SettingsScreen({
  c,
  tipsCopy,
  pp,
  v,
  initial,
  email,
  timezones,
  exportHref,
  helpHref,
  basePathFor,
  proFeatures,
  publicProfile,
  aiConsent,
  cvAiConsent,
  game,
  locale,
}: {
  /** v3 settings search copy (page locale). */
  locale?: string;
  c: C;
  /** Onda C: the "tips and follow-up" e-mail switch (null while Onda C is off for this account). */
  tipsCopy?: { label: string; hint: string } | null;
  pp: PP;
  v: SecondaryV2Copy["settings"];
  initial: SettingsValues;
  email: string;
  timezones: string[];
  exportHref: string;
  helpHref: string;
  basePathFor: Record<string, string>;
  proFeatures: boolean;
  publicProfile: { initial: { on: boolean; slug: string; name: "FULL" | "INITIALS"; index: boolean }; siteBase: string } | null;
  /** APP-552 · AI consent for job preparations (paid plans, or anyone who already gave it). */
  aiConsent?: { at: string | null; t: (typeof APPLY_V2_COPY)["en"]["consent"]; locale: string } | null;
  /** R4-M2 · the CV-AI consent (review / other language), with "Retirar" and Desfazer like the job-prep one. */
  cvAiConsent?: { at: string | null; t: CvConsentSettingsCopy; locale: string } | null;
  /** APP-554 · Progresso e metas (only while the game switch is on). */
  game?: { prefs: GamePrefs; locale: string } | null;
}) {
  const router = useRouter();
  const nav = useNavigate();
  const [val, setVal] = React.useState(initial);
  const [tzText, setTzText] = React.useState(tzLabel(initial.timezone));
  const [errors, setErrors] = React.useState<{ name?: string; timezone?: string }>({});
  const [pending, start] = React.useTransition();
  const [delOpen, setDelOpen] = React.useState(false);
  const [confirm, setConfirm] = React.useState("");
  const [delError, setDelError] = React.useState<string | null>(null);
  const scope = React.useRef<HTMLDivElement>(null);
  const tzOptions = React.useMemo(() => timezones.map((z) => ({ value: tzLabel(z), label: tzLabel(z) })), [timezones]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (val.name.trim().length < 2 || val.name.trim().length > 120) next.name = c.nameInvalid;
    const tz = tzFromText(tzText, timezones);
    if (!tz) next.timezone = v.tzInvalid;
    setErrors(next);
    if (next.name || next.timezone) {
      requestAnimationFrame(() => document.getElementById(next.name ? "s-name" : "s-tz")?.focus());
      return;
    }
    start(async () => {
      const r = await saveSettings({ ...val, name: val.name.trim(), timezone: tz! });
      if (!r.ok) return void toast.error(c.invalid);
      // Changing the language moves the person to the same page in the new language (v1 QA B-12: no toast in the old one).
      if (r.locale && r.locale !== initial.locale) nav.push(`${basePathFor[r.locale]}/settings`);
      else {
        toast.success(c.saved);
        router.refresh();
      }
    });
  };

  const matches = confirm.trim().toLowerCase() === email.toLowerCase();
  const dirty =
    val.name !== initial.name ||
    val.locale !== initial.locale ||
    val.reminders !== initial.reminders ||
    val.weeklyMatch !== initial.weeklyMatch ||
    val.tips !== initial.tips ||
    val.newsletter !== initial.newsletter ||
    tzFromText(tzText, timezones) !== initial.timezone;
  const guard = useUnsavedGuard(dirty && !pending, { title: v.leaveTitle, body: v.leaveBody, confirm: v.leaveConfirm, cancel: v.leaveCancel });

  return (
    <>
      <PageHeader title={c.title} description={c.intro} menu={[{ label: v.help, icon: <LifeBuoy />, href: helpHref }]} />
      <SettingsSearch locale={locale ?? initial.locale} scope={scope} />
      <div ref={scope} className="v3-settings-scope">

      <form onSubmit={save} noValidate aria-busy={pending} className="v2-settings-form">
        <Section title={c.account}>
          <Panel>
            <div className="v2-form-grid">
              <Field label={c.name} id="s-name" required error={errors.name}>
                <Input value={val.name} minLength={2} maxLength={120} autoComplete="name" onChange={(e) => setVal({ ...val, name: e.target.value })} />
              </Field>
              <Field label={c.email} id="s-email">
                <Input value={email} readOnly aria-readonly="true" />
              </Field>
              <Field label={c.language} id="s-lang">
                <Select
                  value={val.locale}
                  onValueChange={(l) => setVal({ ...val, locale: l })}
                  options={[
                    { value: "en", label: "English" },
                    { value: "pt", label: "Português" },
                    { value: "es", label: "Español" },
                  ]}
                />
              </Field>
              <Field label={c.timezone} id="s-tz" hint={v.tzHint} required error={errors.timezone}>
                <Combobox
                  value={tzText}
                  onValueChange={(t) => {
                    setTzText(t);
                    const hit = tzFromText(t, timezones);
                    if (hit) setVal((x) => ({ ...x, timezone: hit }));
                  }}
                  onSelect={(o) => {
                    const hit = tzFromText(o.value, timezones);
                    if (hit) setVal((x) => ({ ...x, timezone: hit }));
                    setErrors((x) => ({ ...x, timezone: undefined }));
                  }}
                  options={tzOptions}
                  emptyText={v.tzEmpty}
                  invalid={!!errors.timezone}
                />
              </Field>
            </div>
          </Panel>
        </Section>

        <Section title={c.emails}>
          <Panel>
            <Switch
              label={c.reminders}
              checked={proFeatures ? val.reminders : false}
              unavailableReason={proFeatures ? undefined : c.proOnly}
              onCheckedChange={(x) => setVal({ ...val, reminders: x })}
            />
            <Switch
              label={c.weeklyMatch}
              checked={proFeatures ? val.weeklyMatch : false}
              unavailableReason={proFeatures ? undefined : c.proOnly}
              onCheckedChange={(x) => setVal({ ...val, weeklyMatch: x })}
            />
            {tipsCopy && <Switch label={tipsCopy.label} description={tipsCopy.hint} checked={val.tips !== false} onCheckedChange={(x) => setVal({ ...val, tips: x })} />}
            <Switch label={c.newsletter} checked={val.newsletter} onCheckedChange={(x) => setVal({ ...val, newsletter: x })} />
            <p className="v2-caption v2-settings-note">
              {c.emailsHint} {c.alertsNote}
            </p>
          </Panel>
          <div className="v2-form-actions">
            <Button type="submit" loading={pending}>
              {c.save}
            </Button>
          </div>
        </Section>
      </form>

      {publicProfile && <PublicProfileSection pp={pp} v={v} {...publicProfile} />}

      {game && <GameSettingsSection initial={game.prefs} locale={game.locale} />}
      {aiConsent && <AiConsentSection t={aiConsent.t} at={aiConsent.at} locale={aiConsent.locale} />}
      {cvAiConsent && <AiConsentSection kind="cvAi" id="ai-cv" t={cvAiConsent.t} at={cvAiConsent.at} locale={cvAiConsent.locale} />}

      <Section title={c.data}>
        <Panel>
          <p className="v2-body v2-settings-text">{c.exportHint}</p>
          <Button variant="secondary" asChild>
            <a href={exportHref} download>
              <Download aria-hidden="true" />
              {v.exportRow}
            </a>
          </Button>
        </Panel>
      </Section>

      <Section title={c.danger}>
        <Panel>
          <p className="v2-body v2-settings-text">{c.deleteBody}</p>
          <Button variant="danger" onClick={() => setDelOpen(true)}>
            <Trash2 aria-hidden="true" />
            {c.deleteTitle}
          </Button>
        </Panel>
      </Section>

      </div>

      <p className="v2-caption">{c.contact}</p>

      <AlertDialog
        open={delOpen}
        onOpenChange={(o) => {
          setDelOpen(o);
          if (!o) {
            setConfirm("");
            setDelError(null);
          }
        }}
        title={c.deleteTitle}
        description={v.deleteShort}
        cancelLabel={c.cancel}
        confirmLabel={c.deleteButton}
        confirmDisabledReason={matches ? undefined : v.deleteReason}
        onConfirm={async () => {
          setDelError(null);
          const r = await deleteMyAccount(confirm);
          // On success the action redirects away; an error keeps the dialog open with the reason.
          if (r && !r.ok) {
            setDelError(c.deleteErrors[r.error]);
            throw new Error(r.error);
          }
        }}
      >
        <Field label={c.deleteConfirm} id="s-confirm" error={delError ?? undefined}>
          <Input type="email" autoComplete="off" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
      </AlertDialog>
      {guard}
    </>
  );
}

function PublicProfileSection({ pp, v, initial, siteBase }: { pp: PP; v: SecondaryV2Copy["settings"]; initial: { on: boolean; slug: string; name: "FULL" | "INITIALS"; index: boolean }; siteBase: string }) {
  const router = useRouter();
  const [val, setVal] = React.useState(initial);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <Section title={pp.title}>
      <Panel>
        <form
          className="v2-form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            start(async () => {
              const r = await savePublicProfile(val);
              if (r.ok) {
                setVal({ ...val, slug: r.slug });
                toast.success(pp.saved);
                router.refresh();
              } else setError(pp.errors[r.error]);
            });
          }}
        >
          <p className="v2-body v2-settings-text">{pp.body}</p>
          <Switch label={pp.on} checked={val.on} onCheckedChange={(x) => setVal({ ...val, on: x })} />
          <Field label={v.publicAddress} id="pp-slug" hint={`${siteBase}/p/${val.slug || "…"}`} error={error ?? undefined}>
            <Input value={val.slug} maxLength={40} autoComplete="off" onChange={(e) => setVal({ ...val, slug: e.target.value.toLowerCase() })} />
          </Field>
          <div className="v2-field-like">
            <span className="v2-label" aria-hidden="true">
              {v.publicName}
            </span>
            <Segmented
              ariaLabel={v.publicName}
              value={val.name}
              onChange={(n) => setVal({ ...val, name: n })}
              options={[
                { value: "INITIALS", label: pp.initials },
                { value: "FULL", label: pp.full },
              ]}
            />
          </div>
          <Switch
            label={pp.index}
            description={pp.indexHint}
            checked={val.on && val.index}
            unavailableReason={val.on ? undefined : v.publicIndexOff}
            onCheckedChange={(x) => setVal({ ...val, index: x })}
          />
          <div className="v2-form-actions v2-form-actions--start">
            <Button type="submit" variant="secondary" loading={pending}>
              {v.publicSave}
            </Button>
            {initial.on && initial.slug && (
              <Button variant="ghost" asChild>
                <a href={`${siteBase}/p/${initial.slug}`} target="_blank" rel="noopener noreferrer">
                  {pp.open}
                  <ExternalLink aria-hidden="true" />
                </a>
              </Button>
            )}
          </div>
        </form>
      </Panel>
    </Section>
  );
}
