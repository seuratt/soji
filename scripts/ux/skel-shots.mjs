#!/usr/bin/env node
/**
 * APP-545 · captures of loading states (skeletons) and CLS on the skeleton → content swap.
 *
 * Usage (dev server running, LOCAL database only; development build so `?slow=` works):
 *   node scripts/ux/skel-shots.mjs --out <folder> [--base http://localhost:3041] [--slow 1500]
 *
 * For each case it opens the start page, clicks the target (link, row, button), waits until the skeleton shows
 * (> 300 ms) and takes a screenshot, then waits for the new content and sums the layout shifts (CLS) that happened
 * from the click until 1 s after the URL/content settled. Writes <out>/skel-report.json. Reads only; one local
 * session for the trial test account, removed at the end.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeFileSync, mkdirSync } from "node:fs";
import { randomBytes, createHash } from "node:crypto";
import dotenv from "dotenv";
import prismaPkg from "@prisma/client";
import { chromium } from "playwright";

const { PrismaClient } = prismaPkg;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
dotenv.config({ path: path.join(ROOT, ".env"), quiet: true });
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : "1"]] : acc), []));
const base = args.base || "http://localhost:3041";
const out = args.out;
const slow = Number(args.slow || 1500);
if (!out) throw new Error("--out is required");
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL || "")) throw new Error("Refusing to run: DATABASE_URL is not local.");
mkdirSync(out, { recursive: true });

const prisma = new PrismaClient();
const A = (p) => `${base}/pt/app${p}`;
const CASES = [
  { name: "nav-hoje-para-vagas", start: "", click: (pg) => pg.locator('a[href="/pt/app/jobs"]:visible').first(), wait: "/pt/app/jobs" },
  { name: "nav-vagas-para-candidaturas", start: "/jobs", click: (pg) => pg.locator('a[href="/pt/app/applications"]:visible').first(), wait: "/pt/app/applications" },
  { name: "nav-candidaturas-para-dinheiro", start: "/applications", click: (pg) => pg.locator('a[href="/pt/app/finance"]:visible').first(), wait: "/pt/app/finance" },
  { name: "nav-dinheiro-para-perfil", start: "/finance", click: (pg) => pg.locator('a[href="/pt/app/profile"]:visible').first(), wait: "/pt/app/profile" },
  { name: "nav-perfil-para-hoje", start: "/profile", click: (pg) => pg.locator('a[href="/pt/app"]:visible').first(), wait: /\/pt\/app\/?$/ },
  { name: "scope-dinheiro-movimentos", start: "/finance", click: (pg) => pg.locator('a[href*="tab=movements"]:visible').first(), wait: /tab=movements/ },
  { name: "painel-vaga", start: "/jobs", click: (pg) => pg.locator(".v2-row-hit:visible").first(), wait: /job=/, panel: true },
  {
    name: "dialogo-comparar",
    start: "/jobs",
    prep: async (pg) => {
      const boxes = pg.locator('.v2-list [role="checkbox"]:visible');
      await boxes.nth(0).click();
      await boxes.nth(1).click();
      await pg.waitForTimeout(300);
    },
    click: (pg) => pg.getByRole("button", { name: /^Comparar$/ }).last(),
    wait: /compare=1/,
    panel: true,
  },
];
const only = args.only ? new Set(args.only.split(",")) : null;

const results = [];
const created = [];
let browser;
try {
  const learner = await prisma.academyLearner.findFirst({ where: { email: "qa-f1-percurso@example.test" } });
  if (!learner) throw new Error("Trial test account not found locally.");
  const secret = randomBytes(32).toString("hex");
  const id = `shots_${randomBytes(6).toString("hex")}`;
  await prisma.academySession.create({ data: { id, learnerId: learner.id, tokenHash: createHash("sha256").update(secret).digest("hex") } });
  created.push(id);
  browser = await chromium.launch();
  const host = new URL(base).hostname;
  for (const vp of [{ w: 1440, h: 900 }, { w: 390, h: 844 }]) {
    for (const c of CASES) {
      if (only && !only.has(c.name)) continue;
      const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
      await ctx.addCookies([{ name: "acad_s", value: secret, domain: host, path: "/" }, { name: "v2slow", value: String(slow), domain: host, path: "/" }]);
      const page = await ctx.newPage();
      await page.addInitScript(() => {
        window.__cls = [];
        new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__cls.push({ t: e.startTime, v: e.value, input: e.hadRecentInput }); }).observe({ type: "layout-shift", buffered: true });
      });
      const row = { case: c.name, viewport: vp.w };
      try {
        await page.goto(A(c.start), { waitUntil: "networkidle", timeout: 60000 });
        await page.waitForTimeout(400);
        if (c.prep) await c.prep(page);
        const t0 = await page.evaluate(() => performance.now());
        await c.click(page).click({ timeout: 10000 }).catch(() => c.click(page).dispatchEvent("click"));
        await page.waitForTimeout(700);
        const skel = await page.evaluate(() => ({
          nav: !!document.querySelector('[data-slot="v2-nav-skeleton"]'),
          scope: !!document.querySelector('[data-slot="v2-scope-skeleton"]'),
          any: document.querySelectorAll('[data-slot$="skeleton"]').length,
          busy: document.querySelector("#app-main")?.getAttribute("aria-busy") ?? null,
          status: [...document.querySelectorAll('[data-slot="v2-loading-status"]')].map((n) => n.textContent).filter(Boolean),
          current: [...document.querySelectorAll('a[aria-current="page"]')].filter((a) => a.offsetParent !== null).map((a) => a.getAttribute("href")),
          topTitle: document.querySelector(".v2-top-title")?.textContent ?? null,
        }));
        const file = `${c.name}_${vp.w}.png`;
        await page.screenshot({ path: path.join(out, file) });
        if (typeof c.wait === "string") await page.waitForURL((u) => u.pathname === c.wait, { timeout: 30000 });
        else await page.waitForURL(c.wait, { timeout: 30000 });
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(c.panel ? 2500 : 1200);
        const cls = await page.evaluate((t) => (window.__cls || []).filter((e) => e.t >= t && !e.input).reduce((s, e) => s + e.v, 0), t0);
        const after = await page.evaluate(() => document.querySelectorAll('[data-slot="v2-nav-skeleton"], [data-slot="v2-scope-skeleton"]').length);
        Object.assign(row, { ok: true, file, skeleton: skel, cls: Number(cls.toFixed(4)), skeletonLeft: after });
      } catch (e) {
        Object.assign(row, { ok: false, error: String(e).slice(0, 300) });
      }
      results.push(row);
      console.log(JSON.stringify(row));
      await ctx.close();
    }
  }
} finally {
  if (browser) await browser.close();
  if (created.length) await prisma.academySession.deleteMany({ where: { id: { in: created } } });
  await prisma.$disconnect();
  writeFileSync(path.join(out, only ? "skel-report-extra.json" : "skel-report.json"), JSON.stringify(results, null, 2));
}
