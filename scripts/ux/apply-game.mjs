import { readFileSync } from "node:fs";
import dotenv from "dotenv";
import prismaPkg from "@prisma/client";
dotenv.config({ path: ".env", quiet: true });
const url = new URL(process.env.DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("not local");
const db = new prismaPkg.PrismaClient();
const sql = readFileSync("prisma/migrations/20261201120000_gamification/migration.sql", "utf8").split("\n").filter((l) => l.startsWith("CREATE TABLE"));
for (const s of sql) {
  const t = s.match(/CREATE TABLE `(\w+)`/)[1];
  const [r] = await db.$queryRawUnsafe(`SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?`, t);
  if (Number(r.n)) { console.log("exists", t); continue; }
  await db.$executeRawUnsafe(s.replace(/;$/, ""));
  console.log("created", t);
}
await db.$disconnect();
