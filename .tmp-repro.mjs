import dotenv from "dotenv"; dotenv.config({ quiet: true });
import prismaPkg from "@prisma/client"; import { chromium } from "playwright"; import { randomBytes, createHash } from "node:crypto";
const p = new prismaPkg.PrismaClient(); const base = "http://localhost:3041";
const l = await p.academyLearner.findFirst({ where: { email: "qa-f1-percurso@example.test" } });
const secret = randomBytes(32).toString("hex"); const id = `shots_${randomBytes(6).toString("hex")}`;
await p.academySession.create({ data: { id, learnerId: l.id, tokenHash: createHash("sha256").update(secret).digest("hex") } });
const b = await chromium.launch(); const out = [];
const st = (pg) => pg.evaluate(() => { const m = document.querySelector("#app-main"); const pgEl = m?.querySelector(".v2-page"); const a = document.activeElement; return { pending: m?.getAttribute("data-nav-pending"), inert: pgEl?.hasAttribute("inert"), skel: !!document.querySelector('[data-slot="v2-nav-skeleton"]'), label: m?.getAttribute("aria-label"), focus: a === document.body ? "body" : a?.id || a?.tagName }; });
try {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addCookies([{ name: "acad_s", value: secret, domain: "localhost", path: "/" }, { name: "v2slow", value: "1500", domain: "localhost", path: "/" }]);
  const pg = await ctx.newPage();
  // B1: unsaved guard holds the click
  await pg.goto(`${base}/pt/app/settings`, { waitUntil: "networkidle" });
  const name = pg.locator('input[name="name"], input[autocomplete="name"]').first();
  const orig = await name.inputValue(); await name.fill(orig + " x");
  await pg.locator('a[href="/pt/app/jobs"]:visible').first().click();
  await pg.waitForTimeout(700); out.push(["B1 guard open", await st(pg), await pg.getByRole("alertdialog").count()]);
  await pg.getByRole("button", { name: /continuar a editar/i }).click();
  await pg.waitForTimeout(1500); out.push(["B1 after cancel", await st(pg)]);
  await name.fill(orig + " y"); out.push(["B1 editable", (await name.inputValue()).endsWith(" y")]);
  await name.fill(orig);
  // M2: in-page link → focus main
  await pg.goto(`${base}/pt/app`, { waitUntil: "networkidle" });
  const inPage = pg.locator('#app-main .v2-page a[href^="/pt/app/jobs"]').first();
  await inPage.focus(); await pg.keyboard.press("Enter");
  await pg.waitForTimeout(500); out.push(["M2 pending focus", await st(pg)]);
  await pg.waitForURL(/\/pt\/app\/jobs/, { timeout: 30000 }); await pg.waitForTimeout(800); out.push(["M2 landed", await st(pg)]);
  // M3: back during pending
  await pg.locator('a[href="/pt/app/applications"]:visible').first().click(); await pg.waitForTimeout(500);
  await pg.goBack(); await pg.waitForTimeout(800); out.push(["M3 back", await st(pg)]);
  // M4: not-found
  await pg.goto(`${base}/pt/app/nao-existe-qa`, { waitUntil: "networkidle" });
  out.push(["M4 404", await pg.evaluate(() => ({ h1: document.querySelector("h1")?.textContent, empty: !!document.querySelector(".v2-empty"), shell: !!document.querySelector(".v2-shell") }))]);
  await pg.screenshot({ path: process.argv[2] + "/not-found_1440.png" });
} finally { await b.close(); await p.academySession.deleteMany({ where: { id } }); await p.$disconnect(); }
for (const o of out) console.log(JSON.stringify(o));
