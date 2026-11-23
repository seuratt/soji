import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { z } from "zod";
import { profileTerms, coreTerms } from "../relevance";
import type { CvPrefs } from "../prefs";
import type { PackJob } from "../pack";
import { countriesFromLocation } from "./eligibility";
import { fetchText, type FetchLike } from "./http";
import { scoreCandidate } from "./pool";
import { robotsAllows } from "./robots";
import { htmlToText } from "./text";
import type { MarketJob, VerifyResult, Workplace } from "./types";
import { verifyJob } from "./verify";

/** What the scout may send: where to look at a role. Every other fact about the role is read from the page by us, never taken from the scout. */
export const ScoutCandidates = z.object({
  candidates: z.array(z.object({ url: z.string().max(500), title: z.string().max(160), company: z.string().max(120), location: z.string().max(160).optional() })).max(30),
});
export type ScoutCandidate = z.infer<typeof ScoutCandidates>["candidates"][number];

// ----- Safe fetching: the scout is a stranger on the web, so the addresses it names are not trusted -----

const v4 = (ip: string) => ip.split(".").map(Number);
/** True for an address that is not on the public internet (this machine, a private network, link-local, multicast, reserved). */
export function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = v4(ip);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0);
  }
  const x = ip.toLowerCase();
  const mapped = x.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIp(mapped[1]);
  return x === "::" || x === "::1" || x.startsWith("fc") || x.startsWith("fd") || /^fe[89ab]/.test(x) || x.startsWith("ff");
}

export type Resolver = (host: string) => Promise<string[]>;
const defaultResolver: Resolver = async (host) => (await lookup(host, { all: true })).map((a) => a.address);

/** An https address on a public host (no credentials, no odd port, no IP literal, every resolved address public). Throws otherwise. */
export async function assertPublicUrl(raw: string, resolve: Resolver = defaultResolver): Promise<URL> {
  const u = new URL(raw);
  if (u.protocol !== "https:") throw new Error("not_https");
  if (u.username || u.password || (u.port && u.port !== "443")) throw new Error("odd_address");
  const host = u.hostname.toLowerCase();
  if (isIP(host) || host.startsWith("[") || !host.includes(".") || /\.(local|internal|localhost|lan|home|corp)$/.test(host)) throw new Error("not_public");
  const addrs = await resolve(host);
  if (addrs.length === 0 || addrs.some(isPrivateIp)) throw new Error("not_public");
  return u;
}

/** A fetch that checks every address before it connects, including each redirect hop. */
export function guardedFetch(inner: FetchLike = fetch, resolve: Resolver = defaultResolver): FetchLike {
  return (async (input, init) => {
    await assertPublicUrl(typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url, resolve);
    return inner(input, init);
  }) as FetchLike;
}

// ----- Reading a page the scout pointed at -----

const hostOf = (u: string) => new URL(u).hostname.replace(/^www\./, "");
const urlKey = (u: string) => {
  try {
    const x = new URL(u);
    return `${x.host}${x.pathname.replace(/\/$/, "")}`.toLowerCase();
  } catch {
    return u;
  }
};
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Where the work is done, read from the page itself. */
export function workplaceFrom(title: string, text: string): Workplace {
  const t = fold(`${title} ${text.slice(0, 1500)}`);
  if (/\bhybrid\b|hibrido|hybride|\bhybrid\b/.test(t)) return "hybrid";
  if (/\bremote\b|work from home|teletrabalh|remoto|teletravail|homeoffice|home office|fully distributed/.test(t)) return "remote";
  return "onsite";
}

/** The place the scout names is on the page too (so a page cannot be passed off as being somewhere it is not). Remote needs the word "remote" there. */
export function pageConfirms(location: string, workplace: Workplace, text: string): boolean {
  const t = fold(text);
  if (workplace === "remote") return !location.trim() || /\bremote\b|remoto|teletrabalh|teletravail|work from home|anywhere|worldwide/.test(t);
  const parts = fold(location).split(/[,/()-]/).map((p) => p.trim()).filter((p) => p.length >= 3 && p !== "remote");
  return parts.length > 0 && parts.some((p) => t.includes(p));
}

export type IntakeInput = {
  prefs: CvPrefs;
  targetField: string;
  profileText: string;
  types: Workplace[];
  /** Roles already in the pack: a candidate with the same address or the same company and title is not added again. */
  existing: PackJob[];
  candidates: ScoutCandidate[];
  now?: Date;
  fetchImpl?: FetchLike;
  resolve?: Resolver;
  /** Replaceable for tests. */
  verify?: (job: MarketJob, o: { fetchImpl?: FetchLike }) => Promise<VerifyResult>;
};
export type IntakeResult = { accepted: PackJob[]; rejected: Record<string, number> };

const clean = (s: string, max: number) => htmlToText(s, max).replace(/\s+/g, " ").trim();

/**
 * Takes the scout's candidates through the same rules as every other source: a safe address, robots.txt, a readable page that confirms the place,
 * the person's own filters (countries, languages, kind of work, subject) and the live check that the role is still open. What passes joins the pack
 * with the site's own name as its source. Nothing the scout says about a role is kept except where to look.
 */
export async function ingestCandidates(input: IntakeInput): Promise<IntakeResult> {
  const now = input.now ?? new Date();
  const fetchImpl = guardedFetch(input.fetchImpl ?? fetch, input.resolve);
  const verify = input.verify ?? ((job, o) => verifyJob(job, o));
  const terms = profileTerms(input.profileText);
  const core = coreTerms(input.profileText);
  const urls = new Set(input.existing.map((j) => urlKey(j.url)));
  const titles = new Set(input.existing.map((j) => `${fold(j.company)}|${fold(j.title)}`));
  const rejected: Record<string, number> = {};
  const accepted: PackJob[] = [];
  const no = (why: string) => void (rejected[why] = (rejected[why] ?? 0) + 1);

  for (const c of input.candidates.slice(0, 30)) {
    let url: URL;
    try {
      url = await assertPublicUrl(c.url, input.resolve);
    } catch {
      no("unsafe_url");
      continue;
    }
    url.hash = "";
    const title = clean(c.title, 160);
    const company = clean(c.company, 120);
    if (!title || !company) {
      no("missing_title_or_company");
      continue;
    }
    if (urls.has(urlKey(url.toString())) || titles.has(`${fold(company)}|${fold(title)}`)) {
      no("duplicate");
      continue;
    }
    try {
      if (!(await robotsAllows(url.toString(), { fetchImpl }))) {
        no("robots");
        continue;
      }
      let res = await fetchText(url.toString(), { fetchImpl, redirect: "manual", timeoutMs: 8000 });
      for (let hop = 0; hop < 3 && res.status >= 300 && res.status < 400 && res.location; hop++) {
        res = await fetchText(new URL(res.location, url).toString(), { fetchImpl, redirect: "manual", timeoutMs: 8000 });
      }
      if (res.status !== 200) {
        no("unreachable");
        continue;
      }
      const description = htmlToText(res.text, 6000);
      if (description.length < 200) {
        no("no_text");
        continue;
      }
      const location = clean(c.location ?? "", 160);
      const workplace = workplaceFrom(title, description);
      if (!pageConfirms(location, workplace, `${title} ${description}`)) {
        no("place_not_on_page");
        continue;
      }
      const job: MarketJob = {
        id: `scout:${createHash("sha1").update(urlKey(url.toString())).digest("hex").slice(0, 16)}`,
        source: "scout",
        title,
        company,
        url: url.toString(),
        location,
        remote: workplace === "remote",
        workplace,
        countries: countriesFromLocation(location),
        postedAt: null,
        description,
        tags: [],
        attribution: { name: hostOf(url.toString()), url: url.origin },
      };
      if (!scoreCandidate(job, { prefs: input.prefs, targetField: input.targetField, profileText: input.profileText, types: input.types }, terms, now, core)) {
        no("not_a_fit");
        continue;
      }
      const check = await verify(job, { fetchImpl });
      if (!check.ok) {
        no(`closed_or_unverified`);
        continue;
      }
      urls.add(urlKey(job.url));
      titles.add(`${fold(job.company)}|${fold(job.title)}`);
      accepted.push({
        id: job.id,
        source: job.source,
        title: job.title,
        company: job.company,
        url: job.url,
        location: job.location,
        workplace: job.workplace,
        countries: job.countries,
        postedAt: null,
        description: job.description.slice(0, 4000),
        attribution: job.attribution,
        verifiedAt: check.checkedAt,
      });
    } catch {
      no("unreachable");
    }
  }
  return { accepted, rejected };
}
