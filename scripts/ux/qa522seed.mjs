import dotenv from "dotenv"; import prismaPkg from "@prisma/client";
dotenv.config({ path: process.argv[3], quiet: true });
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) { console.error("not local"); process.exit(1); }
const db = new prismaPkg.PrismaClient();
const acc = await db.academyLearner.findFirst({ where: { email: "qa-f1-percurso@example.test" }, select: { id: true } });
if (process.argv[2] === "up") {
  for (let i = 1; i <= 6; i++) { const d = new Date(Date.UTC(2026, 10, 27 + i)); await db.finEntry.create({ data: { accountId: acc.id, kind: "INCOME", date: d, platform: "QA522", amountCents: 1000, currency: "EUR", baseCurrency: "EUR", status: "PENDING" } }); }
  console.log("up");
} else { const r = await db.finEntry.deleteMany({ where: { accountId: acc.id, platform: "QA522" } }); console.log("deleted", r.count); }
await db.$disconnect();
