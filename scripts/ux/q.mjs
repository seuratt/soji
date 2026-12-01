import dotenv from "dotenv"; import pkg from "@prisma/client";
dotenv.config({ path: process.cwd() + "/.env", quiet: true });
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL)) throw new Error("not local");
const db = new pkg.PrismaClient();
const q = process.argv[2];
console.log(JSON.stringify(await db.$queryRawUnsafe(q), (k, v) => typeof v === "bigint" ? Number(v) : v, 1));
await db.$disconnect();
