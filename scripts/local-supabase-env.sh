#!/bin/sh
# Source this after `supabase start` (supabase/config.toml) and a local MySQL on 127.0.0.1:${SOJI_TEST_MYSQL_PORT:-33880}.
# Points the app's PostgreSQL integration at the local, throwaway Supabase stack. Never use with remote URLs.
eval "$(supabase status -o env 2>/dev/null | grep -E '^(API_URL|DB_URL|SECRET_KEY|SERVICE_ROLE_KEY|PUBLISHABLE_KEY|ANON_KEY)=')"
export SUPABASE_DB_URL="$DB_URL" SUPABASE_DB_DIRECT_URL="$DB_URL" NEXT_PUBLIC_SUPABASE_URL="$API_URL"
export SUPABASE_SECRET_KEY="${SECRET_KEY:-$SERVICE_ROLE_KEY}" NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="${PUBLISHABLE_KEY:-$ANON_KEY}"
export DATABASE_URL="mysql://root@127.0.0.1:${SOJI_TEST_MYSQL_PORT:-33880}/${SOJI_TEST_MYSQL_DB:-soji_founder_047_test}"
export APP_DATA_KEY="${APP_DATA_KEY:-local-only-app-data-key-0123456789abcdef}" AUTH_SECRET="${AUTH_SECRET:-local-only-auth-secret}"
