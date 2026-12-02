import { prisma } from "@/lib/prisma";
import { wdb } from "./db";
import { gunz } from "./store";
import { visaSignal } from "./visa";
import { extractSalary } from "./salary";
import { officeDayRangeFor } from "./office-days";
import { afterWorldWrite } from "./app-facets";

/**
 * Facts read from a posting's text and stored on WorldJob so the list can filter on them: visa sponsorship (SEO-21), pay and
 * days at the office (SEO-23). New and changed roles get them when stored (store.ts, workday.ts, mirror.ts). Rows stored
 * before, or by an older extractor, carry a lower `signalsV`: `backfillWorldSignals` re-reads them (the world-jobs cron runs a
 * few seconds of it per call; scripts/world-backfill-signals.ts runs it to the end). Bump SIGNALS_VERSION when an extractor
 * changes so every row is read again.
 */
export const SIGNALS_VERSION = 5;

export type RoleSignals = {
  visa: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  officeDays: number | null;
  officeDaysMin: number | null;
  signalsV: number;
};

/**
 * `salary` is the board's own pay line when it has one (read first); `country` picks the currency; office days for hybrid roles
 * and for on-site-labelled roles that say hybrid (officeDaysFor). Version 2 (2026-11-29): the on-site rule; 3: both ends of a day range; 4: QA D4 fixes (malformed pay groupings, qualified visa limitations, "non-"); 5: QA final (limited sentences never yes, pay of another country).
 */
export function roleSignals(description: string, o: { salary?: string | null; country?: string; workMode: string }): RoleSignals {
  const days = officeDayRangeFor(description, o.workMode);
  const pay = extractSalary([o.salary, description].filter(Boolean).join("\n\n"), o.country ?? "");
  return {
    visa: visaSignal(description),
    salaryMin: pay?.min ?? null,
    salaryMax: pay?.max ?? null,
    salaryCurrency: pay?.currency ?? null,
    salaryPeriod: pay?.period ?? null,
    officeDays: days?.max ?? null,
    officeDaysMin: days?.min ?? null,
    signalsV: SIGNALS_VERSION,
  };
}

const KEYS = ["visa", "salaryMin", "salaryMax", "salaryCurrency", "salaryPeriod", "officeDays", "officeDaysMin"] as const;

export type BackfillResult = { read: number; changed: number; done: boolean };

/**
 * One batch of rows not yet read by the current extractors. Rows whose values change are written one by one; the others
 * only get the version, in one statement. `done` once no such row is left.
 */
export async function backfillWorldSignals(batch = 500): Promise<BackfillResult> {
  const db = wdb();
  const rows = await db.worldJob.findMany({
    where: { OR: [{ signalsV: null }, { signalsV: { lt: SIGNALS_VERSION } }] },
    select: { id: true, externalId: true, techSlug: true, descZ: true, salary: true, country: true, workMode: true, visa: true, salaryMin: true, salaryMax: true, salaryCurrency: true, salaryPeriod: true, officeDays: true, officeDaysMin: true },
    orderBy: { id: "asc" },
    take: batch,
  });
  const mirrored = rows.filter((r) => r.techSlug && !r.descZ).map((r) => r.externalId);
  const techText = new Map(
    mirrored.length ? (await prisma.techJob.findMany({ where: { externalId: { in: mirrored } }, select: { externalId: true, description: true } })).map((t) => [t.externalId, t.description]) : [],
  );
  const same: string[] = [];
  const changedIds: string[] = [];
  let changed = 0;
  for (const r of rows) {
    const text = r.descZ ? gunz(r.descZ) : techText.get(r.externalId) ?? "";
    const s = roleSignals(text, { salary: r.salary, country: r.country, workMode: r.workMode });
    if (KEYS.every((k) => r[k] === s[k])) { same.push(r.id); continue; }
    await db.worldJob.update({ where: { id: r.id }, data: s });
    changedIds.push(r.id);
    changed++;
  }
  if (same.length) await db.worldJob.updateMany({ where: { id: { in: same } }, data: { signalsV: SIGNALS_VERSION } });
  // APP-553 R4: a new visa or pay signal changes the App's postings ("sp:1", "vs:no", "py:…").
  if (changedIds.length) await afterWorldWrite(changedIds);
  return { read: rows.length, changed, done: rows.length < batch };
}

/** Backfill batches until `ms` have passed or nothing is left (for the cron, which shares its time with the crawl). */
export async function backfillWorldSignalsFor(ms: number, batch = 500) {
  const start = Date.now();
  let read = 0, changed = 0, done = false;
  while (!done && Date.now() - start < ms) {
    const r = await backfillWorldSignals(batch);
    read += r.read; changed += r.changed; done = r.done;
  }
  return { read, changed, done };
}
