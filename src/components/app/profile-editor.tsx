"use client";

import { FileDrop } from "./file-drop";
import { callUpload, fileTooLarge } from "@/lib/app/upload-guard";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileUp, Lock, Plus, Trash2, BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { GoalRing } from "./goal-ring";
import { applyProfileDraft, readCvForProfile, saveProfileSection, type ProfileResult, type ProfileSection } from "@/app/actions/app-profile";
import type { ProfileDraft } from "@/lib/app/profile";
import { LANGUAGE_LEVELS, LINK_TYPES, MAX_TARGET_ROLES, PAYMENT_METHODS } from "@/lib/app/profile-schema";
import type { PROFILE_COPY } from "@/lib/app/copy-profile";

type Copy = (typeof PROFILE_COPY)["en"];
type Exp = { title: string; company: string; startDate: string | null; endDate: string | null; current: boolean; bullets: string[] };
type Edu = { school: string; degree: string; field: string; startDate: string | null; endDate: string | null };
type Cert = { name: string; issuer: string; date: string; url: string; academy: boolean };
export type ProfileData = {
  about: { headline: string; summary: string };
  experiences: Exp[];
  education: Edu[];
  skills: string[];
  certificates: Cert[];
  preferences: { targetRoles: string[]; targetField: string | null; minHourlyUsd: number | null; hoursPerWeek: number | null; timezones: string[]; excludedPlatforms: string[] };
  eligibility: { country: string; languages: { code: string; level: string }[]; workAuth: { country: string; status: string }[]; paymentMethods: string[] };
  links: { type: string; url: string }[];
};

const TABS = ["about", "experience", "education", "skills", "preferences", "eligibility", "links"] as const;
type Tab = (typeof TABS)[number];
const csv = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
const field = "grid gap-1.5";
const select = "h-10 rounded-md border bg-card px-2 text-sm disabled:opacity-60";

export function ProfileEditor({
  data,
  c,
  paid,
  percent,
  roles,
  fields,
  countries,
  languages,
  billingHref,
  file,
}: {
  data: ProfileData;
  c: Copy;
  paid: boolean;
  percent: number;
  roles: { slug: string; label: string }[];
  fields: { slug: string; label: string }[];
  countries: { code: string; name: string }[];
  languages: { code: string; name: string }[];
  billingHref: string;
  file: { pick: string; hint: string };
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(paid ? "about" : "eligibility");
  const [pending, start] = useTransition();
  const [importing, setImporting] = useState(false);

  // Local form state per section (saved explicitly with the section's button).
  const [about, setAbout] = useState(data.about);
  const [exps, setExps] = useState<Exp[]>(data.experiences);
  const [edus, setEdus] = useState<Edu[]>(data.education);
  const [skills, setSkills] = useState(data.skills.join(", "));
  const [certs, setCerts] = useState<Cert[]>(data.certificates);
  const [prefs, setPrefs] = useState(data.preferences);
  const [elig, setElig] = useState(data.eligibility);
  const [links, setLinks] = useState(data.links);

  const save = (section: ProfileSection, payload: unknown) =>
    start(async () => {
      const r: ProfileResult = await saveProfileSection(section, payload);
      if (r.ok) {
        toast.success(c.saved);
        router.refresh();
      } else toast.error(c.errors[r.error]);
    });

  const locked = !paid;
  const SaveBar = ({ section, payload, allowFree = false }: { section: ProfileSection; payload: () => unknown; allowFree?: boolean }) =>
    !locked || allowFree ? (
      <div className="flex justify-end border-t pt-4">
        <Button disabled={pending} onClick={() => save(section, payload())} className="bg-brand-button text-white hover:bg-brand-button/90">
          {c.save}
        </Button>
      </div>
    ) : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-4">
          <GoalRing percent={percent} size={56} label={c.complete.replace("{n}", String(percent))} />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
            <p className="text-muted-foreground">{c.intro}</p>
          </div>
        </div>
        <Button variant="outline" onClick={() => setImporting(true)}>
          <FileUp /> {c.importCv.button}
        </Button>
      </div>

      {locked && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brand/30 bg-brand-soft px-4 py-3 text-sm">
          <Lock className="size-4 shrink-0 text-brand" aria-hidden />
          <span className="flex-1">{c.freeNote}</span>
          <Button asChild size="sm" className="bg-brand-button text-white hover:bg-brand-button/90">
            <Link href={billingHref}>{c.upgrade}</Link>
          </Button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 max-lg:fade-x lg:mx-0 lg:flex-col lg:px-0" role="tablist" aria-label={c.title}>
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn("shrink-0 rounded-lg px-3 py-2 text-left text-sm whitespace-nowrap text-muted-foreground hover:bg-muted", tab === t && "bg-brand-soft font-medium text-brand")}
            >
              {c.tabs[t]}
            </button>
          ))}
        </nav>

        <section className="min-w-0 rounded-xl border bg-card p-5" role="tabpanel" aria-label={c.tabs[tab]}>
          <fieldset disabled={pending} className="grid gap-5">
            {tab === "about" && (
              <>
                <div className={field}>
                  <Label htmlFor="p-headline">{c.about.headline}</Label>
                  <Input id="p-headline" value={about.headline} maxLength={160} disabled={locked} onChange={(e) => setAbout({ ...about, headline: e.target.value })} />
                  <p className="text-xs text-muted-foreground">{c.about.headlineHint}</p>
                </div>
                <div className={field}>
                  <Label htmlFor="p-summary">{c.about.summary}</Label>
                  <Textarea id="p-summary" rows={6} value={about.summary} maxLength={4000} disabled={locked} onChange={(e) => setAbout({ ...about, summary: e.target.value })} />
                </div>
                <SaveBar section="about" payload={() => ({ headline: about.headline || null, summary: about.summary || null })} />
              </>
            )}

            {tab === "experience" && (
              <>
                {exps.length === 0 && <p className="text-sm text-muted-foreground">{c.exp.empty}</p>}
                {exps.map((e, i) => (
                  <div key={i} className="grid gap-3 rounded-lg border p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className={field}>
                        <Label htmlFor={`e-t-${i}`}>{c.exp.title}</Label>
                        <Input id={`e-t-${i}`} value={e.title} disabled={locked} onChange={(ev) => setExps(exps.map((x, j) => (j === i ? { ...x, title: ev.target.value } : x)))} />
                      </div>
                      <div className={field}>
                        <Label htmlFor={`e-c-${i}`}>{c.exp.company}</Label>
                        <Input id={`e-c-${i}`} value={e.company} disabled={locked} onChange={(ev) => setExps(exps.map((x, j) => (j === i ? { ...x, company: ev.target.value } : x)))} />
                      </div>
                      <div className={field}>
                        <Label htmlFor={`e-s-${i}`}>{c.exp.start}</Label>
                        <Input id={`e-s-${i}`} type="month" value={e.startDate ?? ""} disabled={locked} onChange={(ev) => setExps(exps.map((x, j) => (j === i ? { ...x, startDate: ev.target.value || null } : x)))} />
                      </div>
                      <div className={field}>
                        <Label htmlFor={`e-e-${i}`}>{c.exp.end}</Label>
                        <Input id={`e-e-${i}`} type="month" value={e.endDate ?? ""} disabled={locked || e.current} onChange={(ev) => setExps(exps.map((x, j) => (j === i ? { ...x, endDate: ev.target.value || null } : x)))} />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={e.current} disabled={locked} onChange={(ev) => setExps(exps.map((x, j) => (j === i ? { ...x, current: ev.target.checked } : x)))} className="size-4" />
                      {c.exp.current}
                    </label>
                    <div className={field}>
                      <Label htmlFor={`e-b-${i}`}>{c.exp.bullets}</Label>
                      <Textarea id={`e-b-${i}`} rows={3} value={e.bullets.join("\n")} disabled={locked} onChange={(ev) => setExps(exps.map((x, j) => (j === i ? { ...x, bullets: ev.target.value.split("\n") } : x)))} />
                      <p className="text-xs text-muted-foreground">{c.exp.bulletsHint}</p>
                    </div>
                    {!locked && (
                      <Button variant="ghost" size="sm" className="justify-self-end text-destructive" onClick={() => setExps(exps.filter((_, j) => j !== i))}>
                        <Trash2 /> {c.remove}
                      </Button>
                    )}
                  </div>
                ))}
                {!locked && (
                  <Button variant="outline" className="justify-self-start" onClick={() => setExps([...exps, { title: "", company: "", startDate: null, endDate: null, current: false, bullets: [] }])}>
                    <Plus /> {c.add}
                  </Button>
                )}
                <SaveBar
                  section="experience"
                  payload={() => ({ items: exps.filter((e) => e.title.trim()).map((e) => ({ ...e, company: e.company || null, bullets: e.bullets.map((b) => b.trim()).filter(Boolean) })) })}
                />
              </>
            )}

            {tab === "education" && (
              <>
                {edus.length === 0 && <p className="text-sm text-muted-foreground">{c.edu.empty}</p>}
                {edus.map((e, i) => (
                  <div key={i} className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
                    {(["school", "degree", "field"] as const).map((k) => (
                      <div key={k} className={field}>
                        <Label htmlFor={`d-${k}-${i}`}>{c.edu[k]}</Label>
                        <Input id={`d-${k}-${i}`} value={e[k]} disabled={locked} onChange={(ev) => setEdus(edus.map((x, j) => (j === i ? { ...x, [k]: ev.target.value } : x)))} />
                      </div>
                    ))}
                    <div className={field}>
                      <Label htmlFor={`d-end-${i}`}>{c.edu.end}</Label>
                      <Input id={`d-end-${i}`} type="month" value={e.endDate ?? ""} disabled={locked} onChange={(ev) => setEdus(edus.map((x, j) => (j === i ? { ...x, endDate: ev.target.value || null } : x)))} />
                    </div>
                    {!locked && (
                      <Button variant="ghost" size="sm" className="justify-self-start text-destructive" onClick={() => setEdus(edus.filter((_, j) => j !== i))}>
                        <Trash2 /> {c.remove}
                      </Button>
                    )}
                  </div>
                ))}
                {!locked && (
                  <Button variant="outline" className="justify-self-start" onClick={() => setEdus([...edus, { school: "", degree: "", field: "", startDate: null, endDate: null }])}>
                    <Plus /> {c.add}
                  </Button>
                )}
                <SaveBar section="education" payload={() => ({ items: edus.filter((e) => e.school.trim()).map((e) => ({ ...e, degree: e.degree || null, field: e.field || null })) })} />
              </>
            )}

            {tab === "skills" && (
              <>
                <div className={field}>
                  <Label htmlFor="p-skills">{c.skills.skills}</Label>
                  <Textarea id="p-skills" rows={3} value={skills} disabled={locked} onChange={(e) => setSkills(e.target.value)} />
                  <p className="text-xs text-muted-foreground">{c.skills.skillsHint}</p>
                </div>
                <div className="grid gap-3">
                  <p className="text-sm font-medium">{c.skills.certificates}</p>
                  {certs.length === 0 && <p className="text-sm text-muted-foreground">{c.skills.empty}</p>}
                  {certs.map((ct, i) =>
                    ct.academy ? (
                      <div key={i} className="flex items-center gap-2 rounded-lg border bg-brand-soft/40 px-3 py-2.5 text-sm">
                        <BadgeCheck className="size-4 text-brand" aria-hidden />
                        <span className="flex-1">{ct.name}</span>
                        <span className="text-xs text-muted-foreground">{c.skills.academy}</span>
                      </div>
                    ) : (
                      <div key={i} className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
                        {(["name", "issuer", "date", "url"] as const).map((k) => (
                          <div key={k} className={field}>
                            <Label htmlFor={`c-${k}-${i}`}>{k === "name" ? c.skills.certName : c.skills[k]}</Label>
                            <Input id={`c-${k}-${i}`} value={ct[k]} type={k === "url" ? "url" : "text"} placeholder={k === "date" ? "2026-05" : undefined} disabled={locked} onChange={(ev) => setCerts(certs.map((x, j) => (j === i ? { ...x, [k]: ev.target.value } : x)))} />
                          </div>
                        ))}
                        {!locked && (
                          <Button variant="ghost" size="sm" className="justify-self-start text-destructive" onClick={() => setCerts(certs.filter((_, j) => j !== i))}>
                            <Trash2 /> {c.remove}
                          </Button>
                        )}
                      </div>
                    ),
                  )}
                  {!locked && (
                    <Button variant="outline" className="justify-self-start" onClick={() => setCerts([...certs, { name: "", issuer: "", date: "", url: "", academy: false }])}>
                      <Plus /> {c.add}
                    </Button>
                  )}
                </div>
                <SaveBar
                  section="skills"
                  payload={() => ({
                    skills: csv(skills).map((name) => ({ name })),
                    certificates: certs.filter((x) => !x.academy && x.name.trim()).map((x) => ({ name: x.name, issuer: x.issuer || null, date: x.date || null, url: x.url || null })),
                  })}
                />
              </>
            )}

            {tab === "preferences" && (
              <>
                <div className={field}>
                  <span className="text-sm font-medium">
                    {c.prefs.roles} <span className="font-normal text-muted-foreground">· {c.prefs.rolesHint}</span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {roles.map((r) => {
                      const on = prefs.targetRoles.includes(r.slug);
                      const full = !on && prefs.targetRoles.length >= MAX_TARGET_ROLES;
                      return (
                        <button
                          key={r.slug}
                          type="button"
                          aria-pressed={on}
                          disabled={locked || full}
                          onClick={() => setPrefs({ ...prefs, targetRoles: on ? prefs.targetRoles.filter((x) => x !== r.slug) : [...prefs.targetRoles, r.slug] })}
                          className={cn("rounded-full border px-3 py-1.5 text-sm disabled:opacity-50", on ? "border-brand bg-brand-soft text-brand" : "hover:bg-muted")}
                        >
                          {r.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className={field}>
                  <Label htmlFor="p-field">{c.prefs.field}</Label>
                  <select id="p-field" className={select} disabled={locked} value={prefs.targetField ?? ""} onChange={(e) => setPrefs({ ...prefs, targetField: e.target.value || null })}>
                    <option value="">{c.elig.countryNone}</option>
                    {fields.map((f) => (
                      <option key={f.slug} value={f.slug}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className={field}>
                    <Label htmlFor="p-rate">{c.prefs.minRate}</Label>
                    <Input id="p-rate" type="number" min={0} max={1000} step={1} inputMode="numeric" value={prefs.minHourlyUsd ?? ""} disabled={locked} onChange={(e) => setPrefs({ ...prefs, minHourlyUsd: e.target.value === "" ? null : Math.min(1000, Math.max(0, Math.round(Number(e.target.value) || 0))) })} />
                    <p className="text-xs text-muted-foreground">{c.prefs.minRateHint}</p>
                  </div>
                  <div className={field}>
                    <Label htmlFor="p-hours">{c.prefs.hours}</Label>
                    <Input id="p-hours" type="number" min={1} max={80} step={1} inputMode="numeric" value={prefs.hoursPerWeek ?? ""} disabled={locked} onChange={(e) => setPrefs({ ...prefs, hoursPerWeek: e.target.value === "" ? null : Math.min(80, Math.max(1, Math.round(Number(e.target.value) || 1))) })} />
                  </div>
                </div>
                <div className={field}>
                  <Label htmlFor="p-tz">{c.prefs.timezones}</Label>
                  <Input id="p-tz" value={prefs.timezones.join(", ")} disabled={locked} onChange={(e) => setPrefs({ ...prefs, timezones: csv(e.target.value) })} />
                  <p className="text-xs text-muted-foreground">{c.prefs.timezonesHint}</p>
                </div>
                <div className={field}>
                  <Label htmlFor="p-ex">{c.prefs.excluded}</Label>
                  <Input id="p-ex" value={prefs.excludedPlatforms.join(", ")} disabled={locked} onChange={(e) => setPrefs({ ...prefs, excludedPlatforms: csv(e.target.value) })} />
                  <p className="text-xs text-muted-foreground">{c.prefs.excludedHint}</p>
                </div>
                <SaveBar section="preferences" payload={() => prefs} />
              </>
            )}

            {tab === "eligibility" && (
              <>
                <div className={field}>
                  <Label htmlFor="p-country">{c.elig.country}</Label>
                  <select id="p-country" className={select} value={elig.country} onChange={(e) => setElig({ ...elig, country: e.target.value })}>
                    <option value="">{c.elig.countryNone}</option>
                    {countries.map((x) => (
                      <option key={x.code} value={x.code}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-2">
                  <span className="text-sm font-medium">{c.elig.languages}</span>
                  {elig.languages.map((l, i) => (
                    <div key={i} className="flex gap-2">
                      <select aria-label={c.elig.languages} className={cn(select, "flex-1")} value={l.code} onChange={(e) => setElig({ ...elig, languages: elig.languages.map((x, j) => (j === i ? { ...x, code: e.target.value } : x)) })}>
                        {languages.map((x) => (
                          <option key={x.code} value={x.code}>
                            {x.name}
                          </option>
                        ))}
                      </select>
                      <select aria-label={c.elig.level} className={select} value={l.level} onChange={(e) => setElig({ ...elig, languages: elig.languages.map((x, j) => (j === i ? { ...x, level: e.target.value } : x)) })}>
                        {LANGUAGE_LEVELS.map((lv) => (
                          <option key={lv} value={lv}>
                            {lv === "native" ? c.elig.native : lv}
                          </option>
                        ))}
                      </select>
                      <Button variant="ghost" size="icon" aria-label={c.remove} onClick={() => setElig({ ...elig, languages: elig.languages.filter((_, j) => j !== i) })}>
                        <Trash2 />
                      </Button>
                    </div>
                  ))}
                  <Button variant="outline" className="justify-self-start" onClick={() => setElig({ ...elig, languages: [...elig.languages, { code: "en", level: "B2" }] })}>
                    <Plus /> {c.elig.addLanguage}
                  </Button>
                </div>
                <div className="grid gap-2">
                  <span className="text-sm font-medium">{c.elig.payment}</span>
                  <div className="flex flex-wrap gap-2">
                    {PAYMENT_METHODS.map((m) => {
                      const on = elig.paymentMethods.includes(m);
                      return (
                        <button
                          key={m}
                          type="button"
                          aria-pressed={on}
                          disabled={locked}
                          onClick={() => setElig({ ...elig, paymentMethods: on ? elig.paymentMethods.filter((x) => x !== m) : [...elig.paymentMethods, m] })}
                          className={cn("rounded-full border px-3 py-1.5 text-sm disabled:opacity-50", on ? "border-brand bg-brand-soft text-brand" : "hover:bg-muted")}
                        >
                          {c.elig.methods[m]}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid gap-2">
                  <span className="text-sm font-medium">{c.elig.workAuth}</span>
                  {elig.workAuth.map((w, i) => (
                    <div key={i} className="flex gap-2">
                      <select aria-label={c.elig.workAuthCountry} className={select} disabled={locked} value={w.country} onChange={(e) => setElig({ ...elig, workAuth: elig.workAuth.map((x, j) => (j === i ? { ...x, country: e.target.value } : x)) })}>
                        {countries.map((x) => (
                          <option key={x.code} value={x.code}>
                            {x.name}
                          </option>
                        ))}
                      </select>
                      <Input aria-label={c.elig.workAuthStatus} placeholder={c.elig.workAuthStatus} disabled={locked} value={w.status} onChange={(e) => setElig({ ...elig, workAuth: elig.workAuth.map((x, j) => (j === i ? { ...x, status: e.target.value } : x)) })} />
                      {!locked && (
                        <Button variant="ghost" size="icon" aria-label={c.remove} onClick={() => setElig({ ...elig, workAuth: elig.workAuth.filter((_, j) => j !== i) })}>
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                  ))}
                  {!locked && (
                    <Button variant="outline" className="justify-self-start" onClick={() => setElig({ ...elig, workAuth: [...elig.workAuth, { country: elig.country || "PT", status: "" }] })}>
                      <Plus /> {c.add}
                    </Button>
                  )}
                </div>
                <SaveBar
                  allowFree
                  section="eligibility"
                  payload={() => ({ country: elig.country || null, languages: elig.languages, workAuth: elig.workAuth.filter((w) => w.status.trim()), paymentMethods: elig.paymentMethods })}
                />
              </>
            )}

            {tab === "links" && (
              <>
                <p className="text-sm text-muted-foreground">{c.links.note}</p>
                {links.map((l, i) => (
                  <div key={i} className="flex gap-2">
                    <select aria-label={c.links.type} className={select} disabled={locked} value={l.type} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, type: e.target.value } : x)))}>
                      {LINK_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {c.links.types[t]}
                        </option>
                      ))}
                    </select>
                    <Input aria-label={c.links.url} type="url" placeholder="https://" disabled={locked} value={l.url} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                    {!locked && (
                      <Button variant="ghost" size="icon" aria-label={c.remove} onClick={() => setLinks(links.filter((_, j) => j !== i))}>
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                ))}
                {!locked && (
                  <Button variant="outline" className="justify-self-start" onClick={() => setLinks([...links, { type: "linkedin", url: "" }])}>
                    <Plus /> {c.add}
                  </Button>
                )}
                <SaveBar section="links" payload={() => ({ links: links.filter((l) => l.url.trim()) })} />
              </>
            )}
          </fieldset>
        </section>
      </div>

      <ImportDialog open={importing} onClose={() => setImporting(false)} c={c} paid={paid} onDone={() => router.refresh()} file={file} />
    </div>
  );
}

/** Upload → read → show what was found → save (APP-061 "re-import" and onboarding step 1–2 reuse this). */
export function ImportDialog({ open, onClose, c, paid, onDone, file }: { open: boolean; onClose: () => void; c: Copy; paid: boolean; onDone: () => void; file: { pick: string; hint: string } }) {
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [pending, start] = useTransition();
  const close = () => {
    setDraft(null);
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{draft ? c.importCv.review : c.importCv.title}</DialogTitle>
          <DialogDescription>{draft ? (paid ? c.importCv.replaces : c.importCv.freeOnly) : c.importCv.intro}</DialogDescription>
        </DialogHeader>
        {!draft ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              if (fileTooLarge(fd)) return void toast.error(c.errors.file_too_large);
              start(async () => {
                const r = await callUpload(() => readCvForProfile(fd));
                if (r.ok) setDraft(r.draft);
                else toast.error(c.errors[r.error]);
              });
            }}
            className="grid gap-4"
          >
            <FileDrop label={file.pick} hint={file.hint} required />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>
                {c.importCv.cancel}
              </Button>
              <Button type="submit" disabled={pending} className="bg-brand-button text-white hover:bg-brand-button/90">
                {pending ? c.importCv.reading : c.importCv.read}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <div className="grid gap-3 text-sm">
            <p className="font-medium">
              {c.importCv.found
                .replace("{exp}", String(draft.experiences.length))
                .replace("{edu}", String(draft.education.length))
                .replace("{skills}", String(draft.skills.length))
                .replace("{langs}", String(draft.languages.length))}
            </p>
            {draft.headline && <p className="text-muted-foreground">{draft.headline}</p>}
            <ul className="max-h-48 list-disc overflow-y-auto pl-5 text-muted-foreground">
              {draft.experiences.map((e, i) => (
                <li key={i}>
                  {e.title}
                  {e.company ? ` · ${e.company}` : ""}
                </li>
              ))}
            </ul>
            {draft.confidence === "low" && <p className="rounded-lg bg-warning-soft px-3 py-2 text-warning">{c.importCv.lowConfidence}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>
                {c.importCv.cancel}
              </Button>
              <Button
                disabled={pending}
                className="bg-brand-button text-white hover:bg-brand-button/90"
                onClick={() =>
                  start(async () => {
                    const r = await applyProfileDraft(draft);
                    if (r.ok) {
                      toast.success(c.saved);
                      close();
                      onDone();
                    } else toast.error(c.errors[r.error]);
                  })
                }
              >
                {c.importCv.apply}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
