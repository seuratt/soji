import { factsForTechJob, type JobFacts, type WorkplaceKind } from "@/lib/jobs/facts";
import type { WorkMode } from "./store";

const MODE: Record<WorkMode, WorkplaceKind> = { remote: "REMOTE", hybrid: "HYBRID", onsite: "ONSITE" };

export type WorldFactsInput = {
  title: string;
  location: string;
  /** ISO codes, ["worldwide"], or [] (as stored in WorldJob.countries). */
  countries: string[];
  workMode: WorkMode;
  salary: string | null;
  description: string;
  tags?: string[];
};

/**
 * APP-549 · JobFacts for a Worldwide role (same rules as Tech & Startups, APP-547): the work mode comes from the board's own
 * field; the offices from the location line, and when the line names no city but the board gave countries, one office per
 * country (city unknown). Unknown stays unknown — nothing is guessed.
 */
export function factsForWorldJob(job: WorldFactsInput): JobFacts {
  const f = factsForTechJob({
    title: job.title,
    location: job.location,
    countries: job.workMode === "remote" ? job.countries : [],
    tags: job.tags ?? [],
    salary: job.salary,
    description: job.description,
    workplace: [MODE[job.workMode]],
  });
  const iso = job.countries.filter((c) => /^[A-Z]{2}$/.test(c)).slice(0, 10);
  // QA re-check 30/11: "Hawthorne, CA" or "Austin, TX" — the location parser reads a US state (or a Canadian / Australian
  // province) as a country code (CA → Canada, DE → Germany, IN → India…): 2 657 US roles named Canada locally. When the
  // board's own country list holds exactly one country, every office is in it.
  if (job.workMode !== "remote" && iso.length === 1) {
    f.locations = f.locations.map((l) => (l.country && l.country !== iso[0] ? { ...l, country: iso[0] } : l));
  }
  if (job.workMode !== "remote" && !f.locations.length) {
    if (iso.length) {
      f.locations = iso.map((country) => ({ city: null, country }));
      f.sources.locations = "ats";
    }
  }
  return f;
}
