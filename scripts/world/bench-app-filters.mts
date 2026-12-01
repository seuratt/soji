/**
 * APP-553 · Times of the App's Worldwide filter reads on a LOCAL world database (never production):
 * `npx tsx scripts/world/bench-app-filters.mts` (add WORLD_DB_LIMIT_GB=150 to run the VPS code paths locally).
 */
import { loadWorldRows, vpsWindowCutoff, type WorldAppFilter } from "@/lib/app/world-feed";
import { computeAppCube, cubeCounts } from "@/lib/app/world-counts";
import { EMPTY_FILTERS } from "@/lib/app/job-filters";
import { workRights } from "@/lib/app/visa-status";
import { wdb } from "@/lib/world/db";

const url = process.env.WORLD_DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("Local world database only");
const rights = [...workRights({ nationalities: ["PT"] })!].sort();
const app = (p: Partial<WorldAppFilter>): WorldAppFilter => ({ ...EMPTY_FILTERS, rights, ...p });
const EU_US = ["AT", "BE", "DE", "ES", "FR", "IE", "IT", "NL", "PT", "SE", "US", "GB"];
const cases: [string, Parameters<typeof loadWorldRows>[0]][] = [
  ["scope EU+US, no filter", { countries: EU_US, modes: null, take: 31 }],
  ["one country (PT), hybrid", { countries: ["PT"], modes: ["hybrid"], take: 31 }],
  ["US+GB onsite", { countries: ["US", "GB"], modes: ["onsite"], take: 31 }],
  ["EU+US · area product_design", { countries: EU_US, modes: null, take: 31, app: app({ areas: ["product_design"] }) }],
  ["EU+US · level senior + kind contract", { countries: EU_US, modes: null, take: 31, app: app({ levels: ["senior"], kinds: ["contract"] }) }],
  ["EU+US · visa sponsors (rare)", { countries: EU_US, modes: null, take: 31, app: app({ visa: ["sponsors"] }) }],
  ["EU+US · visa free", { countries: EU_US, modes: null, take: 31, app: app({ visa: ["free"] }) }],
  ["any country · salary ≥ 100k USD/yr", { countries: null, modes: null, take: 31, app: app({ pay: true, min: 100000, cur: "USD" }) }],
  ["PT · city Lisbon", { countries: ["PT"], modes: null, take: 31, app: app({ city: "Lisbon" }) }],
  ["any · sector health + area data", { countries: null, modes: null, take: 31, app: app({ sectors: ["health"], areas: ["data"] }) }],
];
const time = async <T,>(f: () => Promise<T>) => { const t = performance.now(); const v = await f(); return { v, ms: Math.round(performance.now() - t) }; };
console.log(`rows: ${(await wdb().$queryRawUnsafe<{ n: bigint }[]>("SELECT COUNT(*) n FROM WorldJob"))[0].n} · VPS paths: ${Number(process.env.WORLD_DB_LIMIT_GB) > 0}`);
for (const [name, q] of cases) {
  await loadWorldRows(q); // warm
  const a = await time(() => loadWorldRows(q));
  const last = a.v[a.v.length - 1];
  const b = last ? await time(() => loadWorldRows({ ...q, after: last.id })) : { ms: 0, v: [] };
  console.log(`| ${name} | ${a.v.length} | ${a.ms} ms | ${b.ms} ms |`);
}
const c = await time(() => computeAppCube());
console.log(`cube: ${c.v.cells.length} cells, ${c.ms} ms (snapshot script only), JSON ${Math.round(JSON.stringify(c.v).length / 1024)} KB`);
const cc = await time(async () => cubeCounts(c.v, { filters: { ...EMPTY_FILTERS, areas: ["product_design"], visa: ["free"] }, scope: EU_US, scopeModes: null, fresh: false, rights: new Set(rights), search: "" }));
console.log(`cube counts in JS: ${cc.ms} ms (total ${cc.v?.total})`);
const w = await time(() => vpsWindowCutoff());
console.log(`window cutoff (300k): ${w.ms} ms → ${w.v?.toISOString()}`);
process.exit(0);
