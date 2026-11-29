import { prisma } from "@/lib/prisma";
import { wdb } from "./db";
import { gunz } from "./store";
import { visaSignal } from "./visa";
import { extractSalary } from "./salary";
import { officeDays } from "./office-days";

/**
 * Facts read from a posting's text and stored on WorldJob so the list can filter on them: visa sponsorship (SEO-21), pay and
 * days at the office (SEO-23). New and changed roles get them when stored (store.ts, workday.ts, mirror.ts); rows stored
 * before a signal existed get them from `backfillWorldSignals`, which reads mirrored remote roles' text from TechJob (they keep
 * no description here).
 */
export type RoleSignals = {
  visa: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  officeDays: number | null;
};

/** `salary` is the board's own pay line when it has one (read first); `country` picks the currency; office days only for hybrid roles. */
export function roleSignals(description: string, o: { salary?: string | null; country?: string; workMode: string }): RoleSignals {
  const pay = extractSalary([o.salary, description].filter(Boolean).join("\n\n"), o.country ?? "");
  return {
    visa: visaSignal(description),
    salaryMin: pay?.min ?? null,
    salaryMax: pay?.max ?? null,
    salaryCurrency: pay?.currency ?? null,
    salaryPeriod: pay?.period ?? null,
    officeDays: o.workMode === "hybrid" ? officeDays(description) : null,
  };
}

const KEYS = ["visa", "salaryMin", "salaryMax", "salaryCurrency", "salaryPeriod", "officeDays"] as const;

export type BackfillResult = { read: number; changed: number; next: string | null };

/** One batch of rows after `cursor` (ordered by id). Call again with `next` until it is null. Only changed rows are written. */
export async function backfillWorldSignals(cursor = "", batch = 500): Promise<BackfillResult> {
  const db = wdb();
  const rows = await db.worldJob.findMany({
    where: { id: { gt: cursor } },
    select: { id: true, externalId: true, techSlug: true, descZ: true, salary: true, country: true, workMode: true, visa: true, salaryMin: true, salaryMax: true, salaryCurrency: true, salaryPeriod: true, officeDays: true },
    orderBy: { id: "asc" },
    take: batch,
  });
  const mirrored = rows.filter((r) => r.techSlug && !r.descZ).map((r) => r.externalId);
  const techText = new Map(
    mirrored.length ? (await prisma.techJob.findMany({ where: { externalId: { in: mirrored } }, select: { externalId: true, description: true } })).map((t) => [t.externalId, t.description]) : [],
  );
  let changed = 0;
  for (const r of rows) {
    const text = r.descZ ? gunz(r.descZ) : techText.get(r.externalId) ?? "";
    const s = roleSignals(text, { salary: r.salary, country: r.country, workMode: r.workMode });
    if (KEYS.every((k) => r[k] === s[k])) continue;
    await db.worldJob.update({ where: { id: r.id }, data: s });
    changed++;
  }
  return { read: rows.length, changed, next: rows.length === batch ? rows[rows.length - 1].id : null };
}
