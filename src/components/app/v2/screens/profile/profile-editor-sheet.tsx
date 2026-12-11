"use client";

import { nextFreeLanguage } from "@/lib/app/onboarding-v2";
import * as React from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Plus, Trash2 } from "lucide-react";
import { AlertDialog } from "@/components/app/v2/ui/alert-dialog";
import { Button, useButtonFeedback } from "@/components/app/v2/ui/button";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { Field, Input, Textarea } from "@/components/app/v2/ui/field";
import { Section } from "@/components/app/v2/ui/section";
import { Select } from "@/components/app/v2/ui/select";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/app/v2/ui/sheet";
import { toast } from "@/components/app/v2/ui/toast";
import { useUpgrade } from "@/components/app/v2/trial/trial-dialog";
import { saveProfileSection, type ProfileSection } from "@/app/actions/app-profile";
import { LANGUAGE_LEVELS, LINK_TYPES, PAYMENT_METHODS } from "@/lib/app/profile-schema";
import { PROFILE_LIMITS as L } from "@/lib/app/profile-limits";
import {
  EDITOR_SECTIONS,
  monthOrNull,
  parseWhole,
  sectionEditable,
  splitList,
  toggleRole,
  serverFieldId,
  validateAbout,
  validateCertificates,
  validateEducation,
  validateExperience,
  validateLanguages,
  validateLinks,
  validatePreferences,
  validateSkills,
  validateWorkAuth,
  type EditorSection,
  type FieldErrors,
  type ProfileData,
} from "@/lib/app/profile-v2";
import type { PROFILE_COPY } from "@/lib/app/copy-profile";
import type { ProfileV2Copy } from "@/lib/app/copy-profile-v2";

type P = (typeof PROFILE_COPY)["en"];
type Opt = { value: string; label: string };
type Exp = ProfileData["experiences"][number];
type Edu = ProfileData["education"][number];
type Cert = ProfileData["certificates"][number];

/** What the editor holds while the person types (text where the server wants numbers, so "2" → "" → "20" works). */
export type ProfileDraftState = {
  about: { headline: string; summary: string };
  experience: Exp[];
  education: Edu[];
  skills: { skills: string; certificates: Cert[] };
  preferences: { targetRoles: string[]; targetField: string; rate: string; hours: string; timezones: string; excluded: string };
  eligibility: ProfileData["eligibility"];
  links: { type: string; url: string }[];
};

export function draftFrom(d: ProfileData): ProfileDraftState {
  return {
    about: { ...d.about },
    experience: d.experiences.map((x) => ({ ...x, bullets: [...x.bullets] })),
    education: d.education.map((x) => ({ ...x })),
    skills: { skills: d.skills.join(", "), certificates: d.certificates.map((x) => ({ ...x })) },
    preferences: {
      targetRoles: [...d.preferences.targetRoles],
      targetField: d.preferences.targetField ?? "",
      rate: d.preferences.minHourlyUsd == null ? "" : String(d.preferences.minHourlyUsd),
      hours: d.preferences.hoursPerWeek == null ? "" : String(d.preferences.hoursPerWeek),
      timezones: d.preferences.timezones.join(", "),
      excluded: d.preferences.excludedPlatforms.join(", "),
    },
    eligibility: { country: d.eligibility.country, languages: d.eligibility.languages.map((x) => ({ ...x })), workAuth: d.eligibility.workAuth.map((x) => ({ ...x })), paymentMethods: [...d.eligibility.paymentMethods] },
    links: d.links.map((x) => ({ ...x })),
  };
}

/** The payload `saveProfileSection` expects for one section (same shapes as the v1 editor). */
export function payloadFor(section: EditorSection, d: ProfileDraftState): unknown {
  switch (section) {
    case "about":
      return { headline: d.about.headline.trim() || null, summary: d.about.summary.trim() || null };
    case "experience":
      return {
        items: d.experience
          .filter((e) => e.title.trim())
          .map((e) => ({ ...e, company: e.company.trim() || null, startDate: monthOrNull(e.startDate ?? ""), endDate: e.current ? null : monthOrNull(e.endDate ?? ""), bullets: e.bullets.map((b) => b.trim()).filter(Boolean) })),
      };
    case "education":
      return { items: d.education.filter((e) => e.school.trim()).map((e) => ({ ...e, degree: e.degree.trim() || null, field: e.field.trim() || null, startDate: monthOrNull(e.startDate ?? ""), endDate: monthOrNull(e.endDate ?? "") })) };
    case "skills":
      return {
        skills: splitList(d.skills.skills).map((name) => ({ name })),
        certificates: d.skills.certificates.filter((x) => !x.academy && x.name.trim()).map((x) => ({ name: x.name.trim(), issuer: x.issuer.trim() || null, date: x.date.trim() || null, url: x.url.trim() || null })),
      };
    case "preferences":
      return {
        targetRoles: d.preferences.targetRoles,
        targetField: d.preferences.targetField || null,
        minHourlyUsd: parseWhole(d.preferences.rate),
        hoursPerWeek: parseWhole(d.preferences.hours),
        timezones: splitList(d.preferences.timezones),
        excludedPlatforms: splitList(d.preferences.excluded),
      };
    case "eligibility":
      return { country: d.eligibility.country || null, languages: d.eligibility.languages, workAuth: d.eligibility.workAuth.filter((w) => w.status.trim()), paymentMethods: d.eligibility.paymentMethods };
    case "links":
      return { links: d.links.filter((l) => l.url.trim()).map((l) => ({ type: l.type, url: l.url.trim() })) };
  }
}

/** Client validation of one section, with the same limits as the server schemas (profile-limits.ts, QA I1). */
export function validateDraft(section: EditorSection, d: ProfileDraftState, currentMonth?: string): FieldErrors {
  switch (section) {
    case "about":
      return validateAbout(d.about);
    case "experience":
      return validateExperience(d.experience, currentMonth);
    case "education":
      return validateEducation(d.education);
    case "skills":
      return { ...validateSkills(d.skills.skills), ...validateCertificates(d.skills.certificates) };
    case "preferences":
      return validatePreferences(d.preferences);
    case "eligibility":
      return { ...validateLanguages(d.eligibility.languages), ...validateWorkAuth(d.eligibility.workAuth) };
    case "links":
      return validateLinks(d.links);
  }
}

/** Which draft rows `payloadFor` sends, per list, so a server path index finds its row (QA I1). */
export function keptRows(section: EditorSection, d: ProfileDraftState): Partial<Record<"items" | "certificates" | "links" | "workAuth", number[]>> {
  const idx = <T,>(list: T[], keep: (x: T) => boolean) => list.flatMap((x, i) => (keep(x) ? [i] : []));
  if (section === "experience") return { items: idx(d.experience, (x) => !!x.title.trim()) };
  if (section === "education") return { items: idx(d.education, (x) => !!x.school.trim()) };
  if (section === "skills") return { certificates: idx(d.skills.certificates, (x) => !x.academy && !!x.name.trim()) };
  if (section === "links") return { links: idx(d.links, (x) => !!x.url.trim()) };
  if (section === "eligibility") return { workAuth: idx(d.eligibility.workAuth, (x) => !!x.status.trim()) };
  return {};
}

export function dirtySections(draft: ProfileDraftState, base: ProfileDraftState, paid: boolean): EditorSection[] {
  return EDITOR_SECTIONS.filter((s) => sectionEditable(s, paid) && JSON.stringify(draft[s]) !== JSON.stringify(base[s]));
}

/**
 * Perfil v2 editor (APP-529): one library Sheet with the seven sections of the profile, rebuilt from library controls
 * (no v1 imports), saved with one "Guardar alterações" (only the sections that changed, through the same
 * `saveProfileSection` action as v1). Errors appear next to their field before anything is sent. Closing with unsaved
 * changes asks first (AlertDialog, the one guard the Lead approved for an edit form); the browser Back button closes
 * the sheet but keeps the draft, and the footer says so when it reopens. Free plan: preferences and eligibility basics
 * only (the server rule), with one link to Pro for the rest.
 */
export function ProfileEditorSheet({
  open,
  onClose,
  focusId,
  fallbackFocus,
  currentMonth,
  data,
  paid,
  c,
  pc,
  roles,
  fields,
  countries,
  languages,
}: {
  open: boolean;
  onClose: () => void;
  /** Id of the field (or section) that gets focus when the sheet opens (completeness "Completar"). */
  focusId: string | null;
  /** Where focus goes on close when the editor was opened by a direct link (no opener on the page): "Editar perfil". */
  fallbackFocus?: () => HTMLElement | null;
  /** YYYY-MM in the account's time zone: experience can't start after it (QA M6). */
  currentMonth?: string;
  data: ProfileData;
  paid: boolean;
  c: ProfileV2Copy;
  pc: P;
  roles: { slug: string; label: string }[];
  fields: { slug: string; label: string }[];
  countries: { code: string; name: string }[];
  languages: { code: string; name: string }[];
}) {
  const router = useRouter();
  const upgrade = useUpgrade();
  const e = c.editor;
  const [base, setBase] = React.useState(() => draftFrom(data));
  const [d, setD] = React.useState(() => draftFrom(data));
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [pending, setPending] = React.useState(false);
  const fb = useButtonFeedback();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [asking, setAsking] = React.useState(false);
  const opener = React.useRef<HTMLElement | null>(null);
  // New server data (after a save, an import or a refresh) becomes the baseline; a draft in progress is kept.
  const dataKey = JSON.stringify(data);
  const [seenKey, setSeenKey] = React.useState(dataKey);
  if (dataKey !== seenKey) {
    const fresh = draftFrom(data);
    setSeenKey(dataKey);
    setBase(fresh);
    if (dirtySections(d, base, paid).length === 0) setD(fresh);
  }
  const dirty = dirtySections(d, base, paid);

  const set = <S extends keyof ProfileDraftState>(s: S, v: ProfileDraftState[S]) => {
    setD((x) => ({ ...x, [s]: v }));
    setFormError(null);
  };
  const err = (id: string) => errorText(errors[id]);
  const errorText = (k: FieldErrors[string] | undefined) => {
    if (!k) return undefined;
    const [word, n] = k.split(":") as [keyof typeof e.errors, string | undefined];
    return (e.errors[word] ?? e.errors.invalid).replace("{n}", n ?? "");
  };
  const clearErr = (id: string) => setErrors((x) => (x[id] ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== id)) : x));
  const item = (key: keyof typeof e.item, n: number) => e.item[key].replace("{n}", String(n + 1));
  const removeLabel = (label: string) => e.remove.replace("{item}", label);

  const countryOpts: Opt[] = countries.map((x) => ({ value: x.code, label: x.name }));
  const langOpts: Opt[] = languages.map((x) => ({ value: x.code, label: x.name }));
  const levelOpts: Opt[] = LANGUAGE_LEVELS.map((lv) => ({ value: lv, label: lv === "native" ? pc.elig.native : lv }));
  const fieldOpts: Opt[] = fields.map((f) => ({ value: f.slug, label: f.label }));
  const linkOpts: Opt[] = LINK_TYPES.map((t) => ({ value: t, label: pc.links.types[t] }));

  const discard = () => {
    fb.cancel();
    setD(base);
    setErrors({});
    setFormError(null);
    setAsking(false);
    onClose();
    // The confirmation and the sheet close together; give focus back to what opened the editor once both are gone.
    const o = opener.current;
    const back = o && o.isConnected && o !== document.body && !o.matches("main, #app-main") ? o : (fallbackFocus?.() ?? null);
    window.setTimeout(() => {
      if (back?.isConnected) back.focus({ preventScroll: true });
    }, 360);
  };
  const requestClose = (o: boolean) => {
    if (o) return;
    fb.cancel(); // closed by hand during the save check: the scheduled close must not shut a reopened editor
    if (dirty.length && !pending) setAsking(true);
    else onClose();
  };

  async function save(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (pending || dirty.length === 0) return;
    const found: FieldErrors = Object.assign({}, ...dirty.map((s) => validateDraft(s, d, currentMonth)));
    setErrors(found);
    if (focusFirst(found)) {
      fb.error();
      return;
    }
    setPending(true);
    setFormError(null);
    const failed: EditorSection[] = [];
    const rejected: EditorSection[] = [];
    const serverErrors: FieldErrors = {};
    let next = base;
    for (const s of dirty) {
      const r = await saveProfileSection(s as ProfileSection, payloadFor(s, d));
      if (r.ok) next = { ...next, [s]: d[s] };
      else if (r.error === "invalid") {
        // The server refused a value: mark the fields it named; never "try again" (repeating can't work).
        const kept = keptRows(s, d);
        const ids = (r.fields ?? []).map((path) => serverFieldId(s, path, kept)).filter((x): x is string => !!x);
        for (const id of ids) serverErrors[id] = "invalid";
        if (!ids.length) rejected.push(s);
      } else failed.push(s);
    }
    setPending(false);
    setBase(next);
    if (Object.keys(serverErrors).length || rejected.length || failed.length) {
      setErrors(serverErrors);
      const parts = [
        Object.keys(serverErrors).length ? e.fixFields : "",
        rejected.length ? e.invalidSection.replace("{sections}", rejected.map((s) => pc.tabs[s]).join(", ")) : "",
        failed.length ? e.saveFailed.replace("{sections}", failed.map((s) => pc.tabs[s]).join(", ")) : "",
      ].filter(Boolean);
      setFormError(parts.join(" "));
      fb.error();
      focusFirst(serverErrors);
      router.refresh();
      return;
    }
    toast.success(e.saved);
    router.refresh();
    fb.success(onClose); // M12: the check draws on Guardar, then the sheet closes
  }

  function focusFirst(found: FieldErrors): boolean {
    // In page order, not in the order the errors were found.
    const first = [...document.querySelectorAll<HTMLElement>("#pf-editor [id^='pf-']")].find((el) => found[el.id]) ?? (Object.keys(found)[0] ? document.getElementById(Object.keys(found)[0]!) : null);
    if (!first) return false;
    requestAnimationFrame(() => {
      first.scrollIntoView({ block: "center" });
      first.focus({ preventScroll: true });
    });
    return true;
  }

  // Reloading or closing the tab with unsaved changes asks first (QA M5); the sheet's own close asks with the dialog.
  const hasChanges = dirty.length > 0;
  React.useEffect(() => {
    if (!hasChanges) return;
    const warn = (ev: BeforeUnloadEvent) => {
      ev.preventDefault();
      ev.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasChanges]);

  const lockedNames = EDITOR_SECTIONS.filter((s) => !sectionEditable(s, paid)).map((s) => pc.tabs[s]);
  const rolesFull = d.preferences.targetRoles.length >= 5;

  return (
    <>
      <Sheet open={open} onOpenChange={requestClose}>
        <SheetContent
          onCloseAutoFocus={(ev) => {
            // Opened by a direct link (?edit=), there is no opener on the page: go to "Editar perfil" (QA M2).
            const o = opener.current;
            if (o && o.isConnected && o !== document.body && !o.matches("main, #app-main")) return;
            const f = fallbackFocus?.();
            if (!f) return;
            ev.preventDefault();
            f.focus({ preventScroll: true });
          }}
          onOpenAutoFocus={(ev) => {
            opener.current = document.activeElement as HTMLElement | null;
            if (!focusId) return;
            const el = document.getElementById(focusId);
            if (!el) return;
            // A section (direct link, "O que procuras › Editar"): scroll it to the top, focus stays on the sheet title.
            if (focusId.startsWith("pf-sec-")) {
              requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
              return;
            }
            // A field ("Completar"): to the middle of the sheet, with its label and hint in view, and focused.
            ev.preventDefault();
            requestAnimationFrame(() => {
              el.scrollIntoView({ block: "center" });
              el.focus({ preventScroll: true });
            });
          }}
        >
          <SheetHeader>
            <SheetTitle>{e.title}</SheetTitle>
            <SheetDescription>{e.description}</SheetDescription>
          </SheetHeader>
          <SheetBody>
            <form id="pf-editor" onSubmit={save} noValidate className="grid">
              {paid && (
                <>
                  <Section id="pf-sec-about" title={pc.tabs.about} headingLevel={3}>
                    <div className="grid gap-4">
                      <Field id="pf-headline" label={pc.about.headline} hint={pc.about.headlineHint} error={err("pf-headline")}>
                        <Input value={d.about.headline} maxLength={160} onChange={(x) => set("about", { ...d.about, headline: x.target.value })} />
                      </Field>
                      <Field id="pf-summary" label={pc.about.summary} error={err("pf-summary")}>
                        <Textarea rows={6} maxLength={4000} value={d.about.summary} onChange={(x) => set("about", { ...d.about, summary: x.target.value })} />
                      </Field>
                    </div>
                  </Section>

                  <Section id="pf-sec-experience" title={pc.tabs.experience} headingLevel={3}>
                    <div className="grid gap-4">
                      {d.experience.length === 0 && <p className="v2-meta">{pc.exp.empty}</p>}
                      {d.experience.map((x, i) => {
                        const upd = (patch: Partial<Exp>) => set("experience", d.experience.map((y, j) => (j === i ? { ...y, ...patch } : y)));
                        return (
                          <fieldset key={i} className={groupClass(i)}>
                            <legend className="v2-label mb-1">{item("exp", i)}</legend>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <Field id={`pf-exp-${i}-title`} label={pc.exp.title} error={err(`pf-exp-${i}-title`)}>
                                <Input value={x.title} maxLength={160} onChange={(v) => (upd({ title: v.target.value }), clearErr(`pf-exp-${i}-title`))} />
                              </Field>
                              <Field id={`pf-exp-${i}-company`} label={pc.exp.company} error={err(`pf-exp-${i}-company`)}>
                                <Input value={x.company} maxLength={160} onChange={(v) => upd({ company: v.target.value })} />
                              </Field>
                              <Field id={`pf-exp-${i}-start`} label={pc.exp.start} error={err(`pf-exp-${i}-start`)}>
                                <Input type="month" placeholder="AAAA-MM" max={currentMonth} value={x.startDate ?? ""} onChange={(v) => (upd({ startDate: v.target.value || null }), clearErr(`pf-exp-${i}-end`), clearErr(`pf-exp-${i}-start`))} />
                              </Field>
                              <Field id={`pf-exp-${i}-end`} label={pc.exp.end} error={err(`pf-exp-${i}-end`)} disabled={x.current}>
                                <Input type="month" placeholder="AAAA-MM" value={x.current ? "" : (x.endDate ?? "")} onChange={(v) => (upd({ endDate: v.target.value || null }), clearErr(`pf-exp-${i}-end`))} />
                              </Field>
                            </div>
                            <Checkbox label={pc.exp.current} checked={x.current} onCheckedChange={(v) => (upd({ current: v === true }), clearErr(`pf-exp-${i}-end`))} />
                            <Field id={`pf-exp-${i}-bullets`} label={pc.exp.bullets} hint={pc.exp.bulletsHint} error={err(`pf-exp-${i}-bullets`)}>
                              <Textarea rows={3} value={x.bullets.join("\n")} onChange={(v) => upd({ bullets: v.target.value.split("\n") })} />
                            </Field>
                            <RemoveButton label={removeLabel(item("exp", i))} text={pc.remove} onClick={() => set("experience", d.experience.filter((_, j) => j !== i))} />
                          </fieldset>
                        );
                      })}
                      <AddButton id="pf-exp-add" error={err("pf-exp-add")} max={d.experience.length >= L.experiences ? e.atMax.replace("{n}", String(L.experiences)) : undefined} label={e.add.exp} onClick={() => set("experience", [...d.experience, { title: "", company: "", startDate: null, endDate: null, current: false, bullets: [] }])} />
                    </div>
                  </Section>

                  <Section id="pf-sec-education" title={pc.tabs.education} headingLevel={3}>
                    <div className="grid gap-4">
                      {d.education.length === 0 && <p className="v2-meta">{pc.edu.empty}</p>}
                      {d.education.map((x, i) => {
                        const upd = (patch: Partial<Edu>) => set("education", d.education.map((y, j) => (j === i ? { ...y, ...patch } : y)));
                        return (
                          <fieldset key={i} className={groupClass(i)}>
                            <legend className="v2-label mb-1">{item("edu", i)}</legend>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <Field id={`pf-edu-${i}-school`} label={pc.edu.school} error={err(`pf-edu-${i}-school`)}>
                                <Input value={x.school} maxLength={160} onChange={(v) => (upd({ school: v.target.value }), clearErr(`pf-edu-${i}-school`))} />
                              </Field>
                              <Field id={`pf-edu-${i}-degree`} label={pc.edu.degree} error={err(`pf-edu-${i}-degree`)}>
                                <Input value={x.degree} maxLength={160} onChange={(v) => upd({ degree: v.target.value })} />
                              </Field>
                              <Field id={`pf-edu-${i}-field`} label={pc.edu.field} error={err(`pf-edu-${i}-field`)}>
                                <Input value={x.field} maxLength={160} onChange={(v) => upd({ field: v.target.value })} />
                              </Field>
                              <Field id={`pf-edu-${i}-end`} label={pc.edu.end}>
                                <Input type="month" placeholder="AAAA-MM" value={x.endDate ?? ""} onChange={(v) => upd({ endDate: v.target.value || null })} />
                              </Field>
                            </div>
                            <RemoveButton label={removeLabel(item("edu", i))} text={pc.remove} onClick={() => set("education", d.education.filter((_, j) => j !== i))} />
                          </fieldset>
                        );
                      })}
                      <AddButton id="pf-edu-add" error={err("pf-edu-add")} max={d.education.length >= L.education ? e.atMax.replace("{n}", String(L.education)) : undefined} label={e.add.edu} onClick={() => set("education", [...d.education, { school: "", degree: "", field: "", startDate: null, endDate: null }])} />
                    </div>
                  </Section>

                  <Section id="pf-sec-skills" title={pc.tabs.skills} headingLevel={3}>
                    <div className="grid gap-4">
                      <Field id="pf-skills" label={pc.skills.skills} hint={pc.skills.skillsHint} error={err("pf-skills")}>
                        <Textarea rows={3} value={d.skills.skills} onChange={(v) => set("skills", { ...d.skills, skills: v.target.value })} />
                      </Field>
                      <p className="v2-label">{pc.skills.certificates}</p>
                      {d.skills.certificates.length === 0 && <p className="v2-meta">{pc.skills.empty}</p>}
                      {d.skills.certificates.map((x, i) =>
                        x.academy ? (
                          <p key={i} className="v2-meta flex items-center gap-2">
                            <BadgeCheck className="size-4 shrink-0 text-v2-fg-2" aria-hidden />
                            <span className="text-v2-fg-2">{x.name}</span> · {pc.skills.academy}
                          </p>
                        ) : (
                          <fieldset key={i} className={groupClass(i)}>
                            <legend className="v2-label mb-1">{item("cert", i)}</legend>
                            <div className="grid gap-3 sm:grid-cols-2">
                              {(["name", "issuer", "date", "url"] as const).map((k) => {
                                const id = `pf-cert-${i}-${k}`;
                                return (
                                  <Field key={k} id={id} label={k === "name" ? pc.skills.certName : pc.skills[k]} error={err(id)}>
                                    <Input
                                      value={x[k]}
                                      type={k === "url" ? "url" : "text"}
                                      inputMode={k === "url" ? "url" : undefined}
                                      placeholder={k === "date" ? "2026-05" : k === "url" ? "https://" : undefined}
                                      onChange={(v) => (set("skills", { ...d.skills, certificates: d.skills.certificates.map((y, j) => (j === i ? { ...y, [k]: v.target.value } : y)) }), clearErr(id))}
                                    />
                                  </Field>
                                );
                              })}
                            </div>
                            <RemoveButton label={removeLabel(item("cert", i))} text={pc.remove} onClick={() => set("skills", { ...d.skills, certificates: d.skills.certificates.filter((_, j) => j !== i) })} />
                          </fieldset>
                        ),
                      )}
                      <AddButton id="pf-cert-add" error={err("pf-cert-add")} max={d.skills.certificates.filter((x) => !x.academy).length >= L.certificates ? e.atMax.replace("{n}", String(L.certificates)) : undefined} label={e.add.cert} onClick={() => set("skills", { ...d.skills, certificates: [...d.skills.certificates, { name: "", issuer: "", date: "", url: "", academy: false }] })} />
                      <p className="v2-caption">{e.noAcademy}</p>
                    </div>
                  </Section>
                </>
              )}

              <Section id="pf-sec-preferences" title={pc.tabs.preferences} headingLevel={3}>
                <div className="grid gap-4">
                  <div id="pf-roles" tabIndex={-1} role="group" aria-labelledby="pf-roles-label" aria-describedby="pf-roles-note" className="grid gap-2 outline-none">
                    <p id="pf-roles-label" className="v2-label">
                      {pc.prefs.roles}
                    </p>
                    <div className="grid gap-x-4 sm:grid-cols-2">
                      {roles.map((r) => {
                        const on = d.preferences.targetRoles.includes(r.slug);
                        return (
                          <Checkbox
                            key={r.slug}
                            label={r.label}
                            checked={on}
                            unavailableReasonId={!on && rolesFull ? "pf-roles-note" : undefined}
                            onCheckedChange={() => set("preferences", { ...d.preferences, targetRoles: toggleRole(d.preferences.targetRoles, r.slug) })}
                          />
                        );
                      })}
                    </div>
                    <p id="pf-roles-note" className="v2-caption">
                      {rolesFull ? e.rolesFull : e.rolesCount.replace("{n}", String(d.preferences.targetRoles.length))}
                    </p>
                    <GroupError text={err("pf-roles")} />
                  </div>
                  <Field id="pf-field" label={pc.prefs.field} error={err("pf-field")}>
                    <Select value={d.preferences.targetField} onValueChange={(v) => set("preferences", { ...d.preferences, targetField: v })} placeholder={pc.elig.countryNone} options={fieldOpts} />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field id="pf-rate" label={pc.prefs.minRate} hint={e.rateHint} error={err("pf-rate")}>
                      <Input inputMode="numeric" value={d.preferences.rate} onChange={(v) => (set("preferences", { ...d.preferences, rate: v.target.value }), clearErr("pf-rate"))} />
                    </Field>
                    <Field id="pf-hours" label={pc.prefs.hours} error={err("pf-hours")}>
                      <Input inputMode="numeric" value={d.preferences.hours} onChange={(v) => (set("preferences", { ...d.preferences, hours: v.target.value }), clearErr("pf-hours"))} />
                    </Field>
                  </div>
                  <Field id="pf-tz" label={pc.prefs.timezones} hint={pc.prefs.timezonesHint} error={err("pf-tz")}>
                    <Input value={d.preferences.timezones} onChange={(v) => set("preferences", { ...d.preferences, timezones: v.target.value })} />
                  </Field>
                  <Field id="pf-excluded" label={pc.prefs.excluded} hint={pc.prefs.excludedHint} error={err("pf-excluded")}>
                    <Input value={d.preferences.excluded} onChange={(v) => set("preferences", { ...d.preferences, excluded: v.target.value })} />
                  </Field>
                </div>
              </Section>

              <Section id="pf-sec-eligibility" title={pc.tabs.eligibility} headingLevel={3}>
                <div className="grid gap-4">
                  <Field id="pf-country" label={pc.elig.country} error={err("pf-country")}>
                    <Select value={d.eligibility.country} onValueChange={(v) => set("eligibility", { ...d.eligibility, country: v })} placeholder={pc.elig.countryNone} options={countryOpts} />
                  </Field>
                  <div className="grid gap-2">
                    <p className="v2-label">{pc.elig.languages}</p>
                    {d.eligibility.languages.map((l, i) => {
                      const upd = (patch: Partial<typeof l>) => set("eligibility", { ...d.eligibility, languages: d.eligibility.languages.map((y, j) => (j === i ? { ...y, ...patch } : y)) });
                      return (
                        <div key={i} className="flex items-center gap-2">
                          <div className="min-w-0 flex-1">
                            <Select id={`pf-lang-${i}`} aria-label={`${pc.elig.languages} ${i + 1}`} invalid={!!errors[`pf-lang-${i}`]} value={l.code} onValueChange={(v) => { clearErr(`pf-lang-${i}`); upd({ code: v }); }} options={langOpts} />
                            {err(`pf-lang-${i}`) ? <p className="v2-field-error" role="alert">{err(`pf-lang-${i}`)}</p> : null}
                          </div>
                          <div className="w-28 shrink-0">
                            <Select aria-label={`${pc.elig.level} ${i + 1}`} value={l.level} onValueChange={(v) => upd({ level: v })} options={levelOpts} />
                          </div>
                          <Button variant="icon" aria-label={removeLabel(item("lang", i))} onClick={() => set("eligibility", { ...d.eligibility, languages: d.eligibility.languages.filter((_, j) => j !== i) })}>
                            <Trash2 />
                          </Button>
                        </div>
                      );
                    })}
                    <AddButton id="pf-lang-add" error={err("pf-lang-add")} max={d.eligibility.languages.length >= L.languages ? e.atMax.replace("{n}", String(L.languages)) : undefined} label={e.add.lang} onClick={() => set("eligibility", { ...d.eligibility, languages: [...d.eligibility.languages, { code: nextFreeLanguage(d.eligibility.languages.map((x) => x.code), langOpts.map((o) => o.value)) ?? "en", level: "B2" }] })} />
                  </div>
                  {paid && (
                    <>
                      <div id="pf-payment" tabIndex={-1} role="group" aria-labelledby="pf-payment-label" className="grid gap-1 outline-none">
                        <p id="pf-payment-label" className="v2-label">
                          {pc.elig.payment}
                        </p>
                        <GroupError text={err("pf-payment")} />
                        <div className="grid gap-x-4 sm:grid-cols-2">
                          {PAYMENT_METHODS.map((m) => {
                            const on = d.eligibility.paymentMethods.includes(m);
                            return (
                              <Checkbox
                                key={m}
                                label={pc.elig.methods[m]}
                                checked={on}
                                onCheckedChange={() => set("eligibility", { ...d.eligibility, paymentMethods: on ? d.eligibility.paymentMethods.filter((x) => x !== m) : [...d.eligibility.paymentMethods, m] })}
                              />
                            );
                          })}
                        </div>
                      </div>
                      <div className="grid gap-2">
                        <p className="v2-label">{pc.elig.workAuth}</p>
                        {d.eligibility.workAuth.map((w, i) => {
                          const id = `pf-wa-${i}-status`;
                          const upd = (patch: Partial<typeof w>) => set("eligibility", { ...d.eligibility, workAuth: d.eligibility.workAuth.map((y, j) => (j === i ? { ...y, ...patch } : y)) });
                          return (
                            <div key={i} className="grid items-start gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                              <Field id={`pf-wa-${i}-country`} label={pc.elig.workAuthCountry} error={err(`pf-wa-${i}-country`)}>
                                <Select value={w.country} onValueChange={(v) => upd({ country: v })} options={countryOpts} />
                              </Field>
                              <Field id={id} label={pc.elig.workAuthStatus} error={err(id)}>
                                <Input value={w.status} maxLength={60} onChange={(v) => (upd({ status: v.target.value }), clearErr(id))} />
                              </Field>
                              <div className="sm:pt-[26px]">
                                <Button variant="icon" aria-label={removeLabel(item("workAuth", i))} onClick={() => set("eligibility", { ...d.eligibility, workAuth: d.eligibility.workAuth.filter((_, j) => j !== i) })}>
                                  <Trash2 />
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                        <AddButton id="pf-wa-add" error={err("pf-wa-add")} max={d.eligibility.workAuth.length >= L.workAuth ? e.atMax.replace("{n}", String(L.workAuth)) : undefined} label={e.add.workAuth} onClick={() => set("eligibility", { ...d.eligibility, workAuth: [...d.eligibility.workAuth, { country: d.eligibility.country || "PT", status: "" }] })} />
                      </div>
                    </>
                  )}
                </div>
              </Section>

              {paid ? (
                <Section id="pf-sec-links" title={pc.tabs.links} headingLevel={3}>
                  <div className="grid gap-3">
                    <p className="v2-meta">{pc.links.note}</p>
                    {d.links.map((l, i) => {
                      const id = `pf-link-${i}-url`;
                      const upd = (patch: Partial<typeof l>) => set("links", d.links.map((y, j) => (j === i ? { ...y, ...patch } : y)));
                      return (
                        <div key={i} className="grid items-start gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_auto]">
                          <Field id={`pf-link-${i}-type`} label={pc.links.type} error={err(`pf-link-${i}-type`)}>
                            <Select value={l.type} onValueChange={(v) => upd({ type: v })} options={linkOpts} />
                          </Field>
                          <Field id={id} label={pc.links.url} error={err(id)}>
                            <Input type="url" inputMode="url" placeholder="https://" value={l.url} onChange={(v) => (upd({ url: v.target.value }), clearErr(id))} />
                          </Field>
                          <div className="sm:pt-[26px]">
                            <Button variant="icon" aria-label={removeLabel(item("link", i))} onClick={() => set("links", d.links.filter((_, j) => j !== i))}>
                              <Trash2 />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                    <AddButton id="pf-link-add" error={err("pf-link-add")} max={d.links.length >= L.links ? e.atMax.replace("{n}", String(L.links)) : undefined} label={e.add.link} onClick={() => set("links", [...d.links, { type: "linkedin", url: "" }])} />
                  </div>
                </Section>
              ) : (
                <Section id="pf-sec-locked" title={e.locked.title} headingLevel={3}>
                  <p className="v2-meta">
                    {lockedNames.join(", ")}. {e.locked.body}
                  </p>
                  <Button
                    variant="link"
                    className="mt-1"
                    onClick={() => {
                      onClose();
                      upgrade.gate();
                    }}
                  >
                    {upgrade.trialAvailable ? c.invite.trial : c.invite.plan}
                  </Button>
                </Section>
              )}
            </form>
          </SheetBody>
          <SheetFooter>
            <div className="grid w-full gap-2">
              <p role="alert" className="v2-meta text-v2-danger empty:hidden">
                {formError}
              </p>
              {dirty.length > 0 && !formError && <p className="v2-meta">{e.kept}</p>}
              <Button type="submit" form="pf-editor" size="lg" block loading={pending} disabledReason={dirty.length === 0 && !fb.feedback ? e.noChanges : undefined} reasonPlacement="tooltip" {...fb.bind}>
                {e.save}
              </Button>
            </div>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <AlertDialog open={asking} onOpenChange={setAsking} title={e.discard.title} description={e.discard.body} confirmLabel={e.discard.confirm} cancelLabel={e.discard.cancel} onConfirm={discard} />
    </>
  );
}

const groupClass = (i: number) => (i ? "grid min-w-0 gap-3 border-t border-[var(--v2-border)] pt-4" : "grid min-w-0 gap-3");

/** "+ Adicionar …": at the limit it stays focusable with the reason under it (QA I1); a server error on the list shows too. */
function AddButton({ id, label, onClick, max, error }: { id: string; label: string; onClick: () => void; max?: string; error?: string }) {
  return (
    <div className="grid justify-items-start gap-1">
      <Button id={id} type="button" variant="secondary" size="sm" onClick={onClick} disabledReason={max} aria-describedby={error ? `${id}-err` : undefined}>
        <Plus aria-hidden />
        {label}
      </Button>
      {error && (
        <p id={`${id}-err`} className="v2-meta text-v2-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function GroupError({ text }: { text?: string }) {
  return text ? <p className="v2-meta text-v2-danger">{text}</p> : null;
}

function RemoveButton({ label, text, onClick }: { label: string; text: string; onClick: () => void }) {
  return (
    <div className="flex justify-end">
      <Button type="button" variant="ghost" size="sm" aria-label={label} onClick={onClick}>
        <Trash2 aria-hidden />
        {text}
      </Button>
    </div>
  );
}
