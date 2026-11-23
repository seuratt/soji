"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const KEY = "soji-saved-jobs";
const MAX = 100;
const EVENT = "soji-saved-changed";

export type SavedJob = { slug: string; savedAt: number };

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function parse(raw: string): SavedJob[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x) => x && typeof x.slug === "string") : [];
  } catch {
    return [];
  }
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** Whether localStorage can be written (private windows or blocked site data say no). */
export function canSave() {
  try {
    const k = "soji-probe";
    window.localStorage.setItem(k, "1");
    window.localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

function write(list: SavedJob[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch {
    return false;
  }
}

/** Saved roles live in this browser only (no account); tabs stay in sync through the storage event. */
export function useSavedJobs() {
  const raw = useSyncExternalStore(subscribe, read, () => "[]");
  const saved = useMemo(() => parse(raw), [raw]);

  const toggle = useCallback((slug: string) => {
    const current = parse(read());
    const has = current.some((s) => s.slug === slug);
    const next = has ? current.filter((s) => s.slug !== slug) : [{ slug, savedAt: Date.now() }, ...current];
    return write(next) ? !has : has;
  }, []);

  return { saved, isSaved: (slug: string) => saved.some((s) => s.slug === slug), toggle };
}
