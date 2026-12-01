/** Helpers of scripts/world-ats-run.ts (own ATS readers for Worldwide Jobs on the world VPS). Pure: no network, no database. */
import type { TECH_SOURCES } from "@/lib/tech-jobs/crawl";
import { isRealRole } from "@/lib/tech-jobs/crawl";
import { htmlToStructuredText } from "@/lib/tech-jobs/text";
import type { WorldInput } from "./store";

export const RUN_ATS = ["greenhouse", "lever", "ashby", "personio", "recruitee", "teamtailor", "workable", "bamboohr", "smartrecruiters", "paylocity", "breezy"] as const;
/** ATS whose board ids are case-sensitive (kept as written; duplicates are still found case-insensitively). */
const CASE_SENSITIVE: readonly string[] = ["smartrecruiters"];
export type Ats = (typeof RUN_ATS)[number];

export const KALIL = (ats: string) => `https://raw.githubusercontent.com/kalil0321/ats-scrapers/main/ats-companies/${ats}.csv`;
export const RILEY = (ats: string) => `https://raw.githubusercontent.com/Riley-Dorrington/job-board-aggregator/HEAD/data/${ats}_companies.json`;

/** Board slugs from a kalil CSV (name,slug,url). Names may hold quoted commas, so the slug is the second field from the end. */
export function slugsFromCsv(csv: string): string[] {
  return csv.split(/\r?\n/).slice(1).flatMap((line) => {
    const parts = line.split(",");
    const slug = parts.length >= 3 ? parts[parts.length - 2].replace(/"/g, "").trim() : "";
    return slug ? [slug] : [];
  });
}

/** Board slugs from a Riley JSON list (an array of slugs, or of objects with a slug/token field). */
export function slugsFromJson(data: unknown): string[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((x) => (typeof x === "string" ? [x] : x && typeof x === "object" ? [String((x as Record<string, unknown>).slug ?? (x as Record<string, unknown>).token ?? "")] : [])).filter(Boolean);
}

/** Union of the lists minus the boards the shared host reads. Ids are lower-cased except for case-sensitive ATS. */
export function boardList(ats: Ats, lists: string[][], skip: readonly string[]): string[] {
  const key = (s: string) => s.trim().toLowerCase();
  const keep = CASE_SENSITIVE.includes(ats) ? (s: string) => s.trim() : key;
  const skipSet = new Set(skip.map(key));
  const out = new Map<string, string>();
  for (const s of lists.flat()) {
    const k = key(s);
    if (/^[a-z0-9][a-z0-9._-]{0,80}$/.test(k) && !skipSet.has(k) && !out.has(k)) out.set(k, keep(s));
  }
  return [...out.values()].sort();
}

/** Company names from a kalil CSV (name,slug,url), by lower-cased board id. */
export function namesFromCsv(csv: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const line of csv.split(/\r?\n/).slice(1)) {
    const parts = line.split(",");
    if (parts.length < 3) continue;
    const name = parts.slice(0, -2).join(",").replace(/^"|"$/g, "").replace(/""/g, '"').trim();
    if (name) m.set(parts[parts.length - 2].replace(/"/g, "").trim().toLowerCase(), name);
  }
  return m;
}

/** One board's roles as world inputs: every work mode, talent pools left out. */
export function worldInputs(ats: Ats, board: string, read: Awaited<ReturnType<(typeof TECH_SOURCES)[number]["read"]>>): WorldInput[] {
  return read.jobs.filter((j) => isRealRole(j.title) && j.title.trim() && j.company.trim()).map((j) => ({
    id: j.id, company: j.company, title: j.title, location: j.location, countries: j.countries, url: j.url, applyUrl: j.applyUrl ?? null,
    postedAt: j.postedAt ?? null, source: ats, board: `${ats}:${board}`,
    workMode: j.workplace === "remote" ? "remote" : j.workplace === "hybrid" ? "hybrid" : "onsite", salary: j.salary ?? null,
    description: htmlToStructuredText(read.html.get(j.id.slice(ats.length + 1)) ?? "") || j.description,
  }));
}

