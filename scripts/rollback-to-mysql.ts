import { rollbackTables } from "./lib/supabase-rollback";

/**
 * APP-137 rollback: copy what the App wrote on Supabase back into MySQL before switching APP_DB=mysql.
 * Dry run by default; pass --apply to write. Local rehearsal databases, or production with APP_DB_PROD_ALLOWED=1,
 * APP_DB=supabase, SOJI_ROLLBACK_PROD=copy-supabase-back-to-mysql and App maintenance on (requireRollbackTarget).
 * A production run is a decision for Pedro: see the rollback procedure in docs/CHECKLIST_TRANSICAO_SUPABASE_2026-11-23.md.
 */
const apply = process.argv.includes("--apply");
rollbackTables((row) => console.log(JSON.stringify(row)), { dryRun: !apply })
  .then(({ dryRun }) => { console.log(dryRun ? "DRY RUN: nothing written. Re-run with --apply." : "Rollback copy done."); process.exit(0); })
  .catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
