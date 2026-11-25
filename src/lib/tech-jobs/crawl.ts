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
import { areaOf, regionsOf } from "./classify";

/**
 * Tech & Startups crawl (spec ESPECIFICACAO_STARTUP_JOBS_2026-11-25 §15–16). Reads the employers' own public job boards,
 * remote roles only, one request per second per host (fetchText), in slices that fit one cron call. Each source keeps a
 * cursor; a role missing from 2 successful reads of its board in a row is closed. A board that fails to load changes nothing.
 */
type RawSource = {
  id: "greenhouse" | "lever" | "ashby";
  boards: readonly string[];
  url: (board: string) => string;
  items: (data: unknown) => unknown[];
  parse: (board: string, data: unknown) => MarketJob[];
  /** Full posting HTML of one raw item, as the employer wrote it. */
  html: (raw: Record<string, unknown>) => string;
};

const lever = (raw: Record<string, unknown>) => [
  str(raw.description),
  ...asArray(raw.lists).flatMap((l) => (isRecord(l) ? [`<h3>${str(l.text)}</h3><ul>${str(l.content)}</ul>`] : [])),
  str(raw.additional),
].join("\n");

export const TECH_SOURCES: RawSource[] = [
  { id: "greenhouse", boards: GREENHOUSE_BOARDS, url: (b) => `https://boards-api.greenhouse.io/v1/boards/${b}/jobs?content=true`,
    items: (d) => (isRecord(d) ? asArray(d.jobs) : []), parse: (b, d) => parseGreenhouse(b, d), html: (r) => str(r.content) },
  { id: "lever", boards: LEVER_BOARDS, url: (b) => `https://api.lever.co/v0/postings/${b}?mode=json`,
    items: (d) => asArray(d), parse: (b, d) => parseLever(b, d), html: lever },
  { id: "ashby", boards: ASHBY_BOARDS, url: (b) => `https://api.ashbyhq.com/posting-api/job-board/${b}?includeCompensation=true`,
    items: (d) => (isRecord(d) ? asArray(d.jobs) : []), parse: (b, d) => parseAshby(b, d), html: (r) => str(r.descriptionHtml) || str(r.descriptionPlain) },
];

/** Boards whose employer asked to be removed (`source:board`). Removal within 48 h of a request (spec §16, condition 6). */
export const TECH_JOBS_OPT_OUT: readonly string[] = [];

/** Talent pools and "send us your CV" postings are not open roles: they never get a page. */
const NOT_A_ROLE = /talent (community|pool|network)|general application|open application|future (opportunit|role)|spontaneous application|expression of interest|don.t see (a|the|your)|not seeing (a|the|your)/i;
export const isRealRole = (title: string) => !NOT_A_ROLE.test(title);

export const techSlug = (title: string, company: string, externalId: string) =>
  [slugify(title).slice(0, 80), slugify(company).slice(0, 40), createHash("sha256").update(externalId).digest("hex").slice(0, 6)]
    .filter(Boolean).join("-");

export type BoardResult = { board: string; ok: boolean; open: number; added: number; closed: number };

/** Reads one board and reconciles it with the table. Exported for tests (fetch is injected). */
export async function syncBoard(source: RawSource, board: string, load: (url: string) => Promise<unknown>, now = new Date()): Promise<BoardResult> {
  const key = `${source.id}:${board}`;
  let data: unknown;
  try {
    data = await load(source.url(board));
  } catch {
    return { board: key, ok: false, open: 0, added: 0, closed: 0 };
  }
  const optedOut = TECH_JOBS_OPT_OUT.includes(key);
  const htmlById = new Map<string, string>(source.items(data).flatMap((r): [string, string][] => (isRecord(r) ? [[`${board}:${str(r.id)}`, source.html(r)]] : [])));
  const jobs = optedOut ? [] : source.parse(board, data).filter((j) => j.workplace === "remote" && isRealRole(j.title));
  let added = 0;
  for (const job of jobs) {
    const description = htmlToStructuredText(htmlById.get(job.id.slice(source.id.length + 1)) ?? "") || job.description;
    const fields = {
      source: source.id, board: key, company: job.company.slice(0, 160), title: job.title.slice(0, 300), url: job.url.slice(0, 1000),
      applyUrl: job.applyUrl?.slice(0, 1000) ?? null, location: job.location.slice(0, 300),
      countries: job.countries === "worldwide" ? ["worldwide"] : job.countries, postedAt: job.postedAt ? new Date(job.postedAt) : null,
      description, words: wordCount(description), tags: job.tags, salary: job.salary?.slice(0, 160) ?? null,
      area: areaOf(job.title), regions: regionsOf(job.countries === "worldwide" ? ["worldwide"] : job.countries),
      lastSeenAt: now, missCount: 0, closedAt: null,
    };
    const existing = await prisma.techJob.findUnique({ where: { externalId: job.id }, select: { id: true } });
    if (existing) await prisma.techJob.update({ where: { id: existing.id }, data: fields });
    else {
      await prisma.techJob.create({ data: { externalId: job.id, slug: techSlug(job.title, job.company, job.id), firstSeenAt: now, ...fields } });
      added++;
    }
  }
  const seen = jobs.map((j) => j.id);
  const missing = await prisma.techJob.findMany({ where: { board: key, closedAt: null, externalId: { notIn: seen.length ? seen : ["-"] } }, select: { id: true, missCount: true } });
  let closed = 0;
  for (const m of missing) {
    const missCount = optedOut ? 2 : m.missCount + 1;
    await prisma.techJob.update({ where: { id: m.id }, data: { missCount, ...(missCount >= 2 && { closedAt: now }) } });
    if (missCount >= 2) closed++;
  }
  return { board: key, ok: true, open: jobs.length, added, closed };
}

const loadJson = async (url: string) => {
  const res = await fetchText(url, { timeoutMs: 20_000 });
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
  return JSON.parse(res.text) as unknown;
};

/** One cron call: every source advances in parallel until the time budget ends, then saves its cursor. */
export async function crawlSlice(budgetMs = 80_000, load: (url: string) => Promise<unknown> = loadJson) {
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
    };
  }));
  return report;
}
