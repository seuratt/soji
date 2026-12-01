import { createRequire } from "node:module";
import { randomBytes, createHash } from "node:crypto";
const W = "/Users/pedroserra/Documents/Projects/soji-studio/.claude/worktrees/v2-redesign/";
const require = createRequire(W + "package.json");
const { chromium } = require("playwright");
const { AxeBuilder } = require("@axe-core/playwright");
const { PrismaClient } = require("@prisma/client");
const OUT = "/Users/pedroserra/Documents/Projects/Candidaturas em Bulk/Estrategia Social/soji-app/revisoes-v2/APP-529/depois/manual/";
const prisma = new PrismaClient();
const created = [];
const shots = [];
try {
  const sess = {};
  for (const [k, email] of [["trial", "qa-f1-percurso@example.test"], ["free", "academy.test@example.test"]]) {
    const l = await prisma.academyLearner.findFirst({ where: { email } });
    const secret = randomBytes(32).toString("hex");
    const id = `shots_${randomBytes(6).toString("hex")}`;
    await prisma.academySession.create({ data: { id, learnerId: l.id, tokenHash: createHash("sha256").update(secret).digest("hex") } });
    created.push(id); sess[k] = secret;
  }
  const browser = await chromium.launch();
  const base = "http://localhost:3040/pt/app/profile?ui=v2&v2ready=profile";
  const cases = [
    ["trial", "editor", `${base}&edit=all`],
    ["trial", "editor-preferencias", `${base}&edit=preferences`],
    ["free", "editor", `${base}&edit=all`],
    ["trial", "cvcheck", `${base}&check=1`],
    ["free", "cvcheck", `${base}&check=1`],
  ];
  for (const [acc, name, url] of cases) for (const [w, h, theme] of [[390, 844, "light"], [1440, 900, "dark"]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, isMobile: w < 768, hasTouch: w < 768 });
    await ctx.addCookies([{ name: "acad_s", value: sess[acc], domain: "localhost", path: "/" }]);
    await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, theme);
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    const file = `${acc}_${name}_${w}_${theme}.png`;
    await page.screenshot({ path: OUT + file });
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    const bad = axe.violations.filter((v) => ["serious", "critical"].includes(v.impact));
    const small = await page.evaluate(() => [...document.querySelectorAll("[role=dialog] *")].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).length);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    shots.push({ file, axe: bad.map((v) => `${v.id}(${v.nodes.length})`).join(",") || 0, small, overflow });
    await ctx.close();
  }
  await browser.close();
} finally {
  await prisma.academySession.deleteMany({ where: { id: { in: created } } });
  await prisma.$disconnect();
}
console.table(shots);
