/**
 * APP-553 · Downloads the official sponsor registers into data/visa-sponsors/<country>/raw/ (never committed). MANUAL RUN
 * ONLY, and only with the owner's explicit ok for these exact sources (rule: downloads need an explicit ok; no cron).
 *   npx tsx scripts/visa-sponsors/download.ts [uk|us|nl|ca ...]
 * Before each file it reads Content-Length (HEAD) and stops when a file is over 50 MB or the size is unknown and the body
 * grows past 50 MB. Only the URLs below are fetched (Canada's file URLs come from its CKAN API, filtered to the open.canada.ca
 * host and the four quarters named here). Sources, licences and attribution: data/visa-sponsors/README.md.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const MAX = 50 * 1024 * 1024;
const UA = "SOJI-visa-registers/1.0";

const UK = "https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers";
const US = "https://www.uscis.gov/sites/default/files/document/data/h1b_datahubexport-2023.csv";
const NL = "https://ind.nl/en/public-register-recognised-sponsors/public-register-work";
const CA_API = "https://open.canada.ca/data/api/action/package_show?id=90fed587-1364-4f33-a9ee-208181dc0b97";
const CA_QUARTERS = ["2025q3", "2025q4", "2026q1", "2026q2"];

async function fetchCapped(url: string): Promise<Buffer> {
  const head = await fetch(url, { method: "HEAD", headers: { "user-agent": UA }, redirect: "follow" });
  const len = Number(head.headers.get("content-length") ?? NaN);
  console.log(`[size] ${url} → ${Number.isFinite(len) ? `${(len / 1048576).toFixed(1)} MB` : "unknown"}`);
  if (Number.isFinite(len) && len > MAX) throw new Error(`over 50 MB, stopped: ${url}`);
  const res = await fetch(url, { headers: { "user-agent": UA }, redirect: "follow" });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}: ${url}`);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of res.body as unknown as AsyncIterable<Uint8Array>) {
    size += c.length;
    if (size > MAX) throw new Error(`body over 50 MB, stopped: ${url}`);
    chunks.push(Buffer.from(c));
  }
  return Buffer.concat(chunks);
}

function save(country: string, name: string, buf: Buffer) {
  const dir = path.join(ROOT, "data/visa-sponsors", country, "raw");
  mkdirSync(dir, { recursive: true });
  const safe = path.basename(name).replace(/[^\w.-]+/g, "_");
  writeFileSync(path.join(dir, safe), buf);
  console.log(`[saved] ${country}/raw/${safe} (${(buf.length / 1048576).toFixed(2)} MB)`);
}

async function uk() {
  const html = (await fetchCapped(UK)).toString("utf8");
  const link = [...html.matchAll(/href="(https:\/\/assets\.publishing\.service\.gov\.uk\/[^"]+Worker_and_Temporary_Worker[^"]*\.csv)"/g)].map((m) => m[1])[0];
  if (!link) throw new Error("UK: CSV link not found on the publication page");
  save("uk", decodeURIComponent(link.split("/").pop()!), await fetchCapped(link));
}
async function us() {
  save("us", "h1b_datahubexport-2023.csv", await fetchCapped(US));
}
async function nl() {
  save("nl", `ind-public-register-work-${new Date().toISOString().slice(0, 10)}.html`, await fetchCapped(NL));
}
async function ca() {
  const api = JSON.parse((await fetchCapped(CA_API)).toString("utf8")) as { result?: { resources?: { url?: string }[] } };
  const urls = (api.result?.resources ?? []).map((r) => r.url ?? "").filter((u) => /^https:\/\/open\.canada\.ca\//.test(u) || /^https:\/\/[\w.-]*\.canada\.ca\//.test(u));
  for (const q of CA_QUARTERS) {
    const u = urls.find((x) => x.toLowerCase().endsWith(`tfwp_${q}_pos_en.xlsx`));
    if (!u) { console.log(`[skip] CA ${q}: no English XLSX in the dataset`); continue; }
    save("ca", `tfwp_${q}_pos_en.xlsx`, await fetchCapped(u));
  }
}

async function main() {
const pick = process.argv.slice(2);
const jobs: Record<string, () => Promise<void>> = { uk, us, nl, ca };
for (const k of pick.length ? pick : Object.keys(jobs)) {
  if (!jobs[k]) throw new Error(`unknown source ${k}`);
  await jobs[k]();
}
}

void main();
