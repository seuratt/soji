import { runMigrations } from "../src/lib/migrate";
runMigrations().then((r) => { console.log(JSON.stringify({ ok: r.ok, applied: r.applied, error: r.error })); process.exit(r.ok ? 0 : 1); });
