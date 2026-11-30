/** Times the Worldwide queries the site runs, against WORLD_DATABASE_URL (run on the world VPS). */
import { listWorldJobs, warmWorldCounts, worldFacetCounts, worldSitemapFiles, worldSitemapPage } from "@/lib/world/queries";
import { wdb } from "@/lib/world/db";

const t = async (label: string, fn: () => Promise<unknown>) => {
  const s = Date.now();
  const r = await fn();
  const total = (r as { total?: number })?.total;
  console.log(`${label.padEnd(34)} ${String(Date.now() - s).padStart(6)} ms${total !== undefined ? `  total=${total}` : ""}`);
};
async function main() {
  const w0 = Date.now(); const f = await worldFacetCounts(); const warmed = await warmWorldCounts(f.country.slice(0, 20).map((c) => c.code));
  console.log(`cron warm-up: ${warmed} counts + facets in ${Date.now() - w0} ms (off the page path)`);
  if (process.argv.includes("--cold")) return;
  await t("list all p1", () => listWorldJobs({ q: "" }, 1));
  await t("list all p200", () => listWorldJobs({ q: "" }, 200));
  await t("search nurse", () => listWorldJobs({ q: "nurse" }, 1));
  await t("search software engineer", () => listWorldJobs({ q: "software engineer" }, 1));
  await t("search pflege", () => listWorldJobs({ q: "pflege" }, 1));
  await t("country DE", () => listWorldJobs({ q: "", country: "DE" }, 1));
  await t("country PT", () => listWorldJobs({ q: "", country: "PT" }, 1));
  await t("mode hybrid", () => listWorldJobs({ q: "", mode: "hybrid" }, 1));
  await t("area engineering + US", () => listWorldJobs({ q: "", area: "engineering", country: "US" }, 1));
  await t("search nurse + GB", () => listWorldJobs({ q: "nurse", country: "GB" }, 1));
  await t("visa yes", () => listWorldJobs({ q: "", visa: "yes" }, 1));
  await t("salary", () => listWorldJobs({ q: "", salary: true }, 1));
  await t("loc Lisbon", () => listWorldJobs({ q: "", loc: "Lisbon" }, 1));
  await t("facets", () => worldFacetCounts());
  await t("sitemap files", () => worldSitemapFiles());
  await t("sitemap page 10", () => worldSitemapPage(10));
  await wdb().$disconnect();
}
main();
