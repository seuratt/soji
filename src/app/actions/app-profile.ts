"use server";

import { ensureCvFromProfile } from "@/lib/app/base-cv";
import { gameProfileCheck } from "@/lib/app/gamification/service";

import { MAX_CV_BYTES, putCv } from "@/lib/app/cv-storage";
import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { PROFILE_LIMITS as L } from "@/lib/app/profile-limits";
import { currentAccess } from "@/lib/app/entitlements-server";
import { PASTE_MAX, PASTE_MIN } from "@/lib/app/onda-a";
import { createRateLimiter } from "@/lib/rate-limit";
import { extractFile, ExtractError } from "@/lib/cv/extract";
import { parseCvStructure } from "@/lib/cv/structure";
import { structureToDraft, type ProfileDraft } from "@/lib/app/profile";
import { deduceFromDraft, type CvDeduced } from "@/lib/app/cv-deduce";
import { escoIndex } from "@/lib/app/esco";
import { resolveOccupation } from "@/lib/app/esco-search";
import { isPickId, PROFESSION_MAX_LEN } from "@/lib/app/profile-profession";
import { asEducation, asExperience, asSeniority, asTitles } from "@/lib/app/profile-wizard";
import {
  excludedPlatformsSchema,
  experienceSchema,
  languagesSchema,
  uniqueLanguages,
  linksSchema,
  paymentMethodsSchema,
  targetFieldSchema,
  targetRolesSchema,
  timezonesSchema,
  workAuthSchema,
} from "@/lib/app/profile-schema";

/**
 * Profile actions (APP-061, used by onboarding APP-060). Spec §5: everyone signed in edits the basics (country, languages);
 * the full professional profile is for paid plans. The uploaded CV is kept privately in ProCvFile (one per account).
 */
export type ProfileResult =
  | { ok: true }
  | {
      ok: false;
      error: "signed_out" | "forbidden" | "invalid" | "rate_limited" | "file_too_large" | "invalid_file_type" | "file_unreadable" | "file_encrypted";
      /** With `invalid` from `saveProfileSection`: the paths the schema rejected ("timezones", "items.2.title"), so the editor marks the fields (APP-529 QA I1). */
      fields?: string[];
    };

const importLimit = createRateLimiter({ limit: 10, windowMs: 3_600_000, globalLimit: 500 });

const ym = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).nullable().optional();
const SECTIONS = {
  about: z.object({ headline: z.string().trim().max(L.headline).nullable().optional(), summary: z.string().trim().max(L.summary).nullable().optional() }),
  // APP-533 QA I2: preferences and eligibility are partial: a field missing from the payload is kept as it is, so a
  // flow that asks only some of them (onboarding) never overwrites the rest with a stale copy.
  preferences: z.object({
    targetRoles: targetRolesSchema.optional(),
    targetField: targetFieldSchema.optional(),
    minHourlyUsd: z.number().int().min(0).max(L.rateMax).nullable().optional(),
    hoursPerWeek: z.number().int().min(L.hoursMin).max(L.hoursMax).nullable().optional(),
    timezones: timezonesSchema.optional(),
    excludedPlatforms: excludedPlatformsSchema.optional(),
  }),
  eligibility: z.object({
    country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).nullable().optional(),
    languages: languagesSchema.optional(),
    workAuth: workAuthSchema.optional(),
    paymentMethods: paymentMethodsSchema.optional(),
  }),
  links: z.object({ links: linksSchema }),
  experience: z.object({ items: z.array(experienceSchema).max(L.experiences) }),
  education: z.object({
    items: z.array(z.object({ school: z.string().trim().min(1).max(L.eduText), degree: z.string().trim().max(L.eduText).nullable().optional(), field: z.string().trim().max(L.eduText).nullable().optional(), startDate: ym, endDate: ym })).max(L.education),
  }),
  skills: z.object({
    skills: z.array(z.object({ name: z.string().trim().min(1).max(L.skillLength), level: z.number().int().min(1).max(5).nullable().optional(), years: z.number().int().min(0).max(60).nullable().optional() })).max(L.skills),
    certificates: z
      .array(z.object({ name: z.string().trim().min(1).max(L.certText), issuer: z.string().trim().max(L.certText).nullable().optional(), date: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/).nullable().optional(), url: z.string().url().max(L.url).nullable().optional() }))
      .max(L.certificates),
  }),
} as const;
export type ProfileSection = keyof typeof SECTIONS;

const json = (v: unknown) => (v === undefined ? undefined : (v as object));
/** Only the keys that came in the payload (undefined = not sent = keep the stored value). */
const present = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const done = (quiet?: boolean): ProfileResult => {
  if (!quiet) revalidatePath("/[locale]/app", "layout");
  return { ok: true };
};

/** Save options. `quiet` (APP-546 wizard): skip the layout revalidation; the wizard moves between steps with the History
 * API, and the router refresh a revalidation triggers would put back the step URL the action started on. Every App page is
 * dynamic, so the next navigation reads fresh data anyway. */
export type SaveOpts = { quiet?: boolean };

export async function saveProfileSection(section: ProfileSection, payload: unknown, opts: SaveOpts = {}): Promise<ProfileResult> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  return saveSectionFor(account, ent.can("profile", "edit"), section, payload, opts);
}

type Account = NonNullable<Awaited<ReturnType<typeof currentAccess>>["account"]>;

/**
 * The save itself. `paid` = may write the full professional profile: a paid plan, or (Onda A, decided on the server only)
 * a free account saving what its own CV brought.
 */
async function saveSectionFor(account: Account, paid: boolean, section: ProfileSection, payload: unknown, opts: SaveOpts): Promise<ProfileResult> {
  const schema = SECTIONS[section];
  if (!schema) return { ok: false, error: "invalid" };
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return { ok: false, error: "invalid", fields: [...new Set(parsed.error.issues.map((i) => i.path.join(".")))] };
  // Basics (country, languages) and what the person looks for (onboarding step 3, UX O1) are open to everyone;
  // every other section needs a paid plan.
  if (section !== "eligibility" && section !== "preferences" && !paid) return { ok: false, error: "forbidden" };
  const id = account.id;
  const upsert = (data: Record<string, unknown>) => appDb().proProfile.upsert({ where: { accountId: id }, update: data, create: { accountId: id, ...data } });

  switch (section) {
    case "about": {
      const d = parsed.data as z.infer<typeof SECTIONS.about>;
      await upsert({ headline: d.headline || null, summary: d.summary || null });
      break;
    }
    case "preferences": {
      const d = parsed.data as z.infer<typeof SECTIONS.preferences>;
      await upsert(present({ targetRoles: d.targetRoles, targetField: d.targetField, minHourlyUsd: d.minHourlyUsd, hoursPerWeek: d.hoursPerWeek, timezones: d.timezones, excludedPlatforms: d.excludedPlatforms }));
      break;
    }
    case "eligibility": {
      const d = parsed.data as z.infer<typeof SECTIONS.eligibility>;
      await upsert(present({ country: d.country, languages: d.languages, ...(paid ? { workAuth: json(d.workAuth), paymentMethods: json(d.paymentMethods) } : {}) }));
      break;
    }
    case "links": {
      await upsert({ links: (parsed.data as z.infer<typeof SECTIONS.links>).links });
      break;
    }
    case "experience": {
      const items = (parsed.data as z.infer<typeof SECTIONS.experience>).items;
      await appDb().$transaction([
        appDb().proExperience.deleteMany({ where: { accountId: id } }),
        appDb().proExperience.createMany({ data: items.map((e, order) => ({ accountId: id, title: e.title, company: e.company || null, startDate: e.startDate ?? null, endDate: e.current ? null : (e.endDate ?? null), current: e.current, bullets: e.bullets, order })) }),
      ]);
      break;
    }
    case "education": {
      const items = (parsed.data as z.infer<typeof SECTIONS.education>).items;
      await appDb().$transaction([
        appDb().proEducation.deleteMany({ where: { accountId: id } }),
        appDb().proEducation.createMany({ data: items.map((e, order) => ({ accountId: id, school: e.school, degree: e.degree || null, field: e.field || null, startDate: e.startDate ?? null, endDate: e.endDate ?? null, order })) }),
      ]);
      break;
    }
    case "skills": {
      const d = parsed.data as z.infer<typeof SECTIONS.skills>;
      const skills = [...new Map(d.skills.map((s) => [s.name.toLowerCase(), s])).values()];
      await appDb().$transaction([
        appDb().proSkill.deleteMany({ where: { accountId: id } }),
        appDb().proSkill.createMany({ data: skills.map((s) => ({ accountId: id, name: s.name, level: s.level ?? null, years: s.years ?? null })) }),
        // SOJI Academy certificates are added automatically and are not edited here.
        appDb().proCertificate.deleteMany({ where: { accountId: id, academyCertId: null } }),
        appDb().proCertificate.createMany({ data: d.certificates.map((c) => ({ accountId: id, name: c.name, issuer: c.issuer || null, date: c.date ?? null, url: c.url ?? null })) }),
      ]);
      break;
    }
  }
  // APP-554: "Perfil completo" milestone (only with the game on; never fails the save).
  await gameProfileCheck(account).catch(() => undefined);
  return done(opts.quiet === true);
}

/** "Acme Labs ( )" / "Acme Labs –" → "Acme Labs": leftovers of a date range the parser split off. */
const cleanCompany = (c: string) => c.replace(/\s*\(\s*[-–—]?\s*\)\s*$/, "").replace(/\s*[-–—|,·]\s*$/, "").trim() || null;

/** Reads an uploaded CV (PDF/DOCX ≤ 5 MB), keeps the file privately and returns a draft for the person to confirm. Nothing else is saved. */
export async function readCvForProfile(fd: FormData): Promise<{ ok: true; draft: ProfileDraft } | Exclude<ProfileResult, { ok: true }>> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!importLimit.check(account.id).ok) return { ok: false, error: "rate_limited" };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "invalid" };
  if (file.size > MAX_CV_BYTES) return { ok: false, error: "file_too_large" };
  const data = new Uint8Array(await file.arrayBuffer());
  try {
    const { type, result } = await extractFile(data);
    const draft = withDeduced(structureToDraft(parseCvStructure(result.text)));
    await putCv(account.id, data, type, file.name);
    return { ok: true, draft };
  } catch (e) {
    if (e instanceof ExtractError) return { ok: false, error: e.code };
    console.error("[app] cv read failed", process.version, e instanceof Error ? `${e.name}: ${e.message}\n${e.stack?.split("\n").slice(0, 4).join("\n")}` : e);
    return { ok: false, error: "file_unreadable" };
  }
}

/**
 * Onda A · "Cola o teu LinkedIn ou escreve sobre ti": the same local CV reader on pasted text (Pedro 2026-12-13: no AI).
 * Nothing is saved; the draft is confirmed like an uploaded CV's.
 */
export async function readCvText(text: string): Promise<{ ok: true; draft: ProfileDraft } | Exclude<ProfileResult, { ok: true }>> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!importLimit.check(account.id).ok) return { ok: false, error: "rate_limited" };
  const t = typeof text === "string" ? text.replace(/\r\n?/g, "\n").trim() : "";
  if (t.length < PASTE_MIN || t.length > PASTE_MAX) return { ok: false, error: "invalid" };
  try {
    return { ok: true, draft: withDeduced(structureToDraft(parseCvStructure(t))) };
  } catch {
    return { ok: false, error: "file_unreadable" };
  }
}

/**
 * Pedro 16/12 ("Só regras + ESCO"): profession (linked to ESCO when it exists there), level, years and schooling, read
 * from the CV for any kind of work. A CV in any of the three ESCO languages is looked up in each; a failed lookup only
 * leaves the profession as free text.
 */
function withDeduced(draft: ProfileDraft): ProfileDraft {
  try {
    const ix = escoIndex();
    const lookup = (title: string) => {
      for (const l of ["pt", "es", "en"]) {
        const h = resolveOccupation(ix, title, l);
        if (h) return { id: h.id, label: h.label };
      }
      return null;
    };
    return { ...draft, deduced: deduceFromDraft(draft, lookup) };
  } catch (e) {
    console.error("[app] cv deduce failed", e instanceof Error ? e.message : e);
    return draft;
  }
}

/** The CV's deductions saved only where the profile has no answer yet (never over what the person chose). Validated: the draft comes back from the browser. */
async function saveDeduced(accountId: string, d: CvDeduced | undefined): Promise<string[]> {
  if (!d || typeof d !== "object") return [];
  const cur = await appDb().proProfile.findUnique({ where: { accountId }, select: { profession: true, professionEsco: true, seniority: true, experience: true, educationLevel: true, targetTitles: true } });
  const data: Record<string, unknown> = {};
  const profession = typeof d.profession === "string" ? d.profession.replace(/\s+/g, " ").trim().slice(0, PROFESSION_MAX_LEN) : "";
  if (!cur?.profession && profession) {
    data.profession = profession;
    data.professionEsco = isPickId(d.professionEsco) ? d.professionEsco : null;
  }
  if (!cur?.seniority && asSeniority(d.seniority)) data.seniority = asSeniority(d.seniority);
  if (!cur?.experience && asExperience(d.experience)) data.experience = asExperience(d.experience);
  if (!cur?.educationLevel && asEducation(d.educationLevel)) data.educationLevel = asEducation(d.educationLevel);
  const titles = asTitles(Array.isArray(d.targetTitles) ? d.targetTitles.slice(0, 3) : []);
  if (!(Array.isArray(cur?.targetTitles) && cur.targetTitles.length) && titles.length) data.targetTitles = titles;
  if (!Object.keys(data).length) return [];
  await appDb().proProfile.upsert({ where: { accountId }, update: data, create: { accountId, ...data } });
  return Object.keys(data).filter((k) => k !== "professionEsco");
}

/** Saves a confirmed draft: everything (replaces experience/education/skills), on every plan. */
export async function applyProfileDraft(draft: ProfileDraft, opts: SaveOpts = {}): Promise<ProfileResult> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  // Pedro 2026-12-13 (end-to-end test): the free plan keeps the whole CV it imports (the match, the jobs for you and the
  // profile need it). Editing the full profile by hand stays Pro (saveProfileSection checks that on its own).
  const paid = true;
  const saveProfileSection = (section: ProfileSection, payload: unknown, o: SaveOpts) => saveSectionFor(account, paid, section, payload, o);
  const langs = languagesSchema.safeParse(uniqueLanguages(draft.languages));
  if (!langs.success) return { ok: false, error: "invalid" };
  const existing = await appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { country: true, headline: true, summary: true, languages: true, links: true } });
  // QA B-02: what the CV does not bring is kept (title, summary, languages, links), never silently wiped.
  const keptLangs = Array.isArray(existing?.languages) ? existing.languages : [];
  const basics = await saveProfileSection("eligibility", { country: existing?.country ?? null, languages: langs.data.length ? langs.data : keptLangs }, opts);
  if (!basics.ok || !paid) return basics;
  const steps: [ProfileSection, unknown][] = [
    ["about", { headline: draft.headline || existing?.headline || null, summary: draft.summary || existing?.summary || null }],
    ["experience", { items: draft.experiences.map((e) => ({ ...e, company: cleanCompany(e.company), current: e.current && !e.endDate })) }],
    ["education", { items: draft.education.map((e) => ({ school: e.school, degree: e.degree || null, startDate: e.startDate, endDate: e.endDate })) }],
    ["links", { links: draft.links.length ? draft.links : Array.isArray(existing?.links) ? existing.links : [] }],
  ];
  for (const [section, payload] of steps) {
    const r = await saveProfileSection(section, payload, opts);
    if (!r.ok) return r;
  }
  const certs = await appDb().proCertificate.findMany({ where: { accountId: account.id, academyCertId: null } });
  // V9 QA M4: a CV with more than the cap keeps the first ones (the cap is the same as in the wizard and the editor).
  const done = await saveProfileSection("skills", { skills: draft.skills.slice(0, L.skills).map((name) => ({ name })), certificates: certs.map((c) => ({ name: c.name, issuer: c.issuer, date: c.date, url: c.url })) }, opts);
  // Pedro 16/12: what the CV says about profession, level, years and schooling fills the answers still empty.
  if (done.ok) await saveDeduced(account.id, draft.deduced).catch((e) => console.error("[app] cv deduce save failed", e instanceof Error ? e.message : e));
  // CV Studio (Pedro 14/12): the imported CV is also an editable CV version (only when the account has none yet).
  if (done.ok) await ensureCvFromProfile(account);
  return done;
}
