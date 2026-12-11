"use client";

import * as React from "react";
import { Button } from "@/components/app/v2/ui/button";
import { Combobox } from "@/components/app/v2/ui/combobox";
import { Field, Input } from "@/components/app/v2/ui/field";
import { FileDrop } from "@/components/app/v2/ui/file-drop";
import { applyProfileDraft, readCvForProfile, saveProfileSection } from "@/app/actions/app-profile";
import { saveWizardAnswers } from "@/app/actions/app-onboarding";
import { callUpload, MAX_UPLOAD_BYTES } from "@/lib/app/upload-guard";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { cleanEntryTitle, validateEntryAnswers, type EntryErrors } from "@/lib/app/entry-setup";
import { appLocale } from "@/lib/app/copy";
import { PROFILE_COPY } from "@/lib/app/copy-profile";
import { PROFILE_V2_COPY } from "@/lib/app/copy-profile-v2";
import type { ProfileDraft } from "@/lib/app/profile";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { Names } from "@/lib/app/job-panel";
import { CV_EXTENSIONS } from "@/components/app/v2/screens/profile/cv-check-dialog";

type EntryCopy = (typeof JOBS_COPY)["en"]["v2"]["panel"]["entry"];
const ACCEPT = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const VALID = new Set<string>(COUNTRY_CODES);

/**
 * "Prepare this application" (funnel wave 0, F1.1/F1.3): shown inside the job panel for an account that signed up from this
 * job and has an empty profile. Two questions (country of residence, role or title) and the CV, saved with the wizard's own
 * actions (`saveProfileSection("eligibility")`, `saveWizardAnswers({ targetTitles })`, `readCvForProfile`,
 * `applyProfileDraft`). It never blocks the role: "Mais tarde" closes it. A failed CV read keeps the answers and the
 * file, shows the profile's error text and the same button retries.
 */
export function EntrySetup({ c, locale, names, onDone, onLater }: { c: EntryCopy; locale: string; names: Names; onDone: (draft: ProfileDraft | null) => void; onLater: () => void }) {
  const l = appLocale(locale);
  const pc = PROFILE_COPY[l];
  const pv = PROFILE_V2_COPY[l];
  const headingId = React.useId();
  const [country, setCountry] = React.useState("");
  const [countryText, setCountryText] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [errors, setErrors] = React.useState<EntryErrors>({});
  const [error, setError] = React.useState<string | null>(null);
  const [cvFailed, setCvFailed] = React.useState(false);
  const [phase, setPhase] = React.useState<"idle" | "saving" | "reading">("idle");
  // The answers are saved once; a CV retry does not save them again.
  const saved = React.useRef<string | null>(null);
  const options = React.useMemo(() => {
    const coll = new Intl.Collator(l);
    return COUNTRY_CODES.map((code) => ({ value: code, label: names.country(code) })).sort((a, b) => coll.compare(a.label, b.label));
  }, [names, l]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phase !== "idle") return;
    const v = validateEntryAnswers({ country, title }, VALID);
    setErrors(v);
    if (v.country || v.title) return;
    const clean = cleanEntryTitle(title)!;
    setError(null);
    setCvFailed(false);
    const key = `${country.toUpperCase()}|${clean}`;
    if (saved.current !== key) {
      setPhase("saving");
      const [a, b] = await Promise.all([saveProfileSection("eligibility", { country }, { quiet: true }).catch(() => null), saveWizardAnswers({ targetTitles: [clean], workCountries: [country] }).catch(() => null)]);
      if (!a?.ok || !b?.ok) {
        setPhase("idle");
        return setError(c.saveError);
      }
      saved.current = key;
    }
    if (!file) {
      setPhase("idle");
      return onDone(null);
    }
    setPhase("reading");
    const fd = new FormData();
    fd.set("file", file);
    const r = await callUpload(() => readCvForProfile(fd));
    if (!r.ok) {
      setPhase("idle");
      setCvFailed(true);
      return setError(pc.errors[r.error]);
    }
    // Paid plans keep the whole draft; on the free plan only the basics are saved now and the panel saves the rest once the free week starts.
    const s = await applyProfileDraft(r.draft, { quiet: true }).catch(() => null);
    setPhase("idle");
    if (!s || !s.ok) {
      setCvFailed(true);
      return setError(s ? pc.errors[s.error] : pc.errors.file_unreadable);
    }
    onDone(r.draft);
  };

  const busy = phase !== "idle";
  return (
    <section aria-labelledby={headingId} className="rounded-v2-md bg-v2-surface-2 p-4" data-testid="entry-setup">
      <h3 id={headingId} className="v2-heading">
        {c.title}
      </h3>
      <p className="v2-meta mt-1">{c.body}</p>
      <form className="mt-4 grid gap-4" onSubmit={submit} noValidate>
        <Field label={c.countryLabel} required error={errors.country ? c.needCountry : undefined}>
          <Combobox
            value={countryText}
            onValueChange={(t) => {
              setCountryText(t);
              setCountry("");
            }}
            onSelect={(o) => {
              setCountry(o.value);
              setCountryText(o.label);
              setErrors((x) => ({ ...x, country: undefined }));
            }}
            options={options}
            filter
            max={8}
            emptyText={pc.elig.countryNone}
            disabled={busy}
          />
        </Field>
        <Field label={c.titleLabel} hint={c.titleHint} required error={errors.title ? c.needTitle : undefined}>
          <Input
            value={title}
            maxLength={60}
            placeholder={c.titlePlaceholder}
            disabled={busy}
            onChange={(e) => {
              setTitle(e.target.value);
              setErrors((x) => ({ ...x, title: undefined }));
            }}
          />
        </Field>
        <div className="grid gap-2">
          <p className="v2-label">{c.cvTitle}</p>
          <FileDrop
            label={pv.importDialog.fileLabel}
            hint={c.cvBody}
            accept={ACCEPT}
            extensions={CV_EXTENSIONS}
            maxBytes={MAX_UPLOAD_BYTES}
            fileName={file?.name}
            error={fileError}
            disabled={busy}
            onFile={(f) => {
              setFile(f);
              setFileError(null);
              setError(null);
              setCvFailed(false);
            }}
            onError={(why) => {
              setFile(null);
              setFileError(why === "size" ? pv.cvCheck.fileSize : pv.cvCheck.fileType);
            }}
          />
          <p className="v2-caption">{c.cvPrivacy}</p>
        </div>
        <div role="alert" aria-atomic="true">
          {error && <p className="v2-field-error">{error}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="lg" loading={busy} loadingLabel={phase === "reading" ? c.reading : c.saving}>
            {cvFailed ? c.retry : file ? c.cvButton : c.continue}
          </Button>
          <Button type="button" variant="ghost" size="lg" disabled={busy} onClick={onLater}>
            {c.later}
          </Button>
        </div>
      </form>
    </section>
  );
}
