import type { Fetcher } from "../types";
import { fetchAshby, SOURCE as ashby } from "./ashby";
import { fetchGreenhouse, SOURCE as greenhouse } from "./greenhouse";
import { fetchHimalayas, SOURCE as himalayas } from "./himalayas";
import { fetchJobicy, SOURCE as jobicy } from "./jobicy";
import { fetchLever, SOURCE as lever } from "./lever";
import { fetchWorkable, SOURCE as workable } from "./workable";
import { fetchRemoteOk, SOURCE as remoteok } from "./remoteok";
import { fetchRemotive, SOURCE as remotive } from "./remotive";

// Remotive is left out on purpose: its terms forbid using its jobs to collect signups, which a paid pack could be read as. Re-enable after a human reads them.
export const REMOTIVE_FETCHER: Fetcher = { source: remotive, fetch: fetchRemotive };

/** Employer boards first: when the same job is on an aggregator too, the employer's own posting wins the dedupe. */
export const DEFAULT_FETCHERS: Fetcher[] = [
  { source: greenhouse, fetch: fetchGreenhouse },
  { source: lever, fetch: fetchLever },
  { source: ashby, fetch: fetchAshby },
  { source: workable, fetch: fetchWorkable },
  { source: remoteok, fetch: fetchRemoteOk },
  { source: jobicy, fetch: fetchJobicy },
];

/**
 * Not in the default list: Himalayas job pages answer 403 to every non-browser client (Cloudflare), so its jobs can
 * never pass the live check. Add it back if Himalayas whitelists our user agent.
 */
export const HIMALAYAS_FETCHER: Fetcher = { source: himalayas, fetch: (ctx) => fetchHimalayas(ctx) };
