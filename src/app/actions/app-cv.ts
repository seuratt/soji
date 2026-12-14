"use server";

import { gameCvEdit } from "@/lib/app/gamification/service";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { requireFeature, currentAccess, AppAccessError } from "@/lib/app/entitlements-server";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { CV_DOC_LIMITS } from "@/lib/cv/cv-limits";
import { buildBaseDoc } from "@/lib/app/base-cv";
import { appLocale } from "@/lib/app/copy";
import { CV_COPY } from "@/lib/app/copy-cv";
import { scoreDoc, type DocScore } from "@/lib/app/cv-score";
import { loadScoreCtx, scoreFields } from "@/lib/app/cv-score-ctx";
import { isCvTemplate } from "@/lib/cv/pdf";
import { isCvAccent, isCvDocLocale, normalizeOrder } from "@/lib/cv/cv-options";
import { cleanContact, versionContact, type Contact, type CvDoc } from "@/lib/cv/render";
import { sectionOfRule, type StudioSection } from "@/lib/app/cv-studio";
import { nextCopyLabel } from "@/lib/app/cv-rows";

/** CV versions (APP-063). Writing needs `cvVersions:edit` (paid plans); every action checks the row belongs to the account. */
export type CvResult = { ok: true; id?: string } | { ok: false; error: "signed_out" | "forbidden" | "not_found" | "invalid" | "limit" | "damaged" };
const MAX_VERSIONS = 20;

async function guard() {
  try {
    const { account } = await requireFeature("cvVersions", "edit");
    return account;
  } catch (e) {
    if (e instanceof AppAccessError) return e.reason;
    throw e;
  }
}
const done = (id?: string): CvResult => {
  revalidatePath("/[locale]/app/profile", "page");
  return { ok: true, id };
};

/**
 * New version built from the current profile (the "base" CV), in the language the person picks (spec 2026-11-12 §1;
 * English by default: the jobs are remote). Titles, "Present" and language names follow that language.
 */
export async function createVersionFromProfile(label: string, docLocale: string = "en"): Promise<CvResult> {
  const account = await guard();
  if (typeof account === "string") return { ok: false, error: account };
  if (!isCvDocLocale(docLocale)) return { ok: false, error: "invalid" };
  if ((await appDb().cvVersion.count({ where: { accountId: account.id } })) >= MAX_VERSIONS) return { ok: false, error: "limit" };
  const c = CV_COPY[appLocale(account.locale)];
  const id = account.id;
  const doc = await buildBaseDoc(id, docLocale);
  const row = await appDb().cvVersion.create({
    data: { accountId: id, label: (label.trim() || `${c.baseLabel} · ${docLocale.toUpperCase()}`).slice(0, 80), source: "BASE", locale: docLocale, doc, ...(await scoreFields(account, doc, docLocale)) },
  });
  return done(row.id);
}

/**
 * Brings a CV written in the public CV Studio (/cv-review/editor, kept in the browser until then) into the App as a new
 * version, after the person signs up or signs in. Same checks as a save: schema, model, colour, contact.
 */
export async function importCvDraft(input: { label?: string; doc: CvDoc; template?: string; sectionOrder?: string[]; contact?: Contact | null; accent?: string | null; locale?: string }): Promise<CvResult> {
  const account = await guard();
  if (typeof account === "string") return { ok: false, error: account };
  const parsed = cvDocSchema.safeParse(input?.doc);
  if (!parsed.success) return { ok: false, error: "invalid" };
  if (input.template !== undefined && !isCvTemplate(input.template)) return { ok: false, error: "invalid" };
  if (input.accent != null && !isCvAccent(input.accent)) return { ok: false, error: "invalid" };
  if ((await appDb().cvVersion.count({ where: { accountId: account.id } })) >= MAX_VERSIONS) return { ok: false, error: "limit" };
  const docLocale = input.locale && isCvDocLocale(input.locale) ? input.locale : "en";
  const doc = parsed.data as CvDoc;
  const contact = input.contact ? cleanContact(input.contact) : null;
  const row = await appDb().cvVersion.create({
    data: {
      accountId: account.id,
      label: (input.label?.trim() || "CV · SOJI").slice(0, 80),
      source: "MANUAL",
      locale: docLocale,
      doc: doc as object,
      ...(input.template ? { template: input.template } : {}),
      ...(input.sectionOrder ? { sectionOrder: normalizeOrder(input.sectionOrder) } : {}),
      ...(contact ? { contact: contact as object } : {}),
      accent: input.accent ?? null,
      ...(await scoreFields(account, doc, docLocale, undefined, contact ?? undefined)),
    },
  });
  return done(row.id);
}

export async function duplicateVersion(id: string): Promise<CvResult> {
  const account = await guard();
  if (typeof account === "string") return { ok: false, error: account };
  const v = await appDb().cvVersion.findFirst({ where: { id, accountId: account.id } });
  if (!v) return { ok: false, error: "not_found" };
  const names = (await appDb().cvVersion.findMany({ where: { accountId: account.id }, select: { label: true } })).map((x) => x.label);
  if (names.length >= MAX_VERSIONS) return { ok: false, error: "limit" };
  const row = await appDb().cvVersion.create({
    data: { accountId: account.id, label: nextCopyLabel(v.label, names), source: "MANUAL", locale: v.locale, doc: v.doc as object, template: v.template, ...(v.contact ? { contact: v.contact as object } : {}), accent: v.accent, score: v.score, scoreAt: v.scoreAt },
  });
  return done(row.id);
}

/**
 * Saves edits to a version. The document is validated against the CV schema (same limits as the CV Review); the score is
 * recalculated whenever the text changes. The model (template) must be one the builder knows (CV_TEMPLATES); the accent one of CV_ACCENTS or null.
 */
export async function updateVersion(id: string, input: { label?: string; doc?: CvDoc; template?: string; sectionOrder?: string[]; contact?: Contact | null; accent?: string | null }): Promise<CvResult> {
  const account = await guard();
  if (typeof account === "string") return { ok: false, error: account };
  const v = await appDb().cvVersion.findFirst({ where: { id, accountId: account.id } });
  if (!v) return { ok: false, error: "not_found" };
  const data: { label?: string; doc?: object; template?: string; sectionOrder?: string[]; score?: number | null; scoreAt?: Date | null; contact?: object; accent?: string | null } = {};
  if (input.accent !== undefined) {
    if (input.accent !== null && !isCvAccent(input.accent)) return { ok: false, error: "invalid" };
    data.accent = input.accent;
  }
  // CV Studio: each CV keeps its own contact block (cleaned like the CV Review's; an empty block means "none").
  if (input.contact !== undefined) data.contact = cleanContact(input.contact ?? {});
  if (input.sectionOrder !== undefined) data.sectionOrder = normalizeOrder(input.sectionOrder);
  if (input.label !== undefined) {
    const label = input.label.trim().slice(0, CV_DOC_LIMITS.label);
    if (!label) return { ok: false, error: "invalid" };
    data.label = label;
  }
  if (input.template !== undefined) {
    if (!isCvTemplate(input.template)) return { ok: false, error: "invalid" };
    data.template = input.template;
  }
  if (input.doc !== undefined) {
    // CV Studio (Pedro 14/12): the person edits everything in their own CV (employers, titles, dates, education…);
    // the schema's limits still apply. The AI keeps using only what the CV says.
    const parsed = cvDocSchema.safeParse(input.doc);
    if (!parsed.success) return { ok: false, error: "invalid" };
    data.doc = parsed.data;
    Object.assign(data, await scoreFields(account, parsed.data as CvDoc, v.locale, undefined, data.contact ? (data.contact as Contact) : versionContact(v.contact, account)));
  }
  await appDb().cvVersion.update({ where: { id }, data });
  // APP-554 M8: the CV mission counts only a saved edit that changes the content.
  if (data.doc) await gameCvEdit(account as { id: string; email?: string; timezone?: string }, JSON.stringify(data.doc) !== JSON.stringify(v.doc)).catch(() => undefined);
  return done(id);
}

export async function deleteVersion(id: string): Promise<CvResult> {
  const account = await guard();
  if (typeof account === "string") return { ok: false, error: account };
  const r = await appDb().cvVersion.deleteMany({ where: { id, accountId: account.id } });
  if (!r.count) return { ok: false, error: "not_found" };
  await appDb().$transaction([
    appDb().proApplication.updateMany({ where: { accountId: account.id, cvVersionId: id }, data: { cvVersionId: null } }),
    appDb().cvVersion.updateMany({ where: { accountId: account.id, parentId: id }, data: { parentId: null } }),
    appDb().aiCvRequest.updateMany({ where: { accountId: account.id, resultVersionId: id }, data: { resultVersionId: null } }),
  ]);
  return done();
}

/**
 * "Analyse this version" (spec §10.3): the same rule findings as the CV check, on the version's own text. No AI and it does not
 * use the free plan's monthly check counter. Allowed to anyone who can see versions (read-only included).
 */
export async function analyzeVersion(id: string): Promise<({ ok: true } & DocScore) | { ok: false; error: "signed_out" | "forbidden" | "not_found" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!ent.can("cvVersions", "view")) return { ok: false, error: "forbidden" };
  const v = await appDb().cvVersion.findFirst({ where: { id, accountId: account.id } });
  const parsed = v ? cvDocSchema.safeParse(v.doc) : null;
  if (!v || !parsed?.success) return { ok: false, error: "not_found" };
  const s = scoreDoc(parsed.data as CvDoc, versionContact(v.contact, account), v.locale, await loadScoreCtx(account.id), appLocale(account.locale));
  // Keep the stored score in step with what the person sees (versions made before scoring existed).
  if (v.score !== s.score && ent.can("cvVersions", "edit")) await appDb().cvVersion.update({ where: { id }, data: { score: s.score, scoreAt: s.score === null ? null : new Date() } });
  return { ok: true, ...s };
}

/** A checker finding for the CV Studio's Check tab, with the Write section where it is fixed. */
export type StudioFinding = { id: string; severity: "critical" | "warning" | "info"; title: string; why: string; fix: string; section: StudioSection };
export type StudioCheck = { score: number | null; insufficient: boolean; categories: { key: string; score: number; max: number }[]; findings: StudioFinding[]; /** Public checker: issues not shown until the person has an account. */ hidden?: number };

/**
 * CV Studio "Verificar": the CV Review rule engine on the UNSAVED draft (nothing is stored), every finding with the section
 * where it is fixed. Same engine and texts as "Analisar esta versão"; the draft is validated against the CV schema first.
 */
export async function checkCvDraft(id: string, draft: { doc: CvDoc; contact: Contact }): Promise<({ ok: true } & StudioCheck) | { ok: false; error: "signed_out" | "forbidden" | "not_found" | "invalid" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!ent.can("cvVersions", "view")) return { ok: false, error: "forbidden" };
  const v = await appDb().cvVersion.findFirst({ where: { id, accountId: account.id }, select: { locale: true } });
  if (!v) return { ok: false, error: "not_found" };
  const parsed = cvDocSchema.safeParse(draft?.doc);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const s = scoreDoc(parsed.data as CvDoc, cleanContact(draft.contact), v.locale, await loadScoreCtx(account.id), appLocale(account.locale), 40);
  return { ok: true, ...s, findings: s.findings.map((f) => ({ ...f, section: sectionOfRule(f.id) })) };
}
