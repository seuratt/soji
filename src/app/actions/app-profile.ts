"use server";

import { MAX_CV_BYTES, putCv } from "@/lib/app/cv-storage";
import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentAccess } from "@/lib/app/entitlements-server";
import { createRateLimiter } from "@/lib/rate-limit";
import { extractFile, ExtractError } from "@/lib/cv/extract";
import { parseCvStructure } from "@/lib/cv/structure";
import { structureToDraft, type ProfileDraft } from "@/lib/app/profile";
import {
  excludedPlatformsSchema,
  experienceSchema,
  languagesSchema,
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
export type ProfileResult = { ok: true } | { ok: false; error: "signed_out" | "forbidden" | "invalid" | "rate_limited" | "file_too_large" | "invalid_file_type" | "file_unreadable" | "file_encrypted" };

const importLimit = createRateLimiter({ limit: 10, windowMs: 3_600_000, globalLimit: 500 });

const ym = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).nullable().optional();
const SECTIONS = {
  about: z.object({ headline: z.string().trim().max(160).nullable().optional(), summary: z.string().trim().max(4000).nullable().optional() }),
  preferences: z.object({
    targetRoles: targetRolesSchema,
    targetField: targetFieldSchema,
    minHourlyUsd: z.number().int().min(0).max(1000).nullable(),
    hoursPerWeek: z.number().int().min(1).max(80).nullable(),
    timezones: timezonesSchema,
    excludedPlatforms: excludedPlatformsSchema,
  }),
  eligibility: z.object({
    country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).nullable(),
    languages: languagesSchema,
    workAuth: workAuthSchema.optional(),
    paymentMethods: paymentMethodsSchema.optional(),
  }),
  links: z.object({ links: linksSchema }),
  experience: z.object({ items: z.array(experienceSchema).max(30) }),
  education: z.object({
    items: z.array(z.object({ school: z.string().trim().min(1).max(160), degree: z.string().trim().max(160).nullable().optional(), field: z.string().trim().max(160).nullable().optional(), startDate: ym, endDate: ym })).max(15),
  }),
  skills: z.object({
    skills: z.array(z.object({ name: z.string().trim().min(1).max(80), level: z.number().int().min(1).max(5).nullable().optional(), years: z.number().int().min(0).max(60).nullable().optional() })).max(80),
    certificates: z
      .array(z.object({ name: z.string().trim().min(1).max(160), issuer: z.string().trim().max(160).nullable().optional(), date: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/).nullable().optional(), url: z.string().url().max(500).nullable().optional() }))
      .max(30),
  }),
} as const;
export type ProfileSection = keyof typeof SECTIONS;

const json = (v: unknown) => (v === undefined ? undefined : (v as object));
const done = (): ProfileResult => {
  revalidatePath("/[locale]/app", "layout");
  return { ok: true };
};

export async function saveProfileSection(section: ProfileSection, payload: unknown): Promise<ProfileResult> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const schema = SECTIONS[section];
  if (!schema) return { ok: false, error: "invalid" };
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const paid = ent.can("profile", "edit");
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
      await upsert({ targetRoles: d.targetRoles, targetField: d.targetField, minHourlyUsd: d.minHourlyUsd, hoursPerWeek: d.hoursPerWeek, timezones: d.timezones, excludedPlatforms: d.excludedPlatforms });
      break;
    }
    case "eligibility": {
      const d = parsed.data as z.infer<typeof SECTIONS.eligibility>;
      await upsert({ country: d.country, languages: d.languages, ...(paid ? { workAuth: json(d.workAuth ?? []), paymentMethods: json(d.paymentMethods ?? []) } : {}) });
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
  return done();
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
    const draft = structureToDraft(parseCvStructure(result.text));
    await putCv(account.id, data, type, file.name);
    return { ok: true, draft };
  } catch (e) {
    if (e instanceof ExtractError) return { ok: false, error: e.code };
    console.error("[app] cv read failed", process.version, e instanceof Error ? `${e.name}: ${e.message}\n${e.stack?.split("\n").slice(0, 4).join("\n")}` : e);
    return { ok: false, error: "file_unreadable" };
  }
}

/** Saves a confirmed draft. Paid plans: everything (replaces experience/education/skills). Free plan: languages only (basics). */
export async function applyProfileDraft(draft: ProfileDraft): Promise<ProfileResult> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const paid = ent.can("profile", "edit");
  const langs = languagesSchema.safeParse(draft.languages);
  if (!langs.success) return { ok: false, error: "invalid" };
  const existing = await appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { country: true, headline: true, summary: true, languages: true, links: true } });
  // QA B-02: what the CV does not bring is kept (title, summary, languages, links), never silently wiped.
  const keptLangs = Array.isArray(existing?.languages) ? existing.languages : [];
  const basics = await saveProfileSection("eligibility", { country: existing?.country ?? null, languages: langs.data.length ? langs.data : keptLangs });
  if (!basics.ok || !paid) return basics;
  const steps: [ProfileSection, unknown][] = [
    ["about", { headline: draft.headline || existing?.headline || null, summary: draft.summary || existing?.summary || null }],
    ["experience", { items: draft.experiences.map((e) => ({ ...e, company: cleanCompany(e.company), current: e.current && !e.endDate })) }],
    ["education", { items: draft.education.map((e) => ({ school: e.school, degree: e.degree || null, startDate: e.startDate, endDate: e.endDate })) }],
    ["links", { links: draft.links.length ? draft.links : Array.isArray(existing?.links) ? existing.links : [] }],
  ];
  for (const [section, payload] of steps) {
    const r = await saveProfileSection(section, payload);
    if (!r.ok) return r;
  }
  const certs = await appDb().proCertificate.findMany({ where: { accountId: account.id, academyCertId: null } });
  return saveProfileSection("skills", { skills: draft.skills.map((name) => ({ name })), certificates: certs.map((c) => ({ name: c.name, issuer: c.issuer, date: c.date, url: c.url })) });
}
