/** Where the work is done. Remote jobs are open to the countries listed; hybrid and on-site ones to the country of the office. */
export type Workplace = "remote" | "hybrid" | "onsite";
export const WORKPLACES: readonly Workplace[] = ["remote", "hybrid", "onsite"];

/** A real, currently listed job from a public source. Never produced by AI. */
export type MarketJob = {
  /** `${source}:${externalId}` */
  id: string;
  source: string;
  title: string;
  company: string;
  /** The public posting page. */
  url: string;
  /** Where to apply, when the source requires a specific link (Himalayas). */
  applyUrl?: string;
  /** Raw location text from the source. */
  location: string;
  remote: boolean;
  /** Absent means remote (everything stored before hybrid and on-site roles were added). */
  workplace?: Workplace;
  /** ISO-3166 alpha-2 codes the job is open to; "worldwide" only when the text really says so. [] = unknown. */
  countries: string[] | "worldwide";
  postedAt: string | null;
  /** The full posting as plain text (max 6000 chars). */
  description: string;
  tags: string[];
  salary?: string;
  attribution: { name: string; url: string };
};

export type SourceDescriptor = {
  id: string;
  name: string;
  url: string;
  /** What the source's terms ask for, and what we do about it. */
  termsNote: string;
};

export type FetchContext = {
  /** Search words from the person's roles, for sources that can search. Ignored by the others. */
  keywords?: string[];
  /** Which kinds of workplace to keep. Absent: remote only. */
  types?: Workplace[];
};

export type Fetcher = {
  source: SourceDescriptor;
  fetch: (ctx?: FetchContext) => Promise<MarketJob[]>;
};

export type VerifyReason = "ok" | "http_error" | "redirected_to_listing" | "closed_text" | "timeout" | "robots" | "blocked";

export type VerifyResult = {
  ok: boolean;
  status: number | null;
  reason: VerifyReason;
  checkedAt: string;
};

/** A candidate that passed the live check today. */
export type VerifiedJob = { job: MarketJob; score: number; check: VerifyResult; verifiedAt: string };
