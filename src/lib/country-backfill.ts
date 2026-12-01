/**
 * One-off, idempotent repair of country codes stored by earlier crawls (QA FINAL_2 F-1): Intl names old ISO codes the same as
 * current ones ("France" for FR and FX), and the old lookup kept the last match, so rows were saved with FX, SU, YU… This
 * rewrites `countries`, the per-location `variants`, the first `country` (Worldwide) and widens `regions` for those rows.
 * Rows without an old code are never touched, so running it on every start costs one scan once nothing is left.
 */
import { CANONICAL_CODE, canonicalCode, canonicalCodes } from "@/lib/location";
import { regionsOf } from "@/lib/tech-jobs/classify";

const OLD = Object.keys(CANONICAL_CODE);

type StoredRow = { countries: unknown; country?: string; regions: string; variants: unknown };

const asList = (raw: unknown): string[] | null => {
  const v = typeof raw === "string" ? (() => { try { return JSON.parse(raw); } catch { return null; } })() : raw;
  return Array.isArray(v) ? v.filter((c): c is string => typeof c === "string") : null;
};
const hasOld = (list: string[] | null) => !!list?.some((c) => !!CANONICAL_CODE[c.toUpperCase()]);

/** Pure: the repaired values of one row, or null when it has no old code. */
export function repairRow(r: StoredRow): { countries: string[]; country?: string; regions: string; variants: unknown } | null {
  const countries = asList(r.countries) ?? [];
  const rawVariants = typeof r.variants === "string" ? (() => { try { return JSON.parse(r.variants as string); } catch { return null; } })() : r.variants;
  const variants = Array.isArray(rawVariants) ? rawVariants : null;
  const variantOld = !!variants?.some((v) => hasOld(asList((v as { countries?: unknown })?.countries)));
  const countryOld = !!r.country && !!CANONICAL_CODE[r.country.toUpperCase()];
  if (!hasOld(countries) && !variantOld && !countryOld) return null;
  const fixed = canonicalCodes(countries);
  // Keep every region the row had and add those the corrected codes give ("FX" alone used to miss EU).
  const regions = r.regions.includes(",WW,")
    ? r.regions
    : (() => {
        const set = new Set([...r.regions.split(","), ...regionsOf(fixed).split(",")].filter(Boolean));
        return set.size ? `,${[...set].join(",")},` : "";
      })();
  return {
    countries: fixed,
    ...(r.country !== undefined && { country: r.country ? canonicalCode(r.country) : "" }),
    regions,
    variants: variants ? variants.map((v) => (v && typeof v === "object" && Array.isArray((v as { countries?: unknown }).countries) ? { ...v, countries: canonicalCodes(asList((v as { countries: unknown }).countries) ?? []) } : v)) : r.variants,
  };
}

type Raw = {
  $queryRawUnsafe<T = unknown>(query: string, ...values: unknown[]): Promise<T>;
  $executeRawUnsafe(query: string, ...values: unknown[]): Promise<number>;
};

/** Repairs `table` ("TechJob" in the site DB, "WorldJob" in the world DB) in batches; returns how many rows changed. */
export async function backfillCountryCodes(db: Raw, table: "TechJob" | "WorldJob", onChanged?: (ids: string[]) => Promise<void>): Promise<number> {
  const withCountry = table === "WorldJob";
  const likes = OLD.map(() => "`countries` LIKE ? OR `variants` LIKE ?").join(" OR ");
  const params = OLD.flatMap((c) => [`%"${c}"%`, `%"${c}"%`]);
  const where = withCountry ? `(${likes} OR \`country\` IN (${OLD.map(() => "?").join(", ")}))` : `(${likes})`;
  const whereParams = withCountry ? [...params, ...OLD] : params;
  let changed = 0;
  // Walk by id so a row the pre-filter matches but the repair leaves alone can never stall the loop.
  let lastId = "";
  for (let guard = 0; guard < 10_000; guard++) {
    const rows = await db.$queryRawUnsafe<{ id: string; countries: unknown; country?: string; regions: string; variants: unknown }[]>(
      `SELECT \`id\`, \`countries\`, ${withCountry ? "`country`, " : ""}\`regions\`, \`variants\` FROM \`${table}\` WHERE ${where} AND \`id\` > ? ORDER BY \`id\` LIMIT 500`,
      ...whereParams,
      lastId,
    );
    if (!rows.length) break;
    lastId = rows[rows.length - 1].id;
    let batch = 0;
    const ids: string[] = [];
    for (const row of rows) {
      const fix = repairRow(row);
      if (!fix) continue;
      const variants = fix.variants == null ? null : JSON.stringify(fix.variants);
      if (withCountry) {
        await db.$executeRawUnsafe(`UPDATE \`${table}\` SET \`countries\` = ?, \`country\` = ?, \`regions\` = ?, \`variants\` = ? WHERE \`id\` = ?`, JSON.stringify(fix.countries), fix.country ?? "", fix.regions, variants, row.id);
      } else {
        await db.$executeRawUnsafe(`UPDATE \`${table}\` SET \`countries\` = ?, \`regions\` = ?, \`variants\` = ? WHERE \`id\` = ?`, JSON.stringify(fix.countries), fix.regions, variants, row.id);
      }
      batch++;
      ids.push(row.id);
    }
    // APP-553 round 3: the country decides the App's postings and register signal (afterWorldWrite on WorldJob).
    if (onChanged && ids.length) await onChanged(ids);
    changed += batch;
  }
  return changed;
}
