import { createRequire } from "module";
const W = "/Users/pedroserra/Documents/Projects/soji-studio/.claude/worktrees/v2-redesign/";
const require = createRequire(W + "package.json");
const { PrismaClient } = require("@prisma/client");
const { chromium } = require("playwright");
const AxeBuilder = require("@axe-core/playwright").default;
const { randomBytes, createHash } = require("crypto");
const prisma = new PrismaClient();
const out = {};
const sid = `shots_${randomBytes(6).toString("hex")}`;
const secret = randomBytes(32).toString("hex");
const learner = await prisma.academyLearner.findFirst({ where: { email: "qa-f1-percurso@example.test" } });
await prisma.academySession.create({ data: { id: sid, learnerId: learner.id, tokenHash: createHash("sha256").update(secret).digest("hex") } });
const tags = ["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"];
const axe = async (page, label) => {
  const r = await new AxeBuilder({ page }).withTags(tags).analyze();
  out[label] = r.violations.filter(v => ["serious","critical"].includes(v.impact)).map(v => v.id + ":" + v.nodes.length + ":" + v.nodes.slice(0,2).map(n=>n.target.join(" ")).join("|"));
};
const browser = await chromium.launch();
try {
  for (const theme of ["light","dark"]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: theme });
    await ctx.addCookies([{ name: "acad_s", value: secret, domain: "localhost", path: "/" }]);
    await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, theme);
    const page = await ctx.newPage();
    const errs = []; page.on("console", m => { if (m.type()==="error") errs.push(m.text().slice(0,160)); });
    await page.goto("http://localhost:3040/pt/app/calendar?ui=v2", { waitUntil: "networkidle" });
    await page.getByRole("radio", { name: "Semana" }).click();
    await page.waitForTimeout(800);
    await axe(page, `semana-${theme}`);
    await page.getByRole("button", { name: "Novo lembrete" }).first().click();
    await page.waitForTimeout(800);
    await axe(page, `novo-lembrete-${theme}`);
    await page.keyboard.press("Escape");
    await page.goto("http://localhost:3040/pt/app/settings?ui=v2", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Apagar a minha conta" }).click();
    await page.waitForTimeout(800);
    await axe(page, `apagar-conta-${theme}`);
    await page.keyboard.press("Escape");
    for (const loc of ["en","es"]) {
      for (const p of ["settings","help","calendar"]) {
        await page.goto(`http://localhost:3040/${loc}/app/${p}?ui=v2`, { waitUntil: "networkidle" });
        const txt = await page.locator("main").innerText();
        out[`${loc}-${p}-${theme}-ptLeak`] = /Guardar|Definições|Lembrete|Calendário|Pesquisar/.test(txt) && loc==="en" ? txt.match(/Guardar|Definições|Lembrete|Calendário|Pesquisar/g) : null;
        if (theme==="light") await axe(page, `${loc}-${p}`);
      }
    }
    out[`console-${theme}`] = errs.filter(e => /hydrat|Warning/i.test(e)).slice(0,5);
    await ctx.close();
  }
} finally {
  await browser.close();
  await prisma.academySession.delete({ where: { id: sid } });
  await prisma.$disconnect();
}
console.log(JSON.stringify(out, null, 1));
