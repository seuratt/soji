import path from "node:path";
import { randomBytes, createHash } from "node:crypto";
import dotenv from "dotenv";
import prismaPkg from "@prisma/client";
import { chromium } from "playwright";
const ROOT = process.cwd();
dotenv.config({ path: path.join(ROOT, ".env"), quiet: true });
const prisma = new prismaPkg.PrismaClient();
const l = await prisma.academyLearner.findFirst({ where: { email: "qa-f1-percurso@example.test" } });
const secret = randomBytes(32).toString("hex"); const id = `shots_${randomBytes(6).toString("hex")}`;
await prisma.academySession.create({ data: { id, learnerId: l.id, tokenHash: createHash("sha256").update(secret).digest("hex") } });
const b = await chromium.launch();
try {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addCookies([{ name: "acad_s", value: secret, domain: "localhost", path: "/" }]);
  const p = await ctx.newPage();
  await p.goto("http://localhost:3040/pt/app/applications?ui=v2", { waitUntil: "networkidle" });
  const f = () => p.evaluate(() => { const e = document.activeElement; return `${e.tagName} ${e.getAttribute("aria-label")||e.textContent.trim().slice(0,30)} menus=${document.querySelectorAll('[role=menu]').length}`; });
  const btns = await p.locator("main [aria-haspopup='menu']").evaluateAll(els => els.map(e => e.getAttribute("aria-label") || e.textContent.trim()));
  console.log(btns.slice(0,4));
  const t = p.locator("main [aria-haspopup='menu']").first();
  await t.focus(); console.log("focus", await f());
  await p.keyboard.press("Enter"); await p.waitForTimeout(500); console.log("after enter", await f());
  await p.keyboard.press("Escape"); await p.waitForTimeout(800); console.log("after esc", await f());
} finally { await prisma.academySession.delete({ where: { id } }); await b.close(); await prisma.$disconnect(); }
