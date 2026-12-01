#!/usr/bin/env bash
# Own ATS readers (scripts/world-ats-run.ts). Usage: nohup bash ats-run.sh greenhouse lever ashby > logs/ats-run.log 2>&1 &
set -uo pipefail
cd /opt/soji-world && set -a && . ./.env && set +a
export WORLD_DB_LIMIT_GB=150 APP_DB=mysql WORLD_DATABASE_URL="mysql://soji_load:${MARIADB_LOAD_PASSWORD}@127.0.0.1:3306/soji_world?sslaccept=accept_invalid_certs&connection_limit=10"
cd app && npx tsx scripts/world-ats-run.ts "$@"
echo "$(date -u +%FT%TZ) ats-run done"
