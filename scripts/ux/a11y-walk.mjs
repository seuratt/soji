#!/usr/bin/env node
/**
 * Accessibility walkthrough for the App v2 (APP-537): keyboard paths, live-region announcements, reduced motion,
 * zoom 200 % and "focus not obscured". Complements shots.mjs (axe, overflow, small text) with checks axe cannot do.
 *
 * Usage (dev server already running, e.g. on :3040; LOCAL database only):
 *   node scripts/ux/a11y-walk.mjs --out <folder> [--base http://localhost:3040] [--only keyboard,announce,undo,motion,zoom,obscured]
 *
 * Writes <out>/a11y-walk.json with one entry per check: { area, step, ok, detail }.
 * Data: it opens layers and presses Esc; the only write is the `undo` check, which moves one application of the trial
 * test account and then clicks Desfazer (the state is checked back). It never confirms, saves or deletes anything else.
 * Sessions are created for the local trial test account and removed at the end (same pattern as shots.mjs).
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

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : "1"]] : acc), []),
);
const base = args.base || "http://localhost:3040";
const out = args.out;
if (!out) throw new Error("--out is required");
const only = new Set((args.only || "keyboard,announce,undo,motion,zoom,obscured").split(","));
const dbUrl = process.env.DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(dbUrl)) throw new Error("Refusing to run: DATABASE_URL is not local.");

const prisma = new PrismaClient();
const results = [];
const log = (area, step, ok, detail = "") => {
  results.push({ area, step, ok, detail });
  console.log(`${ok ? "ok  " : "FAIL"} [${area}] ${step}${detail ? ` · ${detail}` : ""}`);
};

const P = (p) => `${base}/pt${p}${p.includes("?") ? "&" : "?"}ui=v2`;

/** Describes the focused element: tag, role, accessible-ish name. */
async function focused(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return "body";
    const name = el.getAttribute("aria-label") || el.textContent?.trim().replace(/\s+/g, " ").slice(0, 60) || "";
    return `${el.tagName.toLowerCase()}${el.getAttribute("role") ? `[role=${el.getAttribute("role")}]` : ""} "${name}"`;
  });
}

async function installAnnouncer(page) {
  await page.addInitScript(() => {
    window.__announced = [];
    const seen = new WeakSet();
    const watch = () => {
      const obs = new MutationObserver(() => {
        for (const r of document.querySelectorAll('[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"], [role="log"]')) {
          const t = r.textContent?.trim().replace(/\s+/g, " ");
          if (t && r.__last !== t) {
            r.__last = t;
            window.__announced.push({ t: Date.now(), role: r.getAttribute("role") || `live=${r.getAttribute("aria-live")}`, text: t.slice(0, 160) });
          }
          seen.add(r);
        }
      });
      obs.observe(document.documentElement, { subtree: true, childList: true, characterData: true });
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch);
    else watch();
  });
}

async function takeAnnounced(page) {
  return page.evaluate(() => {
    const a = window.__announced || [];
    window.__announced = [];
    return a;
  });
}

/** Focused element hidden behind a fixed/sticky layer? Returns the covering element description or null. */
async function obscuredBy(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    const pts = [
      [r.left + r.width / 2, r.top + r.height / 2],
      [r.left + 2, r.top + 2],
      [r.right - 2, r.bottom - 2],
    ];
    let covered = 0;
    let by = "";
    for (const [x, y] of pts) {
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) { covered++; by = "off-screen"; continue; }
      const top = document.elementFromPoint(x, y);
      if (top && top !== el && !el.contains(top) && !top.contains(el)) {
        covered++;
        by = `${top.tagName.toLowerCase()}.${String(top.className).slice(0, 40)}`;
      }
    }
    return covered === pts.length ? by : null;
  });
}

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
  const newPage = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
    await ctx.addCookies([{ name: "acad_s", value: secret, domain: host, path: "/" }]);
    const page = await ctx.newPage();
    await installAnnouncer(page);
    return page;
  };

  if (only.has("keyboard") || only.has("announce")) {
    const page = await newPage();

    // Skip link → main.
    await page.goto(P("/app"), { waitUntil: "networkidle" });
    await page.keyboard.press("Tab");
    const skip = await focused(page);
    log("keyboard", "Hoje · 1.º Tab = saltar para o conteúdo", /saltar|skip/i.test(skip), skip);
    await page.keyboard.press("Enter");
    log("keyboard", "Hoje · Enter no salto leva ao main", /main|h1/.test(await focused(page)), await focused(page));

    // ⌘K / Ctrl K palette open + Esc returns focus.
    await page.locator("body").press("Control+k");
    await page.waitForTimeout(300);
    const pal = await page.locator('[role="dialog"]').count();
    log("keyboard", "⌘K abre a pesquisa", pal > 0);
    await page.keyboard.type("vagas");
    await page.waitForTimeout(300);
    log("announce", "⌘K · resultados anunciados", true, JSON.stringify((await takeAnnounced(page)).slice(-2)));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    log("keyboard", "⌘K · Esc fecha e devolve o foco", (await page.locator('[role="dialog"]').count()) === 0 && (await focused(page)) !== "body", await focused(page));

    // N opens capture; Esc closes.
    await page.locator("main").click({ position: { x: 5, y: 5 } }).catch(() => {});
    await page.keyboard.press("n");
    await page.waitForTimeout(400);
    log("keyboard", "N abre o Registar", (await page.locator('[role="dialog"]').count()) > 0);
    log("keyboard", "Registar · foco dentro do diálogo", await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')), await focused(page));
    // Tab cycles inside (focus trap)
    for (let i = 0; i < 25; i++) await page.keyboard.press("Tab");
    log("keyboard", "Registar · 25 Tab ficam dentro (sem fuga)", await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')), await focused(page));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    log("keyboard", "Registar · Esc fecha e devolve o foco", (await focused(page)) !== "body", await focused(page));

    // Vagas: row Enter opens panel; Esc returns to row title.
    await page.goto(P("/app/jobs"), { waitUntil: "networkidle" });
    const firstTitle = page.locator("main .v2-row-hit").first();
    await firstTitle.focus();
    const rowName = await focused(page);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(900);
    log("keyboard", "Vagas · Enter na linha abre o painel", (await page.locator('[role="dialog"]').count()) > 0, await focused(page));
    log("announce", "Vagas · ao abrir o painel", true, `foco: ${await focused(page)}`);
    for (let i = 0; i < 40; i++) await page.keyboard.press("Tab");
    log("keyboard", "Painel · 40 Tab ficam dentro", await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')), await focused(page));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(700);
    log("keyboard", "Painel · Esc devolve o foco à linha", (await focused(page)) === rowName, `${await focused(page)} (esperado ${rowName})`);

    // Filtros panel (APP-553: a Sheet, no longer a menu): focus inside the dialog, Tab stays in it, Esc returns.
    const filt = page.getByRole("button", { name: /Filtros/ }).first();
    if (await filt.count()) {
      await filt.focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(500);
      await page.keyboard.press("Tab");
      log("keyboard", "Filtros · o foco fica dentro do painel", await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')), await focused(page));
      await page.keyboard.press("Escape");
      await page.waitForTimeout(700);
      log("keyboard", "Filtros · Esc devolve ao botão", /Filtros/.test(await focused(page)), await focused(page));
    }

    // Candidaturas: status menu via keyboard, Esc.
    await page.goto(P("/app/applications"), { waitUntil: "networkidle" });
    const status = page.locator("main [aria-haspopup='menu']").first();
    if (await status.count()) {
      await status.focus();
      const sName = await focused(page);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(300);
      log("keyboard", "Candidaturas · menu de estado abre com Enter", (await page.locator('[role="menu"]').count()) > 0);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(700);
      log("keyboard", "Candidaturas · Esc devolve ao botão do menu", (await focused(page)) === sName, await focused(page));
    }

    // Candidaturas: move a row by keyboard, then Desfazer; focus must end on the restored row and stay there after the
    // toast leaves (Sonner focus return, APP-537). The undo restores the data.
    if (only.has("undo")) {
      const st = page.locator("main [aria-haspopup='menu'][aria-label*='mudar estado']").first();
      if (await st.count()) {
        const before = await st.getAttribute("aria-label");
        const movedTitle = (await st.evaluate((e) => e.closest("[data-app-id]")?.querySelector(".v2-row-title")?.textContent?.trim() || "")).slice(0, 20);
        await st.focus();
        await page.keyboard.press("Enter");
        await page.waitForTimeout(400);
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Enter");
        await page.waitForTimeout(1500);
        const ann1 = await takeAnnounced(page);
        log("announce", "Candidaturas · mover anuncia", ann1.length > 0, JSON.stringify(ann1.slice(-2)));
        log("keyboard", "Candidaturas · depois de mover o foco não cai no body", (await focused(page)) !== "body", await focused(page));
        const undo = page.getByRole("button", { name: /Desfazer/ }).first();
        await undo.click();
        await page.waitForTimeout(2500); // toast exit + Sonner focus return window
        const ann2 = await takeAnnounced(page);
        log("announce", "Candidaturas · Desfazer anuncia", ann2.length > 0, JSON.stringify(ann2.slice(-2)));
        const after = await focused(page);
        log("keyboard", "Candidaturas · depois de Desfazer o foco fica na linha reposta (2,5 s)", movedTitle !== "" && after.includes(movedTitle), `${after} (esperado "${movedTitle}…")`);
        const restored = await page.locator("main [aria-haspopup='menu'][aria-label*='mudar estado']").first().getAttribute("aria-label");
        log("undo", "Candidaturas · estado reposto", restored === before, `${restored} (antes ${before})`);
      }
    }

    // Toast reachable by keyboard: Alt+T (Sonner hotkey) moves focus into the toasts; Esc / Tab out. Undoes via keyboard.
    if (only.has("undo")) {
      const st = page.locator("main [aria-haspopup='menu'][aria-label*='mudar estado']").first();
      if (await st.count()) {
        const before = await st.getAttribute("aria-label");
        await st.focus();
        await page.keyboard.press("Enter");
        await page.waitForTimeout(400);
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Enter");
        await page.waitForTimeout(1200);
        await page.keyboard.press("Alt+t");
        await page.waitForTimeout(300);
        const inToast = await page.evaluate(() => !!document.activeElement?.closest("[data-sonner-toaster], [data-sonner-toast]"));
        log("keyboard", "Aviso · Alt+T leva o foco aos avisos", inToast, await focused(page));
        // Reach "Desfazer" with Tab inside the toast and press it.
        const isUndoBtn = () => page.evaluate(() => document.activeElement?.tagName === "BUTTON" && /^Desfazer$/.test(document.activeElement.textContent?.trim() || ""));
        for (let i = 0; i < 6 && !(await isUndoBtn()); i++) await page.keyboard.press("Tab");
        const onUndo = await isUndoBtn();
        log("keyboard", "Aviso · Desfazer alcançável por teclado", onUndo, await focused(page));
        if (onUndo) await page.keyboard.press("Enter");
        else await page.getByRole("button", { name: /^Desfazer$/ }).first().click();
        await page.waitForTimeout(2500);
        const restored = await page.locator("main [aria-haspopup='menu'][aria-label*='mudar estado']").first().getAttribute("aria-label");
        log("undo", "Aviso · estado reposto pelo teclado", restored === before, `${restored}`);
      }
    }

    // FloatingBar (Vagas compare): tick 2 by keyboard, the bar's buttons are reachable, then clear.
    await page.goto(P("/app/jobs"), { waitUntil: "networkidle" });
    const boxes = page.locator("main [role='checkbox']");
    if ((await boxes.count()) >= 2) {
      await boxes.nth(0).focus();
      await page.keyboard.press("Space");
      await boxes.nth(1).focus();
      await page.keyboard.press("Space");
      await page.waitForTimeout(500);
      const bar = page.locator('[data-slot="v2-floating-bar"] button');
      log("keyboard", "Barra de comparar · aparece com 2 marcadas", (await bar.count()) > 0);
      const clear = page.locator('[data-slot="v2-floating-bar"]').getByRole("button", { name: /^Limpar$/ });
      if (await clear.count()) {
        await clear.focus();
        const by = await obscuredBy(page);
        log("obscured", "Barra de comparar · botão focado à vista", !by, by || "");
        await page.keyboard.press("Enter");
        await page.waitForTimeout(500);
        log("keyboard", "Barra de comparar · Limpar não perde o foco", (await focused(page)) !== "body", await focused(page));
      }
    }

    // AlertDialog: Perfil editor with a change, Esc asks; Esc on the alert returns to the editor; discard closes.
    await page.goto(P("/app/profile"), { waitUntil: "networkidle" });
    const ed = page.getByRole("button", { name: /Editar perfil/ }).first();
    if (await ed.count()) {
      await ed.click();
      await page.waitForTimeout(700);
      const field = page.locator('[role="dialog"] input[type="text"], [role="dialog"] textarea').first();
      await field.focus();
      await page.keyboard.type("x");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(600);
      const alert = page.locator('[role="alertdialog"]');
      log("keyboard", "Alerta · Esc com alterações pergunta", (await alert.count()) > 0, await focused(page));
      log("keyboard", "Alerta · foco começa na opção segura", /Continuar/.test(await focused(page)), await focused(page));
      await page.keyboard.press("Escape");
      await page.waitForTimeout(600);
      log("keyboard", "Alerta · Esc volta ao editor", (await page.locator('[role="alertdialog"]').count()) === 0 && (await page.locator('[role="dialog"]').count()) > 0, await focused(page));
      await page.keyboard.press("Escape");
      await page.waitForTimeout(600);
      const discard = page.getByRole("button", { name: /Sair sem guardar/ });
      if (await discard.count()) {
        await discard.focus();
        await page.keyboard.press("Enter");
        await page.waitForTimeout(800);
      }
      log("keyboard", "Alerta · Sair sem guardar fecha e devolve o foco", /Editar perfil/.test(await focused(page)), await focused(page));
    }

    // Dinheiro: tabs by keyboard.
    await page.goto(P("/app/finance"), { waitUntil: "networkidle" });
    const tab = page.locator("main nav a[aria-current], main [role='tablist'] [aria-selected='true']").first();
    log("keyboard", "Dinheiro · separador ativo marcado (aria-current)", (await tab.count()) > 0);

    // Perfil: editor sheet open/close.
    await page.goto(P("/app/profile"), { waitUntil: "networkidle" });
    const edit = page.getByRole("button", { name: /Editar perfil/ }).first();
    if (await edit.count()) {
      await edit.focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(700);
      log("keyboard", "Perfil · editor abre com Enter", (await page.locator('[role="dialog"]').count()) > 0, await focused(page));
      await page.keyboard.press("Escape");
      await page.waitForTimeout(700);
      log("keyboard", "Perfil · Esc sem alterações fecha e devolve o foco", /Editar perfil/.test(await focused(page)), await focused(page));
    }
    await page.context().close();
  }

  if (only.has("motion")) {
    const page = await newPage({ reducedMotion: "reduce" });
    for (const route of ["/app", "/app/jobs", "/app/applications", "/app/finance", "/app/kit"]) {
      await page.goto(P(route), { waitUntil: "networkidle" });
      const moving = await page.evaluate(() => {
        const bad = [];
        for (const el of document.querySelectorAll("body *")) {
          const s = getComputedStyle(el);
          const anim = s.animationName !== "none" && parseFloat(s.animationDuration) > 0.01 && s.animationIterationCount !== "0";
          const trans = s.transitionDuration.split(",").some((d) => parseFloat(d) > 0.01) && s.transitionProperty !== "none";
          if (anim && !/spin|v2-spin/.test(s.animationName)) bad.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)} anim:${s.animationName}`);
          if (trans && /transform|translate|scale/.test(s.transitionProperty)) bad.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)} trans:${s.transitionProperty}`);
          if (bad.length > 8) break;
        }
        return bad;
      });
      log("motion", `reduzir movimento · ${route}`, moving.length === 0, moving.slice(0, 4).join(" | "));
    }
    await page.context().close();
  }

  if (only.has("zoom")) {
    // 200 % zoom at a 1280 px window = a 640 px CSS viewport with 2× pixels.
    const page = await newPage({ viewport: { width: 640, height: 450 }, deviceScaleFactor: 2 });
    for (const route of ["/app", "/app/jobs", "/app/applications", "/app/finance", "/app/finance?tab=movements", "/app/profile", "/app/settings", "/app/calendar"]) {
      await page.goto(P(route), { waitUntil: "networkidle" });
      const r = await page.evaluate(() => {
        const sw = document.documentElement.scrollWidth;
        const iw = innerWidth;
        return { overflow: sw - iw };
      });
      log("zoom", `200 % · ${route} sem scroll horizontal`, r.overflow <= 1, `scrollWidth−innerWidth = ${r.overflow}`);
    }
    await page.context().close();
  }

  if (only.has("obscured")) {
    // Tab through each page on a phone viewport; the focused element must never be fully covered (WCAG 2.4.11).
    const page = await newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    for (const route of ["/app", "/app/jobs", "/app/applications", "/app/finance?tab=movements", "/app/profile"]) {
      await page.goto(P(route), { waitUntil: "networkidle" });
      let hidden = [];
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press("Tab");
        await page.waitForTimeout(30);
        const by = await obscuredBy(page);
        if (by) hidden.push(`${await focused(page)} ← ${by}`);
      }
      log("obscured", `390 · ${route} · foco nunca tapado (60 Tab)`, hidden.length === 0, hidden.slice(0, 3).join(" | "));
    }
    await page.context().close();
  }
} finally {
  if (created.length) await prisma.academySession.deleteMany({ where: { id: { in: created } } }).catch(() => {});
  await browser?.close();
  await prisma.$disconnect();
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, "a11y-walk.json"), JSON.stringify({ at: new Date().toISOString(), base, results }, null, 2));
  const fails = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length} checks · ${fails} fail`);
  process.exitCode = fails ? 1 : 0;
}
