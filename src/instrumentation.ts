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
  // Next may set the origin after this hook (when the server starts listening), so pin it now and again shortly after.
  const pin = () => {
    const before = process.env.__NEXT_PRIVATE_ORIGIN;
    const port = process.env.PORT || (before && /:(\d+)$/.exec(before)?.[1]) || "3000";
    // Reach the server on the address it listens on: all IPv4 interfaces (the host, HOSTNAME=0.0.0.0) → 127.0.0.1.
    const bind = process.env.HOSTNAME?.trim();
    const host = !bind || bind === "0.0.0.0" ? "127.0.0.1" : bind === "::" ? "[::1]" : bind;
    process.env.__NEXT_PRIVATE_ORIGIN = `http://${host}:${port}`;
    return before;
  };
  const initial = pin();
  setTimeout(async () => {
    const later = pin();
    // One diagnostic line per start: which origin Next had chosen and whether the server can reach itself on the pinned one.
    try {
      const r = await fetch(`${process.env.__NEXT_PRIVATE_ORIGIN}/robots.txt`, { signal: AbortSignal.timeout(5000) });
      console.log("[origin] pinned", process.env.__NEXT_PRIVATE_ORIGIN, "was", initial ?? "unset", "/", later ?? "unset", "self-fetch", r.status);
    } catch (e) {
      const cause = (e as { cause?: { code?: string; message?: string } }).cause;
      console.error("[origin] self-fetch failed", process.env.__NEXT_PRIVATE_ORIGIN, "was", initial ?? "unset", "/", later ?? "unset", "HOSTNAME", process.env.HOSTNAME ?? "unset", cause?.code ?? cause?.message ?? String(e));
    }
  }, 3000);
  if (!process.env.DATABASE_URL || process.env.MIGRATE_ON_START === "off") return;
  // Not awaited: the server accepts requests while the check runs (it is a handful of information_schema reads when nothing is new).
  void import("@/lib/migrate")
    .then(({ runMigrations }) => runMigrations())
    .then((r) => {
      if (!r.ok) console.error("[migrate] failed on start:", r.error, "applied:", r.applied.join(", ") || "none");
      else if (r.applied.length) console.log("[migrate] applied on start:", r.applied.join(", "));
    })
    // SEO-32: once per SEO wave, tell IndexNow about the pages that wave changed (after migrations, so AppSetting exists).
    // pingDeployWaves does nothing unless this is the live host (production build + production database), so local smoke tests never ping.
    .then(() => import("@/lib/deploy-pings").then(({ pingDeployWaves }) => pingDeployWaves()))
    .then((waves) => {
      if (waves?.length) console.log("[indexnow] pinged waves:", waves.join(", "));
    })
    .catch((e) => console.error("[migrate] could not run on start:", e));
}
