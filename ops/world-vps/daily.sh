#!/usr/bin/env bash
# Daily refresh of the world store on the VPS (cron 0 22 * * * UTC): Stapply snapshot first, then our own ATS readers, which
# take over the Stapply rows of the boards they read. Skips the night when a load from the day before is still running.
# Log: /opt/soji-world/logs/daily-<date>.log
set -uo pipefail
cd /opt/soji-world
exec 9>/opt/soji-world/logs/daily.lock
flock -n 9 || { echo "$(date -u +%FT%TZ) skip: daily already running"; exit 0; }
if pgrep -f "stapply-all.sh|world-ats-run.ts" >/dev/null; then echo "$(date -u +%FT%TZ) skip: a load is running"; exit 0; fi
echo "$(date -u +%FT%TZ) daily start"
[ -f logs/stapply-done.txt ] && mv logs/stapply-done.txt "logs/stapply-done.$(date -u +%F).txt"
bash stapply-all.sh 3 > "logs/stapply-all.$(date -u +%F).log" 2>&1
bash ats-run.sh greenhouse lever ashby personio recruitee teamtailor workable bamboohr smartrecruiters paylocity breezy > "logs/ats-run.$(date -u +%F).log" 2>&1
find logs -name "*.20*.log" -mtime +14 -delete
echo "$(date -u +%FT%TZ) daily done"
