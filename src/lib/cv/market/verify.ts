import { cachedJson, fetchText, HttpTimeoutError, type FetchLike } from "./http";
import { robotsAllows } from "./robots";
import { asArray, isRecord, str } from "./text";
import type { MarketJob, VerifyReason, VerifyResult } from "./types";

export type VerifyOptions = { fetchImpl?: FetchLike; timeoutMs?: number };

const MAX_REDIRECTS = 3;
const ATS = new Set(["greenhouse", "lever", "ashby", "workable"]);
/** Board lists are re-read at most this old when verifying, so a posting pulled minutes ago is not vouched for by an old cache. */
const FRESH_MS = 20_000;

/** Written without accents: the page text is stripped of accents before matching. */
const CLOSED_SIGNALS: RegExp[] = [
  // EN
  /no longer accepting/, /(?:position|role|job|vacancy) (?:has been|is|was) (?:filled|closed)/, /this (?:job|position|role|listing|posting|vacancy) (?:is|has been|was) (?:closed|filled|expired|removed)/,
  /job (?:posting )?(?:has )?expired/, /no longer available/, /applications? (?:are |is )?(?:now )?closed/, /not accepting (?:any )?(?:new )?applications/,
  // PT
  /vaga (?:foi )?(?:encerrada|preenchida|fechada|expirada)/, /esta vaga (?:expirou|foi encerrada|ja nao)/, /(?:anuncio|oferta) (?:expirad|encerrad)/, /candidaturas (?:encerradas|fechadas)/, /vaga (?:ja )?nao esta (?:mais )?disponivel/,
  // ES
  /oferta (?:cerrada|expirada|finalizada)/, /oferta (?:ya )?no esta disponible/, /(?:vacante|puesto) (?:cerrad|cubiert)/, /(?:este|el) empleo ya no esta/,
  // FR
  /offre (?:expiree|cloturee|pourvue)/, /offre n'est plus disponible/, /poste (?:est )?pourvu/, /cette offre n'est plus/,
  // DE
  /stelle (?:ist )?besetzt/, /stelle (?:wurde )?(?:bereits )?besetzt/, /stelle ist nicht mehr verfugbar/, /stellenangebot ist abgelaufen/, /anzeige ist abgelaufen/, /nicht mehr verfugbar/,
];

const plain = (html: string) =>
  html
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&#0?39;|&rsquo;|’/gi, "'")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();

export function hasClosedSignal(html: string): boolean {
  const text = plain(html);
  return CLOSED_SIGNALS.some((re) => re.test(text));
}

const ID_RE = /\d{5,}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const segments = (u: URL) => u.pathname.split("/").filter(Boolean);

/** True when a redirect sent the posting URL to a list or home page instead of the posting. */
export function collapsedToListing(original: string, final: string): boolean {
  const a = new URL(original);
  const b = new URL(final);
  if (b.searchParams.get("error") === "true") return true;
  if (segments(b).length < segments(a).length) return true;
  const id = a.pathname.match(ID_RE)?.[0];
  return !!id && !(b.pathname + b.search).toLowerCase().includes(id.toLowerCase());
}

const done = (reason: VerifyReason, status: number | null): VerifyResult => ({ ok: reason === "ok", status, reason, checkedAt: new Date().toISOString() });

function statusReason(status: number): VerifyReason {
  if (status === 401 || status === 403 || status === 429 || status === 999) return "blocked";
  return "http_error";
}

/** ATS postings: the employer's board API is the truth, a posting missing from it is closed. */
async function verifyAts(job: MarketJob, o: VerifyOptions): Promise<VerifyResult> {
  const [, board, id] = job.id.split(":");
  if (!board || !id) return done("http_error", null);
  const http = { fetchImpl: o.fetchImpl, timeoutMs: o.timeoutMs ?? 8000 };
  if (job.source === "ashby") {
    const data = await cachedJson(`https://api.ashbyhq.com/posting-api/job-board/${board}`, FRESH_MS, http);
    const listed = isRecord(data) && asArray(data.jobs).some((j) => isRecord(j) && str(j.id) === id && j.isListed !== false);
    return done(listed ? "ok" : "closed_text", 200);
  }
  if (job.source === "workable") {
    const data = await cachedJson(`https://apply.workable.com/api/v1/widget/accounts/${board}`, FRESH_MS, http);
    const listed = isRecord(data) && asArray(data.jobs).some((j) => isRecord(j) && str(j.shortcode) === id);
    return done(listed ? "ok" : "closed_text", 200);
  }
  const url =
    job.source === "greenhouse"
      ? `https://boards-api.greenhouse.io/v1/boards/${board}/jobs/${encodeURIComponent(id)}`
      : `https://api.lever.co/v0/postings/${board}/${encodeURIComponent(id)}`;
  const res = await fetchText(url, http);
  if (res.status === 404 || res.status === 410) return done("closed_text", res.status);
  return res.status === 200 ? done("ok", 200) : done(statusReason(res.status), res.status);
}

async function verifyPage(job: MarketJob, o: VerifyOptions): Promise<VerifyResult> {
  const http = { fetchImpl: o.fetchImpl, timeoutMs: o.timeoutMs ?? 8000, redirect: "manual" as const };
  let url = job.url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!(await robotsAllows(url, { fetchImpl: o.fetchImpl, timeoutMs: o.timeoutMs ?? 8000 }))) return done("robots", null);
    const res = await fetchText(url, http);
    if (res.status >= 300 && res.status < 400 && res.location) {
      url = new URL(res.location, url).toString();
      continue;
    }
    if (res.status !== 200) return done(statusReason(res.status), res.status);
    if (collapsedToListing(job.url, url)) return done("redirected_to_listing", 200);
    return hasClosedSignal(res.text) ? done("closed_text", 200) : done("ok", 200);
  }
  return done("http_error", null);
}

/** Live check on the day: is this posting still open? Never throws. */
export async function verifyJob(job: MarketJob, opts: VerifyOptions = {}): Promise<VerifyResult> {
  try {
    return ATS.has(job.source) ? await verifyAts(job, opts) : await verifyPage(job, opts);
  } catch (e) {
    return done(e instanceof HttpTimeoutError ? "timeout" : "http_error", null);
  }
}
