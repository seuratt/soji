import type { StudioInput } from "@/lib/app/cv-studio";

/**
 * The CV written in the public CV Studio (/cv-review/editor) lives only in this browser until the person has an account;
 * then the App imports it once (cv-draft-import.tsx) and removes it. Nothing is sent before that.
 */
export const PUBLIC_DRAFT_KEY = "soji:cv-studio-draft";
const MAX_AGE_MS = 30 * 24 * 3600_000;

export type PublicDraft = { v: 1; at: number; locale: string; input: StudioInput };

export function readPublicDraft(store: Pick<Storage, "getItem"> | null = typeof window === "undefined" ? null : window.localStorage, now = Date.now()): PublicDraft | null {
  try {
    const raw = store?.getItem(PUBLIC_DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as PublicDraft;
    if (d?.v !== 1 || typeof d.at !== "number" || now - d.at > MAX_AGE_MS || !d.input?.doc) return null;
    return d;
  } catch {
    return null;
  }
}

export function writePublicDraft(input: StudioInput, locale: string, store: Pick<Storage, "setItem"> | null = typeof window === "undefined" ? null : window.localStorage) {
  try {
    store?.setItem(PUBLIC_DRAFT_KEY, JSON.stringify({ v: 1, at: Date.now(), locale, input } satisfies PublicDraft));
  } catch {
    /* private mode or full storage: the draft just is not kept */
  }
}

export function clearPublicDraft(store: Pick<Storage, "removeItem"> | null = typeof window === "undefined" ? null : window.localStorage) {
  try {
    store?.removeItem(PUBLIC_DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

/** A draft with nothing written (opened from "Start from scratch" and left) is never imported. */
export function isEmptyDraft(input: StudioInput): boolean {
  const d = input.doc;
  return !d.headline?.trim() && !d.summary?.trim() && !d.experience?.length && !d.education?.length && !d.skills?.length && !d.languages?.length && !d.certifications?.length && !d.links?.length;
}
