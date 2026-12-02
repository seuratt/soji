import { prisma } from "@/lib/prisma";

/** The experiments the site can run (roadmap §11). Switching one on or off and its split needs no deploy: it lives in AppSetting. */
export const EXPERIMENTS = [
  { id: "e1-capture-copy", label: "E1 · Capture copy", a: "generic", b: "specific by field/country", metric: "newsletter_signup / alert_capture_view" },
  { id: "e2-apply-top", label: "E2 · Apply at the top", a: "bottom only", b: "top + sticky", metric: "apply_click per job session" },
  { id: "e3-showcase", label: "E3 · Showcase", a: "newest first", b: "mixed by field", metric: "showcase_job_click per home session" },
  { id: "e4-country-landing", label: "E4 · Country landing", a: "/jobs", b: "/jobs/country/{x}", metric: "newsletter_signup + apply_click" },
  { id: "e5-cookie-banner", label: "E5 · Cookie banner", a: "current", b: "compact", metric: "accept rate + mobile engagement" },
  { id: "e7-popup-kind", label: "E7 · Popup kind", a: "CV check", b: "newsletter", metric: "newsletter_signup + cv_submit per 100 sessions (guard-rail: apply_click)" },
  { id: "e6-titles", label: "E6 · Article titles", a: "current", b: "new", metric: "Search Console CTR (3 articles)" },
  { id: "e8-job-titles", label: "E8 · Job page titles", a: "Title (Platform)", b: "Remote Title — $X/h, Where (Platform)", metric: "Search Console CTR of job pages, A vs B, 28 days (pages split by slug, the share is of pages)" },
  // On at 50 % from its first deploy (Pedro, 2026-11-29); switching it off in the admin stores `on: false` and wins.
  { id: "e9-hub-titles", label: "E9 · AI hub titles (EN)", a: "AI training jobs…", b: "AI trainer jobs…", metric: "Search Console CTR of the English AI hubs, A vs B, 28 days (hubs split by slug, the share is of hubs)", defaultOn: true },
] as const;

export type ExperimentId = (typeof EXPERIMENTS)[number]["id"];
export type ExperimentConfig = { on: boolean; split: number };
const KEY = "experiments";

export async function getExperimentConfig(): Promise<Record<string, ExperimentConfig>> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } }).catch(() => null);
  let stored: Record<string, Partial<ExperimentConfig>> = {};
  try {
    stored = row ? JSON.parse(row.value) : {};
  } catch {
    stored = {};
  }
  return Object.fromEntries(
    EXPERIMENTS.map((e) => {
      const s = stored[e.id] ?? {};
      const split = Number(s.split);
      // A stored choice wins; without one, an experiment is off unless the registry starts it on.
      const on = typeof s.on === "boolean" ? s.on : "defaultOn" in e && e.defaultOn === true;
      return [e.id, { on, split: Number.isFinite(split) ? Math.min(100, Math.max(0, split)) : 50 }];
    }),
  );
}

export async function setExperimentConfig(id: string, cfg: ExperimentConfig) {
  if (!EXPERIMENTS.some((e) => e.id === id)) return;
  const all = await getExperimentConfig();
  all[id] = cfg;
  const value = JSON.stringify(all);
  await prisma.appSetting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
}
