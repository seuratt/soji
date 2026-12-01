import { createRequire } from "node:module";
import { randomBytes, createHash } from "node:crypto";
const W = "/Users/pedroserra/Documents/Projects/soji-studio/.claude/worktrees/v2-redesign/";
const require = createRequire(W + "package.json");
const { chromium } = require("playwright");
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
let sid = null, restore = null;
try {
  const l = await prisma.academyLearner.findFirst({ where: { email: "app.test@example.test" } });
  restore = { plan: l.plan, currentPeriodEnd: l.currentPeriodEnd };
  await prisma.academyLearner.update({ where: { id: l.id }, data: { plan: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 30 * 86400_000) } });
  const secret = randomBytes(32).toString("hex"); sid = `shots_${randomBytes(6).toString("hex")}`;
  await prisma.academySession.create({ data: { id: sid, learnerId: l.id, tokenHash: createHash("sha256").update(secret).digest("hex") } });
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addCookies([{ name: "acad_s", value: secret, domain: "localhost", path: "/" }]);
  const p = await ctx.newPage();
  await p.goto("http://localhost:3040/pt/app/finance?ui=v2&goal=1", { waitUntil: "networkidle" });
  await p.waitForTimeout(1500);
  const afterOpen = new URL(p.url()).search;
  const dialog = await p.locator("[role=dialog]").count();
  await p.locator("[role=dialog] button[type=submit]").click();
  await p.waitForTimeout(3500);
  console.log(JSON.stringify({ afterOpen, dialog, afterSave: new URL(p.url()).search, dialogAfter: await p.locator("[role=dialog]").count() }));
  await b.close();
} finally {
  const l = await prisma.academyLearner.findFirst({ where: { email: "app.test@example.test" } });
  if (restore) await prisma.academyLearner.update({ where: { id: l.id }, data: restore });
  if (sid) await prisma.academySession.deleteMany({ where: { id: sid } });
  await prisma.$disconnect();
}
