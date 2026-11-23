import { htmlToText } from "../text";
import type { MarketJob, Workplace } from "../types";

type Input = {
  source: string;
  externalId: string;
  title: string;
  company: string;
  url: string;
  applyUrl?: string;
  location: string;
  remote: boolean;
  workplace?: Workplace;
  countries: string[] | "worldwide";
  postedAt: string | null;
  descriptionHtml: string;
  tags?: string[];
  salary?: string;
  attribution: { name: string; url: string };
};

const isHttpUrl = (u: string) => {
  try {
    return /^https?:$/.test(new URL(u).protocol);
  } catch {
    return false;
  }
};

/** Builds a job with safe defaults; null when it lacks what makes a job (id, title, public link). */
export function makeJob(i: Input): MarketJob | null {
  if (!i.externalId || !i.title || !isHttpUrl(i.url)) return null;
  return {
    id: `${i.source}:${i.externalId}`,
    source: i.source,
    title: i.title.replace(/\s+/g, " ").trim(),
    company: i.company || "Unknown company",
    url: i.url,
    ...(i.applyUrl && isHttpUrl(i.applyUrl) ? { applyUrl: i.applyUrl } : {}),
    location: i.location,
    remote: i.workplace ? i.workplace === "remote" : i.remote,
    workplace: i.workplace ?? (i.remote ? "remote" : "onsite"),
    countries: i.countries,
    postedAt: i.postedAt,
    description: htmlToText(i.descriptionHtml),
    tags: (i.tags ?? []).slice(0, 12),
    ...(i.salary ? { salary: i.salary } : {}),
    attribution: i.attribution,
  };
}

/** Maps raw items one by one: a bad item is skipped, never thrown. */
export function mapSafe<T>(items: unknown[], fn: (item: unknown) => T | null): T[] {
  const out: T[] = [];
  for (const item of items) {
    try {
      const v = fn(item);
      if (v) out.push(v);
    } catch {
      /* skip the bad item */
    }
  }
  return out;
}
