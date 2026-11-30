#!/usr/bin/env bash
# Loads every Stapply source into the world DB on the VPS, LANES sources at a time, biggest first.
# Usage: nohup bash stapply-all.sh 3 > /opt/soji-world/logs/stapply-all.log 2>&1 &
set -uo pipefail
LANES="${1:-3}"
cd /opt/soji-world && set -a && . ./.env && set +a
export WORLD_DB_LIMIT_GB=150 # without it storeWorldRole caps the DB at the shared-host 2.7 GB and answers "full"
export WORLD_DATABASE_URL="mysql://soji_world:${MARIADB_APP_PASSWORD}@127.0.0.1:3306/soji_world?sslaccept=accept_invalid_certs&connection_limit=20" APP_DB=mysql
mkdir -p logs data
curl -fsSL https://storage.stapply.ai/jobs/v1/manifest.json -o data/manifest.json
SOURCES=$(node -e 'const m=require("/opt/soji-world/data/manifest.json");console.log(Object.entries(m.by_ats).sort((a,b)=>b[1].rows-a[1].rows).map(e=>e[0]).join(" "))')
one() {
  src="$1"
  if grep -q "^done $src\$" logs/stapply-done.txt 2>/dev/null; then return; fi
  echo "$(date -u +%FT%TZ) start $src"
  bash stapply-export.sh "$src" data > "logs/$src.export.log" 2>&1 || { echo "$(date -u +%FT%TZ) export-failed $src"; return; }
  (cd app && npx tsx scripts/world-stapply-load.ts "$src" "/opt/soji-world/data/$src.jsonl" --concurrency 12) > "logs/$src.load.log" 2>&1 && echo "done $src" >> logs/stapply-done.txt
  tail -1 "logs/$src.load.log"
  rm -f "data/$src.jsonl"
}
export -f one
printf '%s\n' $SOURCES | xargs -P "$LANES" -I{} bash -c 'one "$@"' _ {}
echo "$(date -u +%FT%TZ) all done"
