import type { Account } from "@/lib/app/account";
import type { Entitlement } from "@/lib/app/entitlements";
import { appDb } from "@/lib/app/db";
import { appLocale, appPath } from "@/lib/app/copy";
import { AVI_MAIL, fillAvi } from "@/lib/app/copy-avi";
import { notify } from "@/lib/app/notifications";
import { renderAppEmail } from "@/lib/mail/layout";
import { sendTransactional } from "@/lib/mail/transactional";
import { SITE_URL } from "@/lib/site";
import { isRealRole } from "@/lib/tech-jobs/crawl";
import { storeWorldRole, type WorldInput } from "@/lib/world/store";
import { wdb } from "@/lib/world/db";
import { AVI_LIMITS } from "./core";
import { boardLoader, readAtsBoard, type AviAts, type ReadDeps } from "./read-link";
import { aviFor, fitFor } from "./service";

/**
 * Avi agent · following companies (SPEC_AVI_AGENTE 2026-12-17). Pro only, 25 companies. No AI: a cron reads each followed
 * board's public ATS API (Greenhouse, Lever, Ashby, Workable), and roles that were not there before are stored in the
 * world base, added to the person's Avi finds and announced at once in the App (bell) and by e-mail. Push comes later
 * (VAPID keys pending). Workday boards are not followable yet (their list needs a read per posting).
 */
export const FOLLOW_ATS: readonly AviAts[] = ["greenhouse", "lever", "ashby", "workable"];
/** How often one board is read. */
export const FOLLOW_EVERY_MS = 6 * 3_600_000;
/** Ids kept per follow (a board's open roles; older ids fall off). */
const KNOWN_CAP = 3000;
/** Roles announced per follow and check (the e-mail says how many more). */
const SHOWN = 5;

export type FollowError = "off" | "pro_only" | "limit" | "invalid" | "unreachable" | "empty";

const BOARD = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/;
const ids = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export async function followCompany(
  account: Pick<Account, "id" | "email">,
  ent: Pick<Entitlement, "paid" | "readOnly">,
  input: { ats: unknown; board: unknown },
  now = new Date(),
  deps: ReadDeps = {},
): Promise<{ ok: true; company: string; open: number } | { ok: false; error: FollowError }> {
  if (!(await aviFor(account))) return { ok: false, error: "off" };
  if (!ent.paid || ent.readOnly) return { ok: false, error: "pro_only" };
  const ats = FOLLOW_ATS.find((a) => a === input.ats);
  const board = typeof input.board === "string" && BOARD.test(input.board) ? input.board : null;
  if (!ats || !board) return { ok: false, error: "invalid" };
  const existing = await appDb().aviFollow.findUnique({ where: { accountId_ats_board: { accountId: account.id, ats, board } } });
  if (existing) return { ok: true, company: existing.company, open: ids(existing.knownIds).length };
  if ((await appDb().aviFollow.count({ where: { accountId: account.id } })) >= AVI_LIMITS.follows) return { ok: false, error: "limit" };
  let roles: WorldInput[];
  try {
    roles = await readAtsBoard(ats, board, boardLoader(deps));
  } catch {
    return { ok: false, error: "unreachable" };
  }
  const company = roles.find((r) => r.company.trim())?.company.slice(0, 160) ?? "";
  if (!company) return { ok: false, error: "empty" };
  // Only what is new from now on is announced: the roles open today are known.
  await appDb().aviFollow.create({ data: { accountId: account.id, ats, board, company, knownIds: roles.map((r) => r.id).slice(0, KNOWN_CAP), lastCheckedAt: now } });
  return { ok: true, company, open: roles.length };
}

export async function unfollowCompany(account: Pick<Account, "id">, id: unknown) {
  if (typeof id !== "string") return { ok: false as const };
  await appDb().aviFollow.deleteMany({ where: { id, accountId: account.id } });
  return { ok: true as const };
}

export async function listFollows(accountId: string) {
  return appDb().aviFollow.findMany({ where: { accountId }, orderBy: { createdAt: "desc" }, select: { id: true, ats: true, board: true, company: true, lastCheckedAt: true } });
}

/** Pure: the roles of a read that were not on the board before (talent pools left out). */
export const newRoles = (known: string[], roles: WorldInput[]) => {
  const seen = new Set(known);
  return roles.filter((r) => !seen.has(r.id) && isRealRole(r.title));
};

type Mailable = { id: string; email: string; locale: string };

/** The follow e-mail of one company. Pure apart from the layout. */
export function buildFollowMail(locale: string, company: string, roles: { title: string; location: string }[], total: number) {
  const l = appLocale(locale);
  const c = AVI_MAIL[l].follow;
  const subject = total === 1 ? fillAvi(c.subject, { company, title: roles[0]?.title ?? "" }) : fillAvi(c.subjectMany, { company, n: total });
  const items = roles.map((r) => `• ${r.title}${r.location ? ` · ${r.location}` : ""}`).join("\n");
  const more = total > roles.length ? `\n${fillAvi(c.more, { n: total - roles.length })}` : "";
  const body = `${fillAvi(c.intro, { company })}\n\n${items}${more}\n\n${c.sign}`;
  const { html, text } = renderAppEmail({ locale: l, heading: fillAvi(c.heading, { company }), body, button: { label: c.cta, href: `${SITE_URL}${appPath(l, "/jobs")}` } });
  return { subject, html, text, locale: l };
}

/** Stores new roles, records finds and tells the person. Returns how many roles were new. */
async function announce(account: Mailable, follow: { company: string }, roles: WorldInput[], now: Date): Promise<number> {
  const shown: { title: string; location: string; jobRef: string }[] = [];
  for (const r of roles.slice(0, SHOWN * 2)) {
    if (shown.length >= SHOWN) break;
    const outcome = await storeWorldRole({ primary: r, title: r.title, countries: r.countries, location: r.location, postedAt: r.postedAt ?? null, variants: null }, now).catch(() => "full" as const);
    if (outcome === "full") continue;
    const row = await wdb().worldJob.findUnique({ where: { externalId: r.id }, select: { slug: true } });
    if (!row) continue;
    const jobRef = `world:${row.slug}`;
    const fit = await fitFor(account.id, r);
    const data = { title: r.title.slice(0, 300), company: r.company.slice(0, 160), url: r.url.slice(0, 1000), level: fit.level };
    await appDb().aviFind.upsert({ where: { accountId_jobRef: { accountId: account.id, jobRef } }, create: { accountId: account.id, origin: "follow", jobRef, ...data }, update: {} });
    shown.push({ title: r.title, location: r.location, jobRef });
  }
  if (!shown.length) return 0;
  const l = appLocale(account.locale);
  const m = buildFollowMail(l, follow.company, shown, roles.length);
  await notify(account.id, "NEW_JOBS", m.subject, { href: `${appPath(l, "/jobs")}?job=${encodeURIComponent(shown[0].jobRef)}` }).catch(() => undefined);
  await sendTransactional({ to: account.email, subject: m.subject, html: m.html, text: m.text, tag: "avi_follow", locale: m.locale }).catch(() => undefined);
  return roles.length;
}

/**
 * Cron step: reads the boards due (each board once, however many people follow it) and announces new roles. Bounded by
 * `budgetMs` and `maxBoards`. A board that cannot be read is tried again at the next due time; known ids never shrink on
 * a failed read.
 */
export async function checkFollows(now = new Date(), opts: { budgetMs?: number; maxBoards?: number; deps?: ReadDeps } = {}) {
  const deadline = Date.now() + (opts.budgetMs ?? 60_000);
  const due = await appDb().aviFollow.findMany({
    where: { OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: new Date(now.getTime() - FOLLOW_EVERY_MS) } }] },
    orderBy: { lastCheckedAt: "asc" },
    take: 500,
  });
  const boards = new Map<string, typeof due>();
  for (const f of due) boards.set(`${f.ats}:${f.board}`, [...(boards.get(`${f.ats}:${f.board}`) ?? []), f]);
  const load = boardLoader(opts.deps);
  const res = { boards: 0, failed: 0, announced: 0 };
  for (const [, follows] of [...boards].slice(0, opts.maxBoards ?? 40)) {
    if (Date.now() > deadline) break;
    res.boards++;
    const { ats, board } = follows[0];
    let roles: WorldInput[];
    try {
      roles = await readAtsBoard(ats as AviAts, board, load);
    } catch {
      res.failed++;
      await appDb().aviFollow.updateMany({ where: { id: { in: follows.map((f) => f.id) } }, data: { lastCheckedAt: now } });
      continue;
    }
    const accounts = await appDb().academyLearner.findMany({ where: { id: { in: follows.map((f) => f.accountId) } }, select: { id: true, email: true, locale: true } });
    for (const f of follows) {
      const fresh = newRoles(ids(f.knownIds), roles);
      const acc = accounts.find((a) => a.id === f.accountId);
      if (fresh.length && acc) res.announced += await announce(acc, f, fresh, now).catch(() => 0);
      const known = [...new Set([...roles.map((r) => r.id), ...ids(f.knownIds)])].slice(0, KNOWN_CAP);
      await appDb().aviFollow.update({ where: { id: f.id }, data: { knownIds: known, lastCheckedAt: now } });
    }
  }
  return res;
}
