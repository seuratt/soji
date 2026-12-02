"use client";

/** QA I4: one draft per account and device (`soji-cv-create-draft:<account>`); the legacy shared key is removed. */
const DRAFT_PREFIX = "soji-cv-create-draft";
export const draftKey = (account: string) => `${DRAFT_PREFIX}:${account}`;
/** Removes every "Criar o meu CV" draft on this device except `keep` (logout: all; another account opened the page: theirs). */
export function clearCvDrafts(keep?: string) {
  try {
    const ls = window.localStorage;
    for (let i = ls.length - 1; i >= 0; i--) {
      const k = ls.key(i);
      if (k && k.startsWith(DRAFT_PREFIX) && k !== keep) ls.removeItem(k);
    }
  } catch {
    /* storage blocked: nothing kept, nothing to clear */
  }
}
