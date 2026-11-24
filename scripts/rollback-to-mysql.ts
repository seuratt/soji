import { rollbackTables } from "./lib/supabase-rollback";

/**
 * APP-137 rollback: copy what the App wrote on Supabase back into MySQL before switching APP_DB=mysql.
 * Dry run by default; pass --apply to write. Today it only runs against the local rehearsal databases
 * (requireLocalRehearsal); a production run needs Pedro's explicit approval and a reviewed guard change.
 */
const apply = process.argv.includes("--apply");
rollbackTables((row) => console.log(JSON.stringify(row)), { dryRun: !apply })
  .then(({ dryRun }) => { console.log(dryRun ? "DRY RUN: nothing written. Re-run with --apply." : "Rollback copy done."); process.exit(0); })
  .catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
