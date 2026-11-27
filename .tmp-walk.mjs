import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { randomBytes, createHash } from "node:crypto";
const p = new PrismaClient();
const OUT = "/Users/pedroserra/Documents/Projects/Candidaturas em Bulk/Estrategia Social/soji-app/revisoes-v2/APP-546/depois/manual";
import { mkdirSync } from "node:fs"; mkdirSync(OUT, { recursive: true });
const learner = await p.academyLearner.findFirst({ where: { email: "qa-f1-percurso@example.test" } });
const secret = randomBytes(32).toString("hex"); const sid = `shots_${randomBytes(6).toString("hex")}`;
await p.academySession.create({ data: { id: sid, learnerId: learner.id, tokenHash: createHash("sha256").update(secret).digest("hex") } });
const browser = await chromium.launch();
const log = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addCookies([{ name: "acad_s", value: secret, domain: "localhost", path: "/" }]);
  const page = await ctx.newPage();
  const errs = []; page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  await page.goto("http://localhost:3041/pt/app/jobs?ui=v2&view=all", { waitUntil: "networkidle" });
  for (let i = 0; i < 4; i++) { const more = page.getByRole("button", { name: /Mostrar mais/ }); if (await more.count()) { await more.click(); await page.waitForTimeout(300); } }
  const rows = page.locator("[data-v2-row], .v2-row");
  log.push(`rows ${await rows.count()}`);
  // Last rows: the ones the answers rule out, with the reason as the icon label.
  const lastIcons = await page.getByText(/onde não indicaste/).count();
  log.push(`reason labels ${lastIcons}`);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/vagas-nao-elegiveis-no-fim_1440.png` });
  // Filter "Só as que posso" hides them.
  await page.goto("http://localhost:3041/pt/app/jobs?ui=v2&view=all&f=can", { waitUntil: "networkidle" });
  for (let i = 0; i < 4; i++) { const more = page.getByRole("button", { name: /Mostrar mais/ }); if (await more.count()) { await more.click(); await page.waitForTimeout(300); } }
  log.push(`with can: reason labels ${await page.getByText(/onde não indicaste/).count()}`);
  // Open the last blocked job panel to see the reasons.
  await page.goto("http://localhost:3041/pt/app/jobs?ui=v2&view=all", { waitUntil: "networkidle" });
  for (let i = 0; i < 4; i++) { const more = page.getByRole("button", { name: /Mostrar mais/ }); if (await more.count()) { await more.click(); await page.waitForTimeout(300); } }
  const blockedTitle = page.locator('.v2-row').filter({ hasText: /onde não indicaste/ }).first().locator("a, button").first();
  if (await blockedTitle.count()) { await blockedTitle.click(); await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/painel-motivo-elegibilidade_1440.png` }); log.push(`panel text: ${(await page.locator('[role=dialog]').innerText()).includes("onde não indicaste")}`); }
  // Wizard walk: nationality BR+IT → workAuth gets EU with the note.
  await page.goto("http://localhost:3041/pt/app/onboarding?ui=v2&step=nationality", { waitUntil: "networkidle" });
  log.push(`url ${page.url().split("?")[1]}`);
  log.push(`console errors ${errs.length}: ${errs.slice(0,2).join(" | ").slice(0,200)}`);
} finally {
  await browser.close();
  await p.academySession.deleteMany({ where: { id: sid } });
  await p.$disconnect();
  console.log(log.join("\n"));
}
