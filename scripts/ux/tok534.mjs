import { createHash, randomBytes } from "node:crypto";
import dotenv from "dotenv";
import prismaPkg from "@prisma/client";
dotenv.config({ path: "/Users/pedroserra/Documents/Projects/soji-studio/.claude/worktrees/v2-redesign/.env", quiet: true });
const prisma = new prismaPkg.PrismaClient();
const mode = process.argv[2];
if (mode === "up") {
  const l = await prisma.academyLearner.findFirst({ where: { email: "academy.test@example.test" } });
  const secret = randomBytes(32).toString("hex");
  const t = await prisma.academyAuthToken.create({ data: { learnerId: l.id, purpose: "reset_password", tokenHash: createHash("sha256").update(secret).digest("hex"), expiresAt: new Date(Date.now() + 3600_000) } });
  console.log(JSON.stringify({ secret, id: t.id }));
} else {
  const r = await prisma.academyAuthToken.delete({ where: { id: process.argv[3] } });
  console.log("deleted", r.id);
}
await prisma.$disconnect();
