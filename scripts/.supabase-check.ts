// Spec B2/B6 checks. Prints only counts, timings and yes/no — never a key, URL or row.
import { sdb } from "../src/lib/supabase-db";
import { supabaseAdmin } from "../src/lib/supabase/admin";

async function main() {
  const db = sdb();
  const t0 = Date.now();
  await db.$queryRaw`SELECT 1`;
  const first = Date.now() - t0;
  const times: number[] = [];
  for (let i = 0; i < 20; i++) {
    const t = Date.now();
    await db.$queryRaw`SELECT 1`;
    times.push(Date.now() - t);
  }
  times.sort((a, b) => a - b);
  console.log(`db: connected (first ${first} ms), median ${times[10]} ms, p90 ${times[18]} ms from this Mac`);
  const [{ n }] = await db.$queryRaw<{ n: bigint }[]>`SELECT count(*)::bigint AS n FROM pg_tables WHERE schemaname = 'public'`;
  console.log(`db: ${n} public tables; learners: ${await db.academyLearner.count()}`);
  const admin = supabaseAdmin();
  const users = await admin.auth.admin.listUsers({ page: 1, perPage: 1 });
  console.log(`auth admin (secret key): ${users.error ? "ERROR " + users.error.message : "ok"}`);
  const b = await admin.storage.getBucket("cv-files");
  console.log(`storage cv-files: ${b.error ? "ERROR " + b.error.message : `ok, public=${b.data.public}`}`);
  // The public key must NOT read any table through the Data API (DEC-18).
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/AcademyLearner?select=id&limit=1`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY}` } });
  console.log(`public key reading AcademyLearner via REST: HTTP ${res.status} (expected 401/403/404, never 200)`);
  await db.$disconnect();
}
main().catch((e) => {
  console.error("FAILED:", (e as Error).message.replace(/postgres(ql)?:\/\/\S+/g, "<url>").slice(0, 300));
  process.exit(1);
});
