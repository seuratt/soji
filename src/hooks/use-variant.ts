"use client";

import { useEffect, useSyncExternalStore } from "react";
import { track } from "@/lib/track";

type Config = Record<string, { on: boolean; split: number }>;
const EVENT = "soji-experiments-ready";
let config: Config | null = null;
let loading: Promise<void> | null = null;

function load() {
  if (config || loading) return;
  loading = fetch("/api/experiments")
    .then((r) => r.json())
    .then((c: Config) => {
      config = c;
    })
    .catch(() => {
      config = {};
    })
    .finally(() => window.dispatchEvent(new Event(EVENT)));
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};

function assign(id: string, variants: readonly string[]): string {
  const key = `soji-exp-${id}`;
  try {
    const stored = window.localStorage.getItem(key);
    if (stored && variants.includes(stored)) return stored;
    const split = config?.[id]?.split ?? 50;
    const picked = Math.random() * 100 < split ? variants[1] : variants[0];
    window.localStorage.setItem(key, picked);
    return picked;
  } catch {
    return variants[0];
  }
}

/**
 * Stable per-browser variant for an experiment, no cookies. Until the config has loaded, or when the experiment is off,
 * everyone sees the first variant (the control). Reports `experiment_view` once per session when it is on.
 */
export function useVariant(id: string, variants: readonly [string, string]) {
  useEffect(load, []);
  const variant = useSyncExternalStore(
    subscribe,
    () => (config?.[id]?.on ? assign(id, variants) : variants[0]),
    () => variants[0],
  );
  useEffect(() => {
    if (!config?.[id]?.on) return;
    try {
      const seen = `soji-exp-seen-${id}`;
      if (window.sessionStorage.getItem(seen)) return;
      window.sessionStorage.setItem(seen, "1");
    } catch {
      /* count it anyway */
    }
    track("experiment_view", { experiment: id, variant });
  }, [id, variant]);
  return variant;
}
