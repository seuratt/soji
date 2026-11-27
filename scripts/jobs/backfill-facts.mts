/**
 * APP-547 · Fill `facts` on every SOJI job (Job) and Tech & Startups role (TechJob) in the LOCAL database, and write a
 * coverage report (share of jobs with each field known, per source). Refuses to run against anything but localhost.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/jobs/backfill-facts.mts [--report path/to/cobertura.md] [--dry]
 *
 * It first runs the idempotent schema steps (src/lib/migrate.ts), so the `facts` columns exist locally.
 */
import { writeFileSync } from "node:fs";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { runMigrations } from "@/lib/migrate";
import { factsForSojiJob, factsForTechJob, readFacts, type JobFacts } from "@/lib/jobs/facts";

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const reportAt = args.includes("--report") ? args[args.indexOf("--report") + 1] : null;

const url = new URL(process.env.DATABASE_URL ?? "mysql://invalid");
if (!["localhost", "127.0.0.1", "::1"].includes(url.hostname)) {
  console.error(`Refusing to run: DATABASE_URL host is ${url.hostname}, not localhost.`);
  process.exit(1);
}

type Tally = { n: number; known: Record<string, number>; bySource: Record<string, Record<string, number>>; values: Record<string, Record<string, number>> };
const tally = (): Tally => ({ n: 0, known: {}, bySource: {}, values: {} });
const FIELDS = ["employmentTypes", "workplace", "locations", "remoteRegions", "salary", "visaSponsorship", "timezoneOverlap"] as const;

function count(t: Tally, f: JobFacts) {
  t.n++;
  const known: Record<(typeof FIELDS)[number], boolean> = {
    employmentTypes: f.employmentTypes.length > 0,
    workplace: f.workplace.length > 0,
    locations: f.locations.length > 0,
    remoteRegions: f.remoteRegions.length > 0,
    salary: !!f.salary,
    visaSponsorship: f.visaSponsorship !== "UNKNOWN",
    timezoneOverlap: !!f.timezoneOverlap,
  };
  for (const k of FIELDS) {
    if (!known[k]) continue;
    t.known[k] = (t.known[k] ?? 0) + 1;
    const src = f.sources[k] ?? "?";
    t.bySource[k] ??= {};
    t.bySource[k][src] = (t.bySource[k][src] ?? 0) + 1;
  }
  const bump = (field: string, v: string) => {
    t.values[field] ??= {};
    t.values[field][v] = (t.values[field][v] ?? 0) + 1;
  };
  for (const e of f.employmentTypes) bump("employmentTypes", e);
  bump("visaSponsorship", f.visaSponsorship);
  if (f.salary) bump("salary.period", f.salary.period ?? "não indicado");
}

const pct = (a: number, n: number) => (n ? `${((a / n) * 100).toFixed(1).replace(".", ",")} %` : "—");

function section(title: string, t: Tally): string {
  const rows = FIELDS.map((k) => {
    const src = Object.entries(t.bySource[k] ?? {}).map(([s, c]) => `${s} ${c}`).join(", ") || "—";
    return `| ${k} | ${t.known[k] ?? 0} | ${pct(t.known[k] ?? 0, t.n)} | ${src} |`;
  });
  const values = Object.entries(t.values).map(([f, m]) => `- **${f}:** ${Object.entries(m).sort((a, b) => b[1] - a[1]).map(([v, c]) => `${v} ${c}`).join(" · ")}`);
  return [`## ${title} (${t.n} vagas)`, "", "| Campo | Conhecido | % | Origem |", "|---|---|---|---|", ...rows, "", ...values, ""].join("\n");
}

async function main() {
  const mig = await runMigrations();
  if (!mig.ok) throw new Error(`migrations failed: ${mig.error}`);
  console.log(`migrations: applied ${mig.applied.filter((a) => /facts/.test(a)).join(", ") || "none new"}`);

  const soji = tally();
  const jobs = await prisma.job.findMany({ include: { translations: { where: { locale: "en" }, select: { description: true } } } });
  for (const j of jobs) {
    const f = factsForSojiJob({
      location: j.location, remote: j.remote, contractType: j.contractType, salaryMin: j.salaryMin, salaryMax: j.salaryMax,
      salaryCurrency: j.salaryCurrency, description: j.translations[0]?.description ?? "", overrides: readFacts(j.facts).api ?? null,
    });
    count(soji, f);
    if (!dry) await prisma.job.update({ where: { id: j.id }, data: { facts: f as unknown as Prisma.InputJsonValue } });
  }

  const tech = tally();
  const techOpen = tally();
  const bySourceTally: Record<string, Tally> = {};
  let cursor: string | undefined;
  for (;;) {
    const page = await prisma.techJob.findMany({
      take: 300, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}), orderBy: { id: "asc" },
      select: { id: true, title: true, location: true, countries: true, tags: true, salary: true, description: true, source: true, closedAt: true },
    });
    if (!page.length) break;
    for (const r of page) {
      const f = factsForTechJob({
        title: r.title, location: r.location, countries: Array.isArray(r.countries) ? (r.countries as string[]) : [],
        tags: Array.isArray(r.tags) ? (r.tags as string[]) : [], salary: r.salary, description: r.description,
      });
      count(tech, f);
      if (!r.closedAt) count(techOpen, f);
      count((bySourceTally[r.source] ??= tally()), f);
      if (!dry) await prisma.techJob.update({ where: { id: r.id }, data: { facts: f as unknown as Prisma.InputJsonValue } });
    }
    cursor = page[page.length - 1].id;
  }

  const md = [
    "# APP-547 · Cobertura dos factos das vagas (base local)",
    "",
    `Gerado por \`scripts/jobs/backfill-facts.mts\` em ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC${dry ? " (simulação, nada gravado)" : ""}.`,
    "\"Conhecido\" = o anúncio diz claramente; o resto fica \"não indicado\" (UNKNOWN / vazio), sem adivinhar.",
    "Origem: `api` (publicador), `ats` (campos estruturados do ATS), `text` (frase explícita no anúncio), `db` (campo já guardado), `default` (padrão do catálogo SOJI: HOURLY).",
    "",
    section("Vagas SOJI (Job)", soji),
    section("Tech & Startups (TechJob, todas)", tech),
    section("Tech & Startups (abertas)", techOpen),
    ...Object.entries(bySourceTally).map(([s, t]) => section(`Tech & Startups · ${s}`, t)),
  ].join("\n");
  if (reportAt) writeFileSync(reportAt, md);
  console.log(md);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
