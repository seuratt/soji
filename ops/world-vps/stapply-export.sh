#!/usr/bin/env bash
# Exports one Stapply source (CC0 dataset) from parquet to JSONL for scripts/world-stapply-load.ts. Runs on the world VPS.
# Usage: stapply-export.sh <source> [outdir]   e.g. stapply-export.sh recruitee /opt/soji-world/data
set -euo pipefail
src="$1"; out="${2:-/opt/soji-world/data}"; mkdir -p "$out"
url="https://storage.stapply.ai/jobs/v1/${src}/jobs.parquet"
curl -fsSL --retry 3 -o "$out/${src}.parquet" "$url"
duckdb -c "COPY (SELECT global_id, uuid, url, apply_url, title, company, ats_type, ats_id, location, country_iso, is_remote, workplace_type,
  salary_summary, description, CAST(posted_at AS VARCHAR) AS posted_at, CAST(source_created_at AS VARCHAR) AS source_created_at, employment_type, is_stale
  FROM read_parquet('$out/${src}.parquet') WHERE coalesce(is_stale, false) = false) TO '$out/${src}.jsonl' (FORMAT JSON);"
rm -f "$out/${src}.parquet"
wc -l "$out/${src}.jsonl"
