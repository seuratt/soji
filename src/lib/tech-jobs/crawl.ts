import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slugify";
import { fetchText } from "@/lib/cv/market/http";
import { asArray, isRecord, str } from "@/lib/cv/market/text";
import type { MarketJob } from "@/lib/cv/market/types";
import { parseGreenhouse } from "@/lib/cv/market/sources/greenhouse";
import { parseLever } from "@/lib/cv/market/sources/lever";
import { parseAshby } from "@/lib/cv/market/sources/ashby";
import { ASHBY_BOARDS, GREENHOUSE_BOARDS, LEVER_BOARDS } from "@/lib/cv/market/sources/ats-companies";
import { htmlToStructuredText, wordCount } from "./text";
import { parsePersonio, parseRecruitee, readSmartRecruiters, type Load, type Read } from "./sources/extra";
import { TECH_EXTRA } from "./sources/boards";
import { TECH_WAVE2 } from "@/lib/cv/market/sources/tech-wave2";
import { groupClones, mergeGroup, type CloneInput } from "./clones";
import { Prisma } from "@prisma/client";
import { areaOf, regionsOf } from "./classify";
import { factsForTechJob } from "@/lib/jobs/facts";
import type { Workplace } from "@/lib/cv/market/types";
import { worldEnabled } from "@/lib/world/db";
import { qualified, syncWorldBoard, type WorldBoardResult, type WorldInput } from "@/lib/world/store";

/** Greenhouse, Lever and Ashby give every work mode in one read: remote roles go to Tech & Startups, the rest to Worldwide Jobs. */
const ALL_MODES: Workplace[] = ["remote", "hybrid", "onsite"];

/**
 * Tech & Startups crawl (spec ESPECIFICACAO_STARTUP_JOBS_2026-11-25 §15–16). Reads the employers' own public job boards,
 * remote roles only, one request per second per host (fetchText), in slices that fit one cron call. Each source keeps a
 * cursor; a role missing from 2 successful reads of its board in a row is closed. A board that fails to load changes nothing.
 */
type RawSource = {
  id: string;
  boards: readonly string[];
  /** Reads one board: its remote roles and each role's full HTML by `${board}:${id}`. Throws when the board cannot be read. */
  read: (board: string, load: Load) => Promise<Read>;
};

const lever = (raw: Record<string, unknown>) => [
  str(raw.description),
  ...asArray(raw.lists).flatMap((l) => (isRecord(l) ? [`<h3>${str(l.text)}</h3><ul>${str(l.content)}</ul>`] : [])),
  str(raw.additional),
].join("\n");

/** Greenhouse/Lever/Ashby: one JSON document per board, parsed by the Market Match parsers. */
const jsonBoard = (url: (b: string) => string, items: (d: unknown) => unknown[], parse: (b: string, d: unknown) => MarketJob[], html: (r: Record<string, unknown>) => string) =>
  async (board: string, load: Load): Promise<Read> => {
    const data = await load(url(board));
    return {
      jobs: parse(board, data),
      html: new Map<string, string>(items(data).flatMap((r): [string, string][] => (isRecord(r) ? [[`${board}:${str(r.id)}`, html(r)]] : []))),
    };
  };

export const TECH_SOURCES: RawSource[] = ([
  { id: "greenhouse", boards: [...GREENHOUSE_BOARDS, ...TECH_EXTRA.greenhouse, ...TECH_WAVE2.greenhouse],
    read: jsonBoard((b) => `https://boards-api.greenhouse.io/v1/boards/${b}/jobs?content=true`, (d) => (isRecord(d) ? asArray(d.jobs) : []), (b, d) => parseGreenhouse(b, d, ALL_MODES), (r) => str(r.content)) },
  { id: "lever", boards: [...LEVER_BOARDS, ...TECH_EXTRA.lever, ...TECH_WAVE2.lever],
    read: jsonBoard((b) => `https://api.lever.co/v0/postings/${b}?mode=json`, (d) => asArray(d), (b, d) => parseLever(b, d, ALL_MODES), lever) },
  { id: "ashby", boards: [...ASHBY_BOARDS, ...TECH_EXTRA.ashby, ...TECH_WAVE2.ashby],
    read: jsonBoard((b) => `https://api.ashbyhq.com/posting-api/job-board/${b}?includeCompensation=true`, (d) => (isRecord(d) ? asArray(d.jobs) : []), (b, d) => parseAshby(b, d, ALL_MODES), (r) => str(r.descriptionHtml) || str(r.descriptionPlain)) },
  { id: "personio", boards: TECH_EXTRA.personio, read: async (b: string, load: Load) => parsePersonio(b, String(await load(`https://${b}.jobs.personio.de/xml?language=en`, "text"))) },
  { id: "recruitee", boards: TECH_EXTRA.recruitee, read: async (b: string, load: Load) => parseRecruitee(b, await load(`https://${b}.recruitee.com/api/offers/`)) },
  { id: "smartrecruiters", boards: TECH_EXTRA.smartrecruiters, read: (b: string, load: Load) => readSmartRecruiters(b, load) },
] satisfies RawSource[]).filter((s) => s.boards.length > 0);

/** Boards whose employer asked to be removed (`source:board`). Removal within 48 h of a request (spec §16, condition 6). */
export const TECH_JOBS_OPT_OUT: readonly string[] = [];

/** Talent pools and "send us your CV" postings are not open roles: they never get a page. */
const NOT_A_ROLE = /talent (community|pool|network)|general application|open application|future (opportunit|role)|spontaneous application|unsolicited application|expression of interest|don.t see (a|the|your)|not seeing (a|the|your)|initiativbewerbung|spontanbewerbung|candidature spontan[ée]e|candidatura espont[áa]nea|candidatura spontanea|open sollicitatie/i;
export const isRealRole = (title: string) => !NOT_A_ROLE.test(title);

export const techSlug = (title: string, company: string, externalId: string) =>
  [slugify(title).slice(0, 80), slugify(company).slice(0, 40), createHash("sha256").update(externalId).digest("hex").slice(0, 6)]
    .filter(Boolean).join("-");

export type BoardResult = { board: string; ok: boolean; open: number; added: number; closed: number; world?: WorldBoardResult };

/** Reads one board and reconciles it with the table. Exported for tests (fetch is injected). */
export async function syncBoard(source: RawSource, board: string, load: Load, now = new Date()): Promise<BoardResult> {
  const key = `${source.id}:${board}`;
  let read: Read;
  try {
    read = await source.read(board, load);
  } catch {
    return { board: key, ok: false, open: 0, added: 0, closed: 0 };
  }
  const optedOut = TECH_JOBS_OPT_OUT.includes(key);
  const htmlById = read.html;
  const jobs = optedOut ? [] : read.jobs.filter((j) => j.workplace === "remote" && isRealRole(j.title));
  type Item = CloneInput & { job: (typeof jobs)[number] };
  const items: Item[] = jobs.map((job) => ({
    job, id: job.id, company: job.company, title: job.title, location: job.location, countries: job.countries, url: job.url,
    applyUrl: job.applyUrl ?? null, postedAt: job.postedAt ?? null,
    description: htmlToStructuredText(htmlById.get(job.id.slice(source.id.length + 1)) ?? "") || job.description,
  }));
  // Copies of one role (one per country or city) become a single role; the row already stored keeps its page.
  const stored = new Set((await prisma.techJob.findMany({ where: { board: key, externalId: { in: items.length ? items.map((i) => i.id) : ["-"] } }, select: { externalId: true } })).map((r) => r.externalId));
  const groups = groupClones(items).map((g) => mergeGroup(g, stored));
  let added = 0;
  for (const g of groups) {
    const job = g.primary.job;
    const description = g.primary.description;
    const countries = g.countries === "worldwide" ? ["worldwide"] : g.countries;
    const fields = {
      source: source.id, board: key, company: job.company.slice(0, 160), title: g.title.slice(0, 300), url: job.url.slice(0, 1000),
      applyUrl: job.applyUrl?.slice(0, 1000) ?? null, location: g.location.slice(0, 300),
      countries, postedAt: g.postedAt ? new Date(g.postedAt) : null,
      description, words: wordCount(description), tags: job.tags, salary: job.salary?.slice(0, 160) ?? null,
      area: areaOf(g.title), regions: regionsOf(countries),
      variants: g.variants ?? Prisma.DbNull,
      // APP-547 · structured facts for matching (ATS tags and fields first, then explicit phrases in the posting).
      facts: factsForTechJob({
        title: g.title, location: g.location, countries,
        tags: job.tags, salary: job.salary ?? null, description,
      }) as unknown as Prisma.InputJsonValue,
      lastSeenAt: now, missCount: 0, closedAt: null,
    };
    const existing = await prisma.techJob.findUnique({ where: { externalId: job.id }, select: { id: true } });
    if (existing) await prisma.techJob.update({ where: { id: existing.id }, data: fields });
    else {
      await prisma.techJob.create({ data: { externalId: job.id, slug: techSlug(g.title, job.company, job.id), firstSeenAt: now, ...fields } });
      added++;
    }
  }
  // Copies stored as separate roles before grouping close now: they are part of the grouped role.
  const absorbed = groups.flatMap((g) => g.absorbed);
  let closed = 0;
  if (absorbed.length) closed += (await prisma.techJob.updateMany({ where: { board: key, closedAt: null, externalId: { in: absorbed } }, data: { closedAt: now, missCount: 2 } })).count;
  const seen = [...groups.map((g) => g.primary.id), ...absorbed];
  const missing = await prisma.techJob.findMany({ where: { board: key, closedAt: null, externalId: { notIn: seen.length ? seen : ["-"] } }, select: { id: true, missCount: true } });
  for (const m of missing) {
    const missCount = optedOut ? 2 : m.missCount + 1;
    await prisma.techJob.update({ where: { id: m.id }, data: { missCount, ...(missCount >= 2 && { closedAt: now }) } });
    if (missCount >= 2) closed++;
  }
  // Worldwide Jobs: the same read, hybrid and on-site roles. A failure there never changes the Tech & Startups result.
  let world: WorldBoardResult | undefined;
  if (worldEnabled() && !optedOut) {
    const others: WorldInput[] = read.jobs
      .filter((j) => j.workplace && j.workplace !== "remote" && isRealRole(j.title) && qualified(j.title))
      .map((j) => ({
        id: j.id, company: j.company, title: j.title, location: j.location, countries: j.countries, url: j.url, applyUrl: j.applyUrl ?? null,
        postedAt: j.postedAt ?? null, source: source.id, board: key, workMode: j.workplace === "hybrid" ? "hybrid" : "onsite", salary: j.salary ?? null,
        description: htmlToStructuredText(htmlById.get(j.id.slice(source.id.length + 1)) ?? "") || j.description,
      }));
    try {
      world = await syncWorldBoard(key, others, now);
    } catch (e) {
      console.error("[world] board failed", key, e instanceof Error ? e.message.slice(0, 200) : "error");
    }
  }
  return { board: key, ok: true, open: groups.length, added, closed, world };
}

const loadJson: Load = async (url, as = "json") => {
  const res = await fetchText(url, { timeoutMs: 20_000 });
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
  return as === "text" ? res.text : (JSON.parse(res.text) as unknown);
};

/** One cron call: every source advances in parallel until the time budget ends, then saves its cursor. */
export async function crawlSlice(budgetMs = 80_000, load: Load = loadJson) {
  const deadline = Date.now() + budgetMs;
  const report = await Promise.all(TECH_SOURCES.map(async (source) => {
    const state = await prisma.techCrawlState.upsert({ where: { source: source.id }, create: { source: source.id }, update: {} });
    let cursor = state.cursor % Math.max(1, source.boards.length);
    let passes = state.passes;
    let lastPassAt = state.lastPassAt;
    const results: BoardResult[] = [];
    while (Date.now() < deadline && results.length < source.boards.length) {
      results.push(await syncBoard(source, source.boards[cursor], load));
      cursor = (cursor + 1) % source.boards.length;
      if (cursor === 0) { passes++; lastPassAt = new Date(); }
    }
    await prisma.techCrawlState.update({ where: { source: source.id }, data: { cursor, passes, lastPassAt, lastRunAt: new Date() } });
    return {
      source: source.id, boards: results.length, failed: results.filter((r) => !r.ok).length,
      open: results.reduce((n, r) => n + r.open, 0), added: results.reduce((n, r) => n + r.added, 0), closed: results.reduce((n, r) => n + r.closed, 0),
      worldAdded: results.reduce((n, r) => n + (r.world?.added ?? 0), 0), worldDuplicates: results.reduce((n, r) => n + (r.world?.duplicates ?? 0), 0), worldClosed: results.reduce((n, r) => n + (r.world?.closed ?? 0), 0),
    };
  }));
  return report;
}
