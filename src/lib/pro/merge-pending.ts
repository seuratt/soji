import { appDb } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { honoursGroup1 } from "./black-friday";
import { placeNext, WAITLIST_TX, withWaitlistLock } from "./waitlist";
import { normalizeEmail, tokenExpired } from "./waves";

/**
 * "Juntar pendentes" (APP-555, decisions D1–D3 of 01/12): the founder-list rows that never confirmed their e-mail get a seat by an
 * admin action instead of the e-mail link. First a dry run (who goes to group 1 or 2, which e-mails look wrong), then the admin
 * confirms and only the clean rows are placed, under the same lock as a normal confirmation, marked confirmedBy = "admin-bf".
 *
 * The MX lookup is the only network call. It runs when the admin presses "Preview" on a server with FOUNDER_MX_CHECK=1 (production);
 * anywhere else (local, tests, scripts) the domains are reported as "not checked" unless a resolver is passed in (tests: a fake).
 */

export const ADMIN_BF = "admin-bf";
/** Dry run kept for the confirm step (ids and flags only, no e-mail addresses), valid for 30 minutes. */
export const MERGE_PREVIEW_KEY = "founder_merge_preview";
export const PREVIEW_TTL_MS = 30 * 60_000;

export type MergeFlag = "link_valid" | "format" | "typo" | "duplicate" | "no_mx" | "mx_unknown";
export type MxState = "ok" | "none" | "unknown" | "skipped";
export type PendingRow = { id: string; email: string; consentAt: Date; createdAt: Date; tokenAt?: Date };
export type PlanRow = { id: string; group: 1 | 2; flags: MergeFlag[]; mx: MxState };
export type MergePreview = { at: string; by: string; mxChecked: boolean; rows: PlanRow[] };

const GMAIL = new Set(["gmail.com", "googlemail.com"]);

/** Same mailbox written differently: case, "+tag", and dots in Gmail addresses. */
export function canonicalEmail(email: string) {
  const e = email.trim().toLowerCase();
  const at = e.lastIndexOf("@");
  if (at < 1) return e;
  let local = e.slice(0, at).replace(/\+.*$/, "");
  let domain = e.slice(at + 1);
  if (GMAIL.has(domain)) {
    local = local.replace(/\./g, "");
    domain = "gmail.com";
  }
  return `${local}@${domain}`;
}

// Common misspellings of the big providers and of ".com". A domain here almost never belongs to the person.
const TYPO_DOMAINS = new Set([
  "gmial.com", "gmal.com", "gmai.com", "gamil.com", "gnail.com", "gmaill.com", "gmail.co", "gmail.cm", "gmail.om", "gmali.com", "gmeil.com", "gmail.comm",
  "hotmial.com", "hotmal.com", "hotmai.com", "hotmil.com", "hotmail.co", "hotnail.com", "homail.com",
  "outlok.com", "outllok.com", "outook.com", "otlook.com", "outlook.co",
  "yaho.com", "yahooo.com", "yhoo.com", "yahoo.co", "iclod.com", "icloud.co", "icoud.com",
]);
const TYPO_TLD = /\.(con|cmo|ocm|comm|cim|vom|xom)$/;

export const looksLikeTypo = (domain: string) => TYPO_DOMAINS.has(domain) || TYPO_TLD.test(domain);
export const domainOf = (email: string) => email.slice(email.lastIndexOf("@") + 1).toLowerCase();

/**
 * Pure classification. `pending` are unconfirmed rows; `others` every other list e-mail (confirmed ones included).
 * Two pending rows for the same mailbox: the earliest sign-up stays, the later one is flagged as a duplicate.
 */
export function classifyPending(pending: PendingRow[], others: string[], mx: Map<string, MxState>, now = new Date()): PlanRow[] {
  const taken = new Set(others.map(canonicalEmail));
  const seen = new Set<string>();
  const ordered = [...pending].sort((a, b) => a.consentAt.getTime() - b.consentAt.getTime() || a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));
  return ordered.map((r) => {
    const flags: MergeFlag[] = [];
    // Fix round 1 (M2): a confirmation link still valid (< 72 h) is left alone, so the person confirms it themselves.
    if (r.tokenAt && !tokenExpired(r.tokenAt, now)) flags.push("link_valid");
    // M9: only an address that cannot be one is "format"; case alone is not (the duplicate check compares lower-cased).
    if (!normalizeEmail(r.email)) flags.push("format");
    const domain = domainOf(r.email);
    if (looksLikeTypo(domain)) flags.push("typo");
    const canon = canonicalEmail(r.email);
    if (taken.has(canon) || seen.has(canon)) flags.push("duplicate");
    seen.add(canon);
    const state = mx.get(domain) ?? "skipped";
    if (state === "none") flags.push("no_mx");
    if (state === "unknown") flags.push("mx_unknown");
    return { id: r.id, group: honoursGroup1(r.consentAt) ? 1 : 2, flags, mx: state };
  });
}

export type MxResolver = (domain: string) => Promise<{ exchange: string }[]>;

/**
 * MX state per domain. "none": the domain has no MX (or does not exist); "unknown": no answer in time. A small pool of lookups
 * at once, each with a timeout, so a slow resolver cannot hold the admin request.
 */
export async function checkMx(domains: string[], resolve: MxResolver, timeoutMs = 4000, concurrency = 5): Promise<Map<string, MxState>> {
  const out = new Map<string, MxState>();
  const queue = [...new Set(domains)];
  const one = async (d: string) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), timeoutMs)));
      const records = await Promise.race([resolve(d), timeout]);
      out.set(d, records.some((r) => r.exchange && r.exchange !== ".") ? "ok" : "none");
    } catch (e) {
      const code = (e as { code?: string }).code;
      out.set(d, code === "ENOTFOUND" || code === "ENODATA" || code === "NXDOMAIN" ? "none" : "unknown");
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    for (let d = queue.shift(); d !== undefined; d = queue.shift()) await one(d);
  });
  await Promise.all(workers);
  return out;
}

/** The real resolver: only for the production admin button (see productionResolver()). */
async function dnsResolver(domain: string) {
  const { promises } = await import("node:dns");
  return promises.resolveMx(domain);
}

/**
 * DNS is used only where FOUNDER_MX_CHECK=1 is set (the production server, fix round 1 M7: not NODE_ENV, so a local
 * `next start` never looks domains up); everywhere else the MX column says "not checked".
 */
export const productionResolver = (): MxResolver | null => (process.env.FOUNDER_MX_CHECK === "1" ? dnsResolver : null);

/** Builds the dry run (no write to the list) and keeps it for the confirm step. */
export async function previewMerge(adminEmail: string, resolve: MxResolver | null, now = new Date()): Promise<MergePreview> {
  const rows = await appDb().proWaitlist.findMany({ where: { confirmedAt: null }, select: { id: true, email: true, consentAt: true, createdAt: true, tokenAt: true }, take: 2000 });
  const others = await appDb().proWaitlist.findMany({ where: { confirmedAt: { not: null } }, select: { email: true }, take: 5000 });
  const mx = resolve ? await checkMx(rows.map((r) => domainOf(r.email)).filter(Boolean), resolve) : new Map<string, MxState>();
  const preview: MergePreview = { at: now.toISOString(), by: adminEmail.slice(0, 191), mxChecked: !!resolve, rows: classifyPending(rows, others.map((o) => o.email), mx, now) };
  const value = JSON.stringify(preview);
  await prisma.appSetting.upsert({ where: { key: MERGE_PREVIEW_KEY }, create: { key: MERGE_PREVIEW_KEY, value }, update: { value } });
  return preview;
}

/** The stored dry run, or null when there is none or it is older than 30 minutes. */
export async function readPreview(now = new Date()): Promise<MergePreview | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: MERGE_PREVIEW_KEY } }).catch(() => null);
  if (!row?.value) return null;
  try {
    const p = JSON.parse(row.value) as MergePreview;
    return now.getTime() - new Date(p.at).getTime() <= PREVIEW_TTL_MS ? p : null;
  } catch {
    return null;
  }
}

/**
 * Seat for a row placed by the admin merge. Pedro 2026-12-08: every pending sign-up until 30/11 → group 1 (19 €, even past 50,
 * as D1); every pending sign-up after 30/11 → group 2 (24 €), even past its 50 seats. Never the launch list.
 */
export async function placeMergeSeat(tx: Parameters<typeof placeNext>[0], consentAt: Date): Promise<{ wave: number; seat: number }> {
  if (honoursGroup1(consentAt)) return (await placeNext(tx, consentAt))!;
  const last = (await tx.proWaitlist.findFirst({ where: { wave: 2 }, orderBy: { seat: "desc" }, select: { seat: true } }))?.seat ?? 0;
  return { wave: 2, seat: last + 1 };
}

export type MergeResult =
  | { state: "stale" }
  | { state: "applied"; group1: number; group2: number; launchList: number; skipped: number; alreadyConfirmed: number };

type AuditFn = (tx: import("@prisma/client").Prisma.TransactionClient, summary: string) => Promise<void>;

/**
 * Applies the dry run `previewAt` (it must still be the stored one): every clean row that is still unconfirmed gets
 * confirmedAt = now, the next seat of its group and confirmedBy = "admin-bf". Flagged rows are left untouched. One audit row.
 * Nothing is e-mailed.
 */
export async function applyMerge(previewAt: string, audit: AuditFn, now = new Date()): Promise<MergeResult> {
  const preview = await readPreview(now);
  if (!preview || preview.at !== previewAt) return { state: "stale" };
  const clean = preview.rows.filter((r) => r.flags.length === 0).map((r) => r.id);
  const result = await appDb().$transaction(
    (tx) =>
      withWaitlistLock(tx, async () => {
        const rows = await tx.proWaitlist.findMany({ where: { id: { in: clean } }, select: { id: true, email: true, consentAt: true, createdAt: true, tokenAt: true, confirmedAt: true } });
        const open = rows.filter((r) => !r.confirmedAt);
        // Recheck what needs no network (format, duplicates against rows confirmed since the preview).
        const others = await tx.proWaitlist.findMany({ where: { confirmedAt: { not: null } }, select: { email: true }, take: 5000 });
        const again = classifyPending(open, others.map((o) => o.email), new Map(), now);
        const ok = new Set(again.filter((r) => r.flags.length === 0).map((r) => r.id));
        const ordered = open.filter((r) => ok.has(r.id)).sort((a, b) => a.consentAt.getTime() - b.consentAt.getTime() || a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));
        const counts = { group1: 0, group2: 0, launchList: 0 };
        for (const r of ordered) {
          const place = await placeMergeSeat(tx, r.consentAt);
          const done = await tx.proWaitlist.updateMany({
            where: { id: r.id, confirmedAt: null },
            data: { confirmedAt: now, wave: place?.wave ?? null, seat: place?.seat ?? null, confirmedBy: ADMIN_BF },
          });
          if (!done.count) continue;
          if (place?.wave === 1) counts.group1++;
          else if (place?.wave === 2) counts.group2++;
          else counts.launchList++;
        }
        const out = { state: "applied" as const, ...counts, skipped: preview.rows.length - clean.length + (open.length - ordered.length), alreadyConfirmed: rows.length - open.length };
        await audit(tx as import("@prisma/client").Prisma.TransactionClient, `admin-bf g1=${out.group1} g2=${out.group2} list=${out.launchList} skip=${out.skipped}`);
        return out;
      }),
    { ...WAITLIST_TX, timeout: 60_000 },
  );
  await prisma.appSetting.delete({ where: { key: MERGE_PREVIEW_KEY } }).catch(() => {});
  return result;
}
