"use server";

import { headers } from "next/headers";
import { trustedClientIp } from "@/lib/client-ip";
import { allowHit } from "@/lib/rate-window";
import { extractFile, extractPasted, ExtractError } from "@/lib/cv/extract";
import { MAX_RESUME_BYTES, MAX_TEXT_CHARS, MIN_TEXT_CHARS } from "@/lib/cv/constants";
import { parseCvStructure } from "@/lib/cv/structure";
import { structureToDoc } from "@/lib/cv/structure-doc";
import { clampDoc } from "@/lib/cv/clamp-doc";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { scoreDoc } from "@/lib/app/cv-score";
import { cleanContact, type Contact, type CvDoc } from "@/lib/cv/render";
import { sectionOfRule } from "@/lib/app/cv-studio";
import { appLocale } from "@/lib/app/copy";
import { getAppSettings } from "@/lib/app/settings";
import type { StudioCheck } from "./app-cv";

/**
 * CV Studio public mode (/cv-review/editor, Pedro 2026-12-14). No account, nothing stored: the uploaded CV is read in
 * memory and turned into an editable draft with the rule-based parser (no AI); the draft lives in the person's browser.
 * The checker gives the score and the first 3 issues; the rest is counted and unlocked with a free account.
 */
const PUBLIC_SHOWN = 3;

async function ipKey(prefix: string) {
  return `${prefix}:${trustedClientIp(await headers())}`;
}

async function studioOn() {
  return (await getAppSettings().catch(() => null))?.cvStudioPublic === true;
}

export type PublicParse = { ok: true; doc: CvDoc; contact: Contact } | { ok: false; error: "off" | "busy" | "size" | "type" | "short" | "scanned" | "failed" };

export async function publicCvFromUpload(form: FormData): Promise<PublicParse> {
  if (!(await studioOn())) return { ok: false, error: "off" };
  if (!allowHit(await ipKey("cvs-parse"), 15, 60 * 60_000)) return { ok: false, error: "busy" };
  try {
    const file = form.get("file");
    const pasted = String(form.get("text") ?? "");
    let text: string;
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_RESUME_BYTES) return { ok: false, error: "size" };
      const { result } = await extractFile(new Uint8Array(await file.arrayBuffer()));
      if (!result.hasTextLayer) return { ok: false, error: "scanned" };
      text = result.text;
    } else {
      if (pasted.length > MAX_TEXT_CHARS * 2) return { ok: false, error: "size" };
      text = extractPasted(pasted).text;
    }
    if (text.trim().length < MIN_TEXT_CHARS) return { ok: false, error: "short" };
    const { doc, contact } = structureToDoc(parseCvStructure(text.slice(0, MAX_TEXT_CHARS)));
    const clean = clampDoc(doc);
    if (!cvDocSchema.safeParse(clean).success) return { ok: false, error: "failed" };
    return { ok: true, doc: clean, contact: cleanContact(contact) };
  } catch (e) {
    if (e instanceof ExtractError) return { ok: false, error: e.code === "invalid_file_type" ? "type" : e.code === "file_too_large" ? "size" : "failed" };
    console.error("[cv-studio] public parse failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "failed" };
  }
}

export async function checkPublicCvDraft(draft: { doc: CvDoc; contact: Contact }, locale: string): Promise<({ ok: true } & StudioCheck) | { ok: false; error: "off" | "busy" | "invalid" }> {
  if (!(await studioOn())) return { ok: false, error: "off" };
  if (!allowHit(await ipKey("cvs-check"), 240, 10 * 60_000)) return { ok: false, error: "busy" };
  const parsed = cvDocSchema.safeParse(draft?.doc);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const ui = appLocale(locale);
  const s = scoreDoc(parsed.data as CvDoc, cleanContact(draft.contact), ui, { field: "other_expert", country: "", goal: null }, ui, 40);
  return {
    ok: true,
    score: s.score,
    insufficient: s.insufficient,
    categories: s.categories,
    findings: s.findings.slice(0, PUBLIC_SHOWN).map((f) => ({ ...f, section: sectionOfRule(f.id) })),
    hidden: Math.max(0, s.findings.length - PUBLIC_SHOWN),
  };
}
