/**
 * APP-553 · Times of the App's Worldwide filter reads on a LOCAL world database (never production), and whether each
 * filter's reachable rows equal its snapshot count (B1):
 *   npx tsx scripts/world/bench-app-filters.mts        (add WORLD_DB_LIMIT_GB=150 to run the VPS code paths locally)
 */
import { readWorldPage, type WorldAppFilter } from "@/lib/app/world-feed";
import { appCities, computeAppCube, cubeCounts, postingEstimates } from "@/lib/app/world-counts";
import { EMPTY_FILTERS, type JobFilters } from "@/lib/app/job-filters";
import { workRights } from "@/lib/app/visa-status";
import { wdb } from "@/lib/world/db";

async function main() {
  const url = process.env.WORLD_DATABASE_URL ?? "";
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("Local world database only");
  const rightsSet = workRights({ nationalities: ["BR"] })!;
  const rights = [...rightsSet].sort();
  const cube = await computeAppCube();
  const cities = await appCities();
  const EU_US = ["AT", "BE", "DE", "ES", "FR", "IE", "IT", "NL", "PT", "SE", "US", "GB"];
  const cases: [string, string[] | null, Partial<JobFilters>][] = [
    ["PT · estágio (QA B1)", ["PT"], { levels: ["intern"] }],
    ["PT · híbrido + sénior (QA B1)", ["PT"], { modes: ["hybrid"], levels: ["senior"] }],
    ["DE · sénior", ["DE"], { levels: ["senior"] }],
    ["US · sénior (comum)", ["US"], { levels: ["senior"] }],
    ["GB · Londres (QA B3)", ["GB"], { city: "London" }],
    ["UE+EUA · design de produto", EU_US, { areas: ["product_design"] }],
    ["UE+EUA · sénior + contrato (raro)", EU_US, { levels: ["senior"], kinds: ["contract"] }],
    ["GB · patrocina, BR (registos, QA B2)", ["GB"], { visa: ["sponsors"] }],
    ["qualquer · com apoio de visto", null, { visa: ["support"] }],
    ["qualquer · ≥ 100 000 USD/ano", null, { min: 100000, cur: "USD", pay: true }],
    ["qualquer · saúde + dados", null, { sectors: ["health"], areas: ["data"] }],
    // Round 2: two values of one group (R1), a key without an estimate (R3).
    ["US · back-end + desenvolvimento de software (R1)", ["US"], { areas: ["backend", "fullstack"] }],
    ["GB · setores tech + fintech (R1)", ["GB"], { sectors: ["tech", "fintech"] }],
    ["qualquer · tecnologia, sem estimativa (R3)", null, { sectors: ["tech"] }],
  ];
  const noEstimate = (name: string) => name.includes("sem estimativa");
  console.log(`rows: ${(await wdb().$queryRawUnsafe<{ n: bigint }[]>("SELECT COUNT(*) n FROM WorldJob"))[0].n} · postings: ${(await wdb().$queryRawUnsafe<{ n: bigint }[]>("SELECT COUNT(*) n FROM WorldAppFacet"))[0].n} · VPS paths: ${Number(process.env.WORLD_DB_LIMIT_GB) > 0}`);
  console.log("| Caso | contagem (cubo) | alcançadas | repetidas | 1.ª página | pior página | páginas | lento |");
  for (const [name, countries, p] of cases) {
    const filters: JobFilters = { ...EMPTY_FILTERS, countries: countries ?? [], ...p };
    const modes = filters.modes.filter((m): m is "hybrid" | "onsite" => m !== "remote");
    const app: WorldAppFilter = { ...filters, rights };
    const q = { filters, scope: countries, scopeModes: modes.length ? modes : null, fresh: false, rights: rightsSet };
    const counted = cubeCounts(cube, { ...q, search: "" })?.total;
    const est = noEstimate(name) ? {} : postingEstimates(cube, q, filters.city ? cities[countries?.[0] ?? ""] ?? [] : []);
    let after: string | null = null, reached = 0, first = 0, worst = 0, pages = 0, slow = false, returned = 0;
    const seen = new Set<string>();
    for (;;) {
      const t = performance.now();
      const page = await readWorldPage({ countries, modes: modes.length ? modes : null, take: 30, app }, { take: 30, after, exclude: new Set(), estimates: est });
      const ms = Math.round(performance.now() - t);
      if (!pages) first = ms;
      worst = Math.max(worst, ms);
      pages++;
      for (const r of page.rows) seen.add(r.id);
      returned += page.rows.length;
      reached = seen.size;
      slow ||= page.slow;
      if (!page.next || pages >= 400) break;
      after = page.next;
    }
    console.log(`| ${name} | ${counted ?? "—"} | ${reached}${pages >= 400 ? "+" : ""} | ${returned - reached} | ${first} ms | ${worst} ms | ${pages} | ${slow ? "sim" : "não"} |`);
  }
  const cells = Object.values(cube.byCountry).reduce((n, l) => n + l.length, 0);
  const largest = Math.max(...Object.values(cube.byCountry).map((l) => JSON.stringify(l).length));
  console.log(`cube: ${cells} cells, ${Object.keys(cube.byCountry).length} country rows, largest ${Math.round(largest / 1024)} KB, all ${Math.round(JSON.stringify(cube).length / 1024)} KB`);
  const t = performance.now();
  cubeCounts(cube, { filters: { ...EMPTY_FILTERS, areas: ["product_design"], visa: ["free"] }, scope: EU_US, scopeModes: null, fresh: false, rights: rightsSet, search: "" });
  console.log(`cube counts in JS: ${Math.round(performance.now() - t)} ms`);
  process.exit(0);
}

void main();
