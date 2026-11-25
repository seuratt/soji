/**
 * Runs once when the Node server starts. The host deploy only ships code, so new tables and columns used to need a manual call to
 * /api/cron/migrate. The steps are additive and idempotent, so running them on every start is safe. A failure is logged and never stops
 * the app from starting. Set MIGRATE_ON_START=off to disable.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV !== "production" || process.env.NEXT_PHASE === "phase-production-build") return;
  // After a server action redirect, Next fetches the target page from itself at __NEXT_PRIVATE_ORIGIN ("http://localhost:3000"
  // when the host binds 0.0.0.0). On the host, "localhost" can resolve to ::1 while the server only listens on IPv4, which
  // logged "failed to get redirect response: fetch failed" after every admin action. Prefer IPv4 and use 127.0.0.1.
  const dns = await import("node:dns");
  dns.setDefaultResultOrder("ipv4first");
  if (process.env.__NEXT_PRIVATE_ORIGIN) process.env.__NEXT_PRIVATE_ORIGIN = process.env.__NEXT_PRIVATE_ORIGIN.replace("://localhost:", "://127.0.0.1:");
  if (!process.env.DATABASE_URL || process.env.MIGRATE_ON_START === "off") return;
  // Not awaited: the server accepts requests while the check runs (it is a handful of information_schema reads when nothing is new).
  void import("@/lib/migrate")
    .then(({ runMigrations }) => runMigrations())
    .then((r) => {
      if (!r.ok) console.error("[migrate] failed on start:", r.error, "applied:", r.applied.join(", ") || "none");
      else if (r.applied.length) console.log("[migrate] applied on start:", r.applied.join(", "));
    })
    .catch((e) => console.error("[migrate] could not run on start:", e));
}
