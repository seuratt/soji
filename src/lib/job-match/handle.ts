import { MAX_TEXT_CHARS, MIN_TEXT_CHARS, WORLDWIDE } from "@/lib/cv/constants";
import { isCountry } from "@/lib/cv/countries";
import type { ExtractResult } from "@/lib/cv/extract";
import type { JobSection } from "@/lib/job-extras/similar";
import { pickCvText, sameSite } from "./request";
import { runMatch, type MatchResponse } from "./run";
import type { CardJob, PoolJob } from "./score";

type Limiter = { check: (key: string) => { ok: boolean } };

export type MatchLimits = {
  /** Every served request, valid or not, per visitor only (no shared ceiling): stops one sender flooding the job lookups. */
  probes: Limiter;
  /** Real checks (job exists, CV text long enough): per visitor plus a shared ceiling. */
  checks: Limiter;
  /** Reading a file (CPU): per visitor plus a shared ceiling, only for a job that exists. */
  files: Limiter;
};

export type HandleDeps = {
  enabled: () => Promise<boolean>;
  techOn: () => Promise<boolean>;
  sender: (headers: Headers) => string;
  geo: (headers: Headers) => string;
  loadJob: (section: JobSection, slug: string) => Promise<CardJob | null>;
  pool: (country: string) => Promise<PoolJob[] | null>;
  /** The CV readers, loaded only once the cheap checks pass (unpdf/mammoth are heavy). */
  extractor: () => Promise<{ extractFile: (bytes: Uint8Array) => Promise<ExtractResult>; extractPasted: (raw: string) => ExtractResult }>;
  done: (locale: string) => Promise<void>;
  limits: MatchLimits;
};

export type HandleResult = { status: number; body: MatchResponse };

const SECTIONS: JobSection[] = ["ai", "tech", "world"];
const fail = (error: "short" | "unavailable" | "busy", status = 200): HandleResult => ({ status, body: { ok: false, error } });

/**
 * One request to the match card, cheapest checks first. Only a page of this site in a browser is served; the shared ceilings
 * are spent only by requests that are real checks (the role exists and the CV text is long enough), so made-up roles, empty
 * forms or scripts cannot use up the budget of real visitors.
 */
export async function handleMatch(headers: Headers, readForm: () => Promise<FormData>, deps: HandleDeps): Promise<HandleResult> {
  if (!(await deps.enabled())) return fail("unavailable", 404);
  if (!sameSite(headers)) return fail("unavailable", 403);
  const sender = deps.sender(headers);
  if (!deps.limits.probes.check(sender).ok) return fail("busy", 429);

  let fd: FormData;
  try {
    fd = await readForm();
  } catch {
    return fail("short", 400);
  }
  const section = String(fd.get("section") ?? "") as JobSection;
  const slug = String(fd.get("slug") ?? "");
  if (!SECTIONS.includes(section) || !/^[a-z0-9-]{1,191}$/i.test(slug)) return fail("unavailable", 400);
  // Tech & Startups switched off: its roles do not exist for the public, here either.
  if (section === "tech" && !(await deps.techOn())) return fail("unavailable", 404);

  const raw = fd.get("file");
  const file = raw && typeof raw === "object" && raw.size > 0 ? raw : null;
  const pasted = String(fd.get("text") ?? "").slice(0, MAX_TEXT_CHARS * 2);
  if (!file && pasted.trim().length < MIN_TEXT_CHARS) return fail("short");

  const job = await deps.loadJob(section, slug).catch(() => null);
  if (!job) return fail("unavailable");

  if (file && !deps.limits.files.check(sender).ok) return fail("busy", 429);
  const { extractFile, extractPasted } = await deps.extractor();
  const cv = await pickCvText(
    pasted,
    file ? { size: file.size, read: async () => new Uint8Array(await file.arrayBuffer()) } : null,
    extractFile,
    extractPasted,
  );
  if ("error" in cv) return { status: 200, body: { ok: false, error: cv.error } };
  if (!deps.limits.checks.check(sender).ok) return fail("busy", 429);

  const picked = String(fd.get("country") ?? "").toUpperCase();
  const geo = deps.geo(headers);
  const country = picked === WORLDWIDE ? WORLDWIDE : isCountry(picked) ? picked : isCountry(geo) ? geo : WORLDWIDE;
  const res = await runMatch({ text: cv.text.slice(0, MAX_TEXT_CHARS), country, section, slug }, { loadJob: async () => job, pool: deps.pool });
  if (!res.ok) return { status: 200, body: res };
  await deps.done(String(fd.get("locale") ?? ""));
  return { status: 200, body: cv.from === "file" ? { ...res, cv: cv.text.slice(0, MAX_TEXT_CHARS) } : res };
}
