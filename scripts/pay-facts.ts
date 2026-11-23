// Prints real pay stats from live jobs by category/company (input: /tmp/prod_jobs.json)
import { readFileSync } from "node:fs";
import { JOB_CATEGORIES, classifyTitle } from "../src/lib/job-taxonomy";
type J = { title: string; company: string; salaryMin: number | null; salaryMax: number | null; active: boolean };
const jobs: J[] = JSON.parse(readFileSync(process.argv[2], "utf8")).jobs.filter((j: J) => j.active);
const stat = (list: J[]) => {
  const pay = list.filter((j) => j.salaryMin || j.salaryMax);
  const lo = pay.map((j) => j.salaryMin ?? j.salaryMax!), hi = pay.map((j) => j.salaryMax ?? j.salaryMin!);
  const med = [...lo].sort((a, b) => a - b)[Math.floor(lo.length / 2)];
  return `${list.length} jobs, ${pay.length} with listed hourly pay` + (pay.length ? `; min of mins $${Math.min(...lo)}, max of maxes $${Math.max(...hi)}, median min $${med}` : "");
};
console.log("ALL:", stat(jobs));
for (const co of ["Mercor", "Micro1"]) console.log(co + ":", stat(jobs.filter((j) => j.company === co)));
for (const c of JOB_CATEGORIES) console.log(`${c.slug}:`, stat(jobs.filter((j) => classifyTitle(j.title).some((x) => x.slug === c.slug))));
