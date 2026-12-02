#!/usr/bin/env bash
# Worldwide Jobs snapshots every 10 minutes (scripts/world-snapshots.ts). Skips if the previous run is still going.
set -uo pipefail
cd /opt/soji-world && exec 9>logs/snapshots.lock && flock -n 9 || exit 0
set -a && . ./.env && set +a
export WORLD_DB_LIMIT_GB=150 APP_DB=mysql WORLD_DATABASE_URL="mysql://soji_load:${MARIADB_LOAD_PASSWORD}@127.0.0.1:3306/soji_world?sslaccept=accept_invalid_certs&connection_limit=8&pool_timeout=120"
cd app && timeout 3600 npx tsx scripts/world-snapshots.ts
