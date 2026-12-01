import { chromium } from "playwright";
const [secret] = process.argv.slice(2);
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addCookies([{ name: "acad_s", value: secret, domain: "127.0.0.1", path: "/" }]);
const p = await ctx.newPage(); await p.goto("http://127.0.0.1:3040/pt/app/jobs"); await p.waitForTimeout(2000);
console.log(await p.evaluate(() => [...document.querySelectorAll("main a, main button")].slice(0, 25).map((e) => e.tagName + ":" + (e.getAttribute("aria-label") || e.textContent).trim().slice(0, 50)).join("\n")));
console.log("radios", await p.locator('[role="radio"]').count());
await b.close();
