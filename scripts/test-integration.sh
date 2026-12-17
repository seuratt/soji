#!/bin/sh
# Runs every database integration suite against throwaway local databases only.
#   MySQL: a local server on 127.0.0.1:${SOJI_TEST_MYSQL_PORT:-33880} (root, no password).
#   PostgreSQL: `supabase start` (supabase/config.toml) — skipped with SKIP_POSTGRES=1.
# Each suite checks its own database name and refuses anything that is not local.
set -eu
cd "$(dirname "$0")/.."
PORT="${SOJI_TEST_MYSQL_PORT:-33880}"
MYSQL="mysql --no-defaults -h127.0.0.1 -P$PORT -uroot"
fail=0
mysql_suite() { # flag database file...
  flag=$1; db=$2; shift 2
  $MYSQL -e "DROP DATABASE IF EXISTS \`$db\`; CREATE DATABASE \`$db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
  DATABASE_URL="mysql://root@127.0.0.1:$PORT/$db" ./node_modules/.bin/prisma db push --skip-generate >/dev/null 2>&1
  echo "== $flag ($db)"
  out=$(env APP_DB=mysql AUTH_SECRET=local-integration-only "$flag=1" DATABASE_URL="mysql://root@127.0.0.1:$PORT/$db" \
    ./node_modules/.bin/vitest run "$@" 2>&1) || fail=1
  printf '%s\n' "$out" | grep -E 'Tests |FAIL|×' || true
}
mysql_suite SOJI_APP123_MYSQL_TEST soji_app123_test src/app/admin/app-access.integration.test.ts
mysql_suite SOJI_APP124_MYSQL_TEST soji_app124_test src/lib/app/support.integration.test.ts
mysql_suite SOJI_APP125_MYSQL_TEST soji_app125_test src/lib/admin/support-inbox.integration.test.ts
mysql_suite SOJI_SUPPORT127_128_MYSQL_TEST soji_support127_128_qa src/lib/app/support-delivery-external.integration.test.ts
mysql_suite SOJI_APP133_MYSQL_TEST soji_app133_integration src/lib/admin/app-accounts.integration.test.ts
mysql_suite SOJI_APP134_MYSQL_TEST soji_app134_integration src/lib/admin/subscriber-file.integration.test.ts
mysql_suite SOJI_APP135_MYSQL_TEST soji_app135_integration src/lib/app/invitations.integration.test.ts
mysql_suite SOJI_APP136_TEST soji_app136_test src/lib/app/pro-grant.integration.test.ts
mysql_suite SOJI_APP138_TEST soji_app138_test src/lib/app/billing-state.integration.test.ts
mysql_suite SOJI_APP141_TEST soji_app141_test src/lib/app/service-messages.integration.test.ts
mysql_suite SOJI_APP143_TEST soji_app143_test src/lib/admin/module-diagnostics.integration.test.ts
mysql_suite SOJI_APP145_TEST soji_app145_test src/lib/admin/incidents.integration.test.ts
mysql_suite SOJI_APP142_TEST soji_app142_test src/lib/app-segments.integration.test.ts
mysql_suite SOJI_APP147_TEST soji_app147_test src/lib/app/subscription-changes.integration.test.ts
mysql_suite SOJI_TRANSITION_TEST soji_transition_test src/lib/app/transition.integration.test.ts
mysql_suite SOJI_TECH_JOBS_TEST soji_tech_jobs_test src/lib/tech-jobs/tech-jobs.integration.test.ts
mysql_suite SOJI_LANDING_TEST soji_landing_test src/lib/landing-conversion.integration.test.ts
mysql_suite SOJI_D5_REPORT_TEST soji_d5_report_test src/lib/pay-report.integration.test.ts
mysql_suite SOJI_TECH_WORKDAY_TEST soji_tech_workday_test src/lib/tech-jobs/workday/workday.integration.test.ts
# Worldwide Jobs: a site database and its own world database.
$MYSQL -e "DROP DATABASE IF EXISTS soji_world_test; CREATE DATABASE soji_world_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
WORLD_DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_world_test" ./node_modules/.bin/prisma db push --schema prisma/world/schema.prisma --skip-generate >/dev/null 2>&1
WORLD_DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_world_test" mysql_suite SOJI_WORLD_TEST soji_world_main_test src/lib/world/world.integration.test.ts
# Worldwide signals (visa, salary, office days): own pair of databases.
$MYSQL -e "DROP DATABASE IF EXISTS soji_d4_world_test; CREATE DATABASE soji_d4_world_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
WORLD_DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_d4_world_test" ./node_modules/.bin/prisma db push --schema prisma/world/schema.prisma --skip-generate >/dev/null 2>&1
WORLD_DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_d4_world_test" mysql_suite SOJI_D4_WORLD_TEST soji_d4_main_test src/lib/world/signals.integration.test.ts
# USAJOBS source: own world database (the site database is unused but required by the suite helper).
$MYSQL -e "DROP DATABASE IF EXISTS soji_usa_world_test; CREATE DATABASE soji_usa_world_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
WORLD_DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_usa_world_test" ./node_modules/.bin/prisma db push --schema prisma/world/schema.prisma --skip-generate >/dev/null 2>&1
WORLD_DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_usa_world_test" mysql_suite SOJI_USA_WORLD_TEST soji_usa_main_test src/lib/world/usajobs.integration.test.ts
# Partner roles block (daily allowance, cache): own world database.
$MYSQL -e "DROP DATABASE IF EXISTS soji_partners_world_test; CREATE DATABASE soji_partners_world_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
WORLD_DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_partners_world_test" ./node_modules/.bin/prisma db push --schema prisma/world/schema.prisma --skip-generate >/dev/null 2>&1
WORLD_DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_partners_world_test" mysql_suite SOJI_PARTNERS_TEST soji_partners_main_test src/lib/partner-jobs/jobs.integration.test.ts
# Workable source (pace, 429 pause, per-country copies): own world database.
$MYSQL -e "DROP DATABASE IF EXISTS soji_workable_world_test; CREATE DATABASE soji_workable_world_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
WORLD_DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_workable_world_test" ./node_modules/.bin/prisma db push --schema prisma/world/schema.prisma --skip-generate >/dev/null 2>&1
WORLD_DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_workable_world_test" mysql_suite SOJI_WORKABLE_WORLD_TEST soji_workable_main_test src/lib/world/workable.integration.test.ts
mysql_suite SOJI_MONTHLY_MYSQL_TEST soji_monthly_value_test src/lib/app/statement.integration.test.ts src/lib/app/weekly
mysql_suite SOJI_FOUNDER_MYSQL_TEST soji_founder_047_test src/lib/app/account-export.integration.test.ts src/lib/app/founder-launch.integration.test.ts
mysql_suite SOJI_APP555_MYSQL_TEST soji_app555_test --no-file-parallelism src/lib/pro/founders-launch.integration.test.ts src/lib/app/founder-invite.integration.test.ts
if [ "${SKIP_POSTGRES:-0}" != 1 ]; then
  export SOJI_TEST_MYSQL_DB=soji_founder_047_test
  . scripts/local-supabase-env.sh
  ./node_modules/.bin/prisma migrate deploy --schema prisma/supabase/schema.prisma >/dev/null 2>&1
  docker exec -i supabase_db_soji-local psql -U postgres -q < scripts/local-supabase-seed.sql
  ./node_modules/.bin/prisma db push --skip-generate >/dev/null 2>&1
  echo "== PostgreSQL (local Supabase)"
  out=$(APP_DB=supabase SOJI_LOCAL_POSTGRES_TEST=1 SOJI_LOCAL_STORAGE_TEST=1 SOJI_APP136_TEST=1 SOJI_APP138_TEST=1 SOJI_APP141_TEST=1 SOJI_APP143_TEST=1 SOJI_APP145_TEST=1 SOJI_APP142_TEST=1 SOJI_APP147_TEST=1 ./node_modules/.bin/vitest run --no-file-parallelism \
    src/lib/app/postgres.integration.test.ts src/lib/app/backoffice-postgres.integration.test.ts src/lib/app/pro-grant.integration.test.ts \
    src/lib/app/billing-state.integration.test.ts src/lib/app/service-messages.integration.test.ts \
    src/lib/admin/module-diagnostics.integration.test.ts src/lib/admin/incidents.integration.test.ts \
    src/lib/app-segments.integration.test.ts src/lib/app/subscription-changes.integration.test.ts 2>&1) || fail=1
  printf '%s\n' "$out" | grep -E 'Tests |FAIL|×' || true
  # APP-540: the App suites written for MySQL, run on the production backend (App models on local Supabase, site models on
  # local MySQL) through src/test-support/dual-db.ts. Each group on a fresh local Supabase (some suites read shared queues).
  pg_dual() { # mysql_db flag files...
    db=$1; flag=$2; shift 2
    supabase db reset >/dev/null 2>&1
    ./node_modules/.bin/prisma migrate deploy --schema prisma/supabase/schema.prisma >/dev/null 2>&1
    docker exec -i supabase_db_soji-local psql -U postgres -q < scripts/local-supabase-seed.sql
    $MYSQL -e "DROP DATABASE IF EXISTS \`$db\`; CREATE DATABASE \`$db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
    DATABASE_URL="mysql://root@127.0.0.1:$PORT/$db" ./node_modules/.bin/prisma db push --skip-generate >/dev/null 2>&1
    echo "== PostgreSQL · $flag ($db)"
    out=$(env APP_DB=supabase SOJI_TEST_APP_DB=supabase "$flag=1" DATABASE_URL="mysql://root@127.0.0.1:$PORT/$db" \
      WORLD_DATABASE_URL="${SOJI_TEST_WORLD_URL:-mysql://root@127.0.0.1:$PORT/soji_world}" ./node_modules/.bin/vitest run --no-file-parallelism "$@" 2>&1) || fail=1
    printf '%s\n' "$out" | grep -E 'Tests |FAIL|×' || true
  }
  pg_dual soji_founder_047_test SOJI_FOUNDER_MYSQL_TEST src/lib/app/founder-launch.integration.test.ts src/lib/app/account-export.integration.test.ts
  pg_dual soji_app555_test SOJI_APP555_MYSQL_TEST src/lib/pro/founders-launch.integration.test.ts src/lib/app/founder-invite.integration.test.ts
  pg_dual soji_pg_apps SOJI_APPS_MYSQL_TEST src/lib/app/gamification/service.integration.test.ts src/lib/app/gamification/phase2.integration.test.ts \
    src/app/actions/app-celebrations.integration.test.ts src/lib/app/ai/ai-ui.integration.test.ts src/lib/app/ai/ai-ui-r1.integration.test.ts src/lib/app/job-prep/prep-letters.integration.test.ts src/lib/app/cv-first/guest-offer.integration.test.ts src/lib/app/cv-first/draft-store.integration.test.ts \
    src/lib/app/ai/worker-routes.integration.test.ts src/app/actions/app-applications-panel.integration.test.ts \
    src/app/actions/app-applications.integration.test.ts src/app/actions/app-cv.integration.test.ts src/app/actions/app-finance.integration.test.ts \
    src/app/actions/app-platforms-v2.integration.test.ts src/app/actions/app-profile-onboarding.integration.test.ts \
    src/app/actions/app-statements-vault.integration.test.ts src/app/actions/app-tips.integration.test.ts src/lib/app/cv-check-quota.integration.test.ts \
    src/lib/app/invites/invites.integration.test.ts src/app/actions/app-onda-a.integration.test.ts src/lib/app/onda-b.integration.test.ts src/lib/app/onda-c.integration.test.ts \
    src/app/actions/app-cv-deduce.integration.test.ts
  # The wizard compares against the local world copy (soji_world, read only); SOJI_TEST_WORLD_URL points elsewhere if needed.
  pg_dual soji_pg_wizard SOJI_APPS_MYSQL_TEST src/app/actions/app-onboarding-wizard.integration.test.ts
  # Avi agent (2026-12-17): writes roles to the world base, so it runs against the isolated soji_world_test.
  $MYSQL -e "CREATE DATABASE IF NOT EXISTS soji_world_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
  WORLD_DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_world_test" ./node_modules/.bin/prisma db push --skip-generate --schema prisma/world/schema.prisma >/dev/null 2>&1
  SOJI_TEST_WORLD_URL_SAVED="${SOJI_TEST_WORLD_URL:-}"
  SOJI_TEST_WORLD_URL="mysql://root@127.0.0.1:$PORT/soji_world_test"
  pg_dual soji_pg_avi SOJI_AVI_TEST src/lib/app/avi/avi.integration.test.ts
  SOJI_TEST_WORLD_URL="$SOJI_TEST_WORLD_URL_SAVED"
  # Cutover rehearsal (option B): empty Supabase, MySQL source with fixtures, copy, verify, first login.
  echo "== Cutover rehearsal (MySQL soji_migration_source -> fresh local Supabase)"
  supabase db reset >/dev/null 2>&1
  ./node_modules/.bin/prisma migrate deploy --schema prisma/supabase/schema.prisma >/dev/null 2>&1
  $MYSQL -e "DROP DATABASE IF EXISTS soji_migration_source; CREATE DATABASE soji_migration_source CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
  export DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_migration_source"
  ./node_modules/.bin/prisma db push --skip-generate >/dev/null 2>&1
  out=$(APP_DB=supabase SOJI_LOCAL_REHEARSAL_TEST=1 ./node_modules/.bin/vitest run src/lib/app/supabase-cutover.integration.test.ts 2>&1) || fail=1
  printf '%s\n' "$out" | grep -E 'Tests |FAIL|×' || true
  # Leave the stack ready for the next PostgreSQL run.
  docker exec -i supabase_db_soji-local psql -U postgres -q < scripts/local-supabase-seed.sql
fi
# Optional: real Stripe sandbox (network, test key in .env.stripe-test, product from scripts/stripe-sandbox-setup.ts).
if [ "${SOJI_STRIPE_SANDBOX:-0}" = 1 ] && [ -f .env.stripe-test ]; then
  $MYSQL -e "DROP DATABASE IF EXISTS soji_stripe_sandbox; CREATE DATABASE soji_stripe_sandbox CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
  DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_stripe_sandbox" ./node_modules/.bin/prisma db push --skip-generate >/dev/null 2>&1
  echo "== Stripe sandbox (APP-138/139/147/555)"
  out=$(set -a; . ./.env.stripe-test; set +a; env SOJI_STRIPE_SANDBOX_TEST=1 APP_DB=mysql AUTH_SECRET=local-integration-only \
    DATABASE_URL="mysql://root@127.0.0.1:$PORT/soji_stripe_sandbox" ./node_modules/.bin/vitest run --no-file-parallelism src/lib/app/stripe-sandbox.integration.test.ts src/lib/app/founder-bonus.sandbox.integration.test.ts 2>&1) || fail=1
  printf '%s\n' "$out" | grep -E 'Tests |FAIL|×' || true
fi
[ "$fail" = 0 ] && echo "ALL INTEGRATION SUITES PASSED" || { echo "SOME SUITES FAILED"; exit 1; }
