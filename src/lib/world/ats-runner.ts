/** Helpers of scripts/world-ats-run.ts (own ATS readers for Worldwide Jobs on the world VPS). Pure: no network, no database. */
import type { TECH_SOURCES } from "@/lib/tech-jobs/crawl";
import { isRealRole } from "@/lib/tech-jobs/crawl";
import { htmlToStructuredText } from "@/lib/tech-jobs/text";
import type { WorldInput } from "./store";

export const RUN_ATS = ["greenhouse", "lever", "ashby", "personio", "recruitee", "teamtailor"] as const;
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

/** Union of the lists, lower-cased for Greenhouse/Lever/Ashby (their slugs are case-insensitive), minus the boards the shared host reads. */
export function boardList(ats: Ats, lists: string[][], skip: readonly string[]): string[] {
  const norm = (s: string) => s.trim().toLowerCase();
  const skipSet = new Set(skip.map(norm));
  return [...new Set(lists.flat().map(norm))].filter((s) => /^[a-z0-9][a-z0-9._-]{0,80}$/.test(s) && !skipSet.has(s)).sort();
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

