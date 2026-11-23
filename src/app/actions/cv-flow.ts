"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parsePrefs } from "@/lib/cv/prefs";
import { cvLocale } from "@/lib/cv/constants";
import { ESCO_URI, cleanStructure, emptyWizard, fieldForTitle, parseCvStructure, parseWizard, prefsFromWizard, type WizardLang, type WizardState } from "@/lib/cv/wizard";
import { analyzeCv } from "@/lib/cv/analyze";
import { extractPasted } from "@/lib/cv/extract";
import { docToText } from "@/lib/cv/render";
import { structureToDoc, toPdfOrder } from "@/lib/cv/structure-doc";
import { isTargetField } from "@/lib/cv/constants";
import type { CvScore } from "@/lib/cv/score";
import type { CvStructure } from "@/lib/cv/structure";

const TOKEN = /^[a-f0-9]{48}$/;
const lang = (l: string): WizardLang => (["en", "pt", "es"].includes(cvLocale(l)) ? (cvLocale(l) as WizardLang) : "en");

async function load(token: string) {
  if (!TOKEN.test(token)) return null;
  const row = await prisma.cvReview.findUnique({ where: { token } });
  return row && row.status !== "PURGED" && !row.paidAt ? row : null;
}

/** Reads the CV into roles, education and skills by rules and opens the wizard state. Safe to call twice: an existing state is kept. */
export async function prepareWizard(token: string): Promise<{ ok: boolean }> {
  const row = await load(token);
  if (!row?.extractedText) return { ok: false };
  const cur = parseWizard(row.wizard, lang(row.reportLocale));
  if (cur.structure) return { ok: true };
  const detected = (["en", "pt", "es"] as const).includes(row.detectedCvLanguage as WizardLang) ? (row.detectedCvLanguage as WizardLang) : lang(row.reportLocale);
  const next: WizardState = { ...emptyWizard(detected), ...cur, language: cur.roles.length ? cur.language : detected, structure: parseCvStructure(row.extractedText) };
  await prisma.cvReview.update({ where: { id: row.id }, data: { wizard: next as unknown as Prisma.InputJsonValue } });
  return { ok: true };
}

/**
 * Saves what the person answered in one step. Everything is validated and cleaned again here; the role also tells the rule checker which area to assume,
 * and the answers feed the matching and the Market Match that already work from the older "prefs".
 */
export async function saveWizard(token: string, patch: Partial<WizardState>): Promise<{ ok: boolean; wizard?: WizardState }> {
  const row = await load(token);
  if (!row) return { ok: false };
  const cur = parseWizard(row.wizard, lang(row.reportLocale));
  const merged = parseWizard({ ...cur, ...patch, structure: patch.structure ? cleanStructure(patch.structure) : cur.structure }, cur.language);
  const mainChanged = merged.roles[0]?.title !== cur.roles[0]?.title;
  const prefs = prefsFromWizard(merged, row.extractedText, parsePrefs(row.prefs as Record<string, unknown> | null));
  const data: Prisma.CvReviewUpdateInput = {
    wizard: merged as unknown as Prisma.InputJsonValue,
    ...(merged.roles[0] ? { targetRoleOrPlatform: merged.roles[0].title.slice(0, 120), targetField: fieldForTitle(merged.roles[0].title) } : {}),
    ...(prefs ? { prefs: prefs as unknown as Prisma.InputJsonValue, goal: prefs.goal } : {}),
  };
  await prisma.cvReview.update({ where: { id: row.id }, data });
  // The fit to the goal and the area-specific checks depend on the role and the answers: run the check again (only the result changes).
  if (mainChanged || patch.where) await (await import("@/lib/cv/process")).reanalyseCv(row.id).catch((e) => console.error("cv wizard: reanalysis failed", e instanceof Error ? e.message : e));
  revalidatePath(`/[locale]/cv-review/w/${token}`, "page");
  return { ok: true, wizard: merged };
}

const escoCache = new Map<string, { at: number; items: { title: string; uri?: string }[] }>();

/** Occupation names from the European ESCO classification, for the role step. Only the typed words leave our server; any failure just returns no suggestions. */
export async function searchOccupations(q: string, language: string): Promise<{ title: string; uri?: string }[]> {
  const text = String(q ?? "").replace(/[^\p{L}\p{N} &/+.'-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  if (text.length < 3) return [];
  const l = lang(language);
  const key = `${l}:${text.toLowerCase()}`;
  const hit = escoCache.get(key);
  if (hit && Date.now() - hit.at < 3_600_000) return hit.items;
  try {
    const res = await fetch(`https://ec.europa.eu/esco/api/search?text=${encodeURIComponent(text)}&type=occupation&language=${l}&limit=8`, { signal: AbortSignal.timeout(4000), headers: { accept: "application/json" } });
    if (!res.ok) return [];
    const j = (await res.json()) as { _embedded?: { results?: { title?: string; uri?: string }[] } };
    const seen = new Set<string>();
    const items = (j._embedded?.results ?? [])
      .map((r) => ({ title: String(r.title ?? "").trim(), uri: String(r.uri ?? "") }))
      .filter((r) => r.title.length >= 3 && r.title.length <= 80 && !seen.has(r.title.toLowerCase()) && !!seen.add(r.title.toLowerCase()))
      .map((r) => ({ title: r.title, ...(ESCO_URI.test(r.uri) ? { uri: r.uri } : {}) }));
    if (escoCache.size > 500) escoCache.clear();
    escoCache.set(key, { at: Date.now(), items });
    return items;
  } catch {
    return [];
  }
}

const skillCache = new Map<string, { at: number; items: string[] }>();

/** Skills the European classification lists for the main role, for the skills step. They are suggestions: the person ticks only what is true. */
export async function escoSkills(token: string): Promise<string[]> {
  const row = await load(token);
  if (!row) return [];
  const w = parseWizard(row.wizard, lang(row.reportLocale));
  // A role taken from the CV has no ESCO address yet: the closest occupation to its title gives it.
  let uri = w.roles[0]?.uri;
  if (!uri && w.roles[0]) uri = (await searchOccupations(w.roles[0].title, w.language))[0]?.uri;
  if (!uri || !ESCO_URI.test(uri)) return [];
  const key = `${w.language}:${uri}`;
  const hit = skillCache.get(key);
  if (hit && Date.now() - hit.at < 6 * 3_600_000) return hit.items;
  try {
    const res = await fetch(`https://ec.europa.eu/esco/api/resource/occupation?uri=${encodeURIComponent(uri)}&language=${w.language}`, { signal: AbortSignal.timeout(5000), headers: { accept: "application/json" } });
    if (!res.ok) return [];
    const j = (await res.json()) as { _links?: { hasEssentialSkill?: { title?: string }[]; hasOptionalSkill?: { title?: string }[] } };
    const titles = [...(j._links?.hasEssentialSkill ?? []), ...(j._links?.hasOptionalSkill ?? [])].map((x) => String(x.title ?? "").trim());
    const seen = new Set<string>();
    const items = titles.filter((t) => t.length >= 3 && t.length <= 40 && t.split(/\s+/).length <= 5 && !seen.has(t.toLowerCase()) && !!seen.add(t.toLowerCase())).slice(0, 14);
    if (skillCache.size > 200) skillCache.clear();
    skillCache.set(key, { at: Date.now(), items });
    return items;
  } catch {
    return [];
  }
}

function textOf(row: { country: string; targetField: string; prefs: unknown }, s: CvStructure, order: string[]) {
  const { doc, contact } = structureToDoc(s);
  const goal = (row.prefs as { goal?: "ai_training" | "remote_general" | "both" | "unsure" } | null)?.goal ?? null;
  const field = isTargetField(row.targetField) ? row.targetField : "other_expert";
  return analyzeCv(extractPasted(docToText(doc, contact, toPdfOrder(order)).padEnd(220, " ")), { field, country: row.country, fileType: "text", goal });
}

/**
 * The score of the working CV, with the same rules as a new check. The change is measured against the original CV read the same way (as text),
 * so file-only checks (pages, size, name) never move it; the person sees the official score plus the change. Stores nothing.
 */
export async function scoreWizard(token: string, structure: CvStructure, order: string[]): Promise<{ ok: boolean; score?: number; delta?: number; open?: { id: string; points: number }[] }> {
  const row = await load(token);
  const official = (row?.ruleResult as unknown as (CvScore & { cvLanguage?: string }) | null) ?? null;
  if (!row?.extractedText || !official || official.version < 3) return { ok: false };
  const base = analyzeCv(extractPasted(row.extractedText), { field: isTargetField(row.targetField) ? row.targetField : "other_expert", country: row.country, fileType: "text", goal: (row.prefs as { goal?: "ai_training" | "remote_general" | "both" | "unsure" } | null)?.goal ?? null });
  const now = textOf(row, cleanStructure(structure), order);
  const delta = now.score - base.score;
  return { ok: true, score: Math.max(0, Math.min(100, official.score + delta)), delta, open: (now.ledger ?? []).filter((l) => l.category !== "E").map((l) => ({ id: l.id, points: l.effective })) };
}

/**
 * Market Match after payment: the kinds of workplace to search (remote, hybrid, on-site). The first time it only releases the request to the analysis;
 * a change after that rebuilds the pack, which the owner then sees in the admin.
 */
export async function saveJobTypes(token: string, types: string[]): Promise<{ ok: boolean }> {
  if (!TOKEN.test(token)) return { ok: false };
  const row = await prisma.cvReview.findUnique({ where: { token } });
  if (!row || !row.paidAt || row.refundedAt || row.tier !== 2 || !["QUEUED_PAID", "ANALYZING_PAID", "REVIEW_PENDING_PAID"].includes(row.status)) return { ok: false };
  const cur = parseWizard(row.wizard, lang(row.reportLocale));
  const next = parseWizard({ ...cur, jobTypes: (Array.isArray(types) ? types : []).slice(0, 3), jobTypesChosen: true }, cur.language);
  const changed = JSON.stringify([...next.jobTypes].sort()) !== JSON.stringify([...cur.jobTypes].sort());
  await prisma.cvReview.update({ where: { id: row.id }, data: { wizard: next as unknown as Prisma.InputJsonValue } });
  // The pack was built with the default (remote) when the payment arrived: another choice needs a new one before the analysis starts.
  if (changed) void import("@/lib/cv/pack").then((m) => m.buildPack(row.id, { rebuild: true })).catch(() => {});
  revalidatePath(`/[locale]/cv-review/r/${token}`, "page");
  return { ok: true };
}
