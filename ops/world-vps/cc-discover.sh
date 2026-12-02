#!/usr/bin/env bash
# Monthly Common Crawl board discovery (scripts/world-cc-discover.ts). Writes /opt/soji-world/tenants/<ats>.txt.
set -uo pipefail
cd /opt/soji-world/app && WORLD_TENANTS_DIR=/opt/soji-world/tenants npx tsx scripts/world-cc-discover.ts "$@"
