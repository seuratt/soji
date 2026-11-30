import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { buildIndex, type EscoFile, type EscoIndex } from "./esco-search";

/**
 * APP-550 · The ESCO dataset (European Commission, CC BY 4.0), loaded once per server process from
 * `data/esco-derived/esco.json.gz` (≈2 MB on disk; ≈19 MB of heap once indexed, measured 30/11 with --expose-gc: the raw alt labels are dropped after folding, V9 QA M3). Built by `scripts/esco/derive.py` from the raw
 * ESCO CSVs (kept out of git). Shipped with the build (next.config.mjs `outputFileTracingIncludes`), so production needs
 * no import step and no migration for it.
 */
let cached: EscoIndex | null = null;

export function escoIndex(): EscoIndex {
  if (cached) return cached;
  const raw = readFileSync(join(process.cwd(), "data", "esco-derived", "esco.json.gz"));
  cached = buildIndex(JSON.parse(gunzipSync(raw).toString("utf8")) as EscoFile);
  return cached;
}
