#!/usr/bin/env node
/**
 * Screenshot bank for the App v2 redesign (APP-510, PLANO_REDESIGN_UX_UI.md §2.1).
 *
 * Visits each route in 6 variants (390×844, 768×1024, 1440×900 × light/dark) with local test accounts, saves full-page
 * screenshots and writes report.json (merged across runs into the same folder, see mergeReport) with automatic checks:
 *   (a) horizontal overflow  (elements past the viewport, ignoring content clipped by an overflow-x auto/scroll/hidden ancestor)
 *   (b) visible text under 12 px
 *   (c) axe (wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa; no best-practice): serious + critical violations.
 *       One narrow, documented exception (Lead decision, APP-518): a `target-size` node is accepted when EVERY node axe
 *       relates to it (the elements that obscure or crowd it) is the v2 FloatingBar or the shell bottom bar/+ button
 *       (FLOATING_LAYERS). Content scrolls out from under these sticky/fixed layers, so the target stays fully reachable
 *       (WCAG 2.5.8 judges the target). Accepted nodes are not failures but stay visible in report.json as
 *       `axeAccepted: [{ id, reason: "accepted:floating-layer", ... }]`. Every other target-size result still fails.
 *   (d) window.confirm calls (stubbed to return false, so nothing destructive is confirmed; reported, not a failure)
 *   (e) page height
 * Exits 1 if (a), (b) or (c) fail on any capture.
 *
 * The dev server must already be running (yours, e.g. `npm run dev -- -p 3040`). Sessions are created directly in the
 * LOCAL database and removed at the end; the script refuses to run if DATABASE_URL is not localhost/127.0.0.1.
 *
 * Usage:
 *   node scripts/ux/shots.mjs --ticket APP-510 --phase depois --routes /app/kit --accounts pro --ui v2
 * Options:
 *   --ticket APP-5NN        (required) output folder name
 *   --phase antes|depois    (required)
 *   --routes /app,/app/jobs (comma separated; the /pt locale is added; query strings allowed)
 *   --accounts pro,trial,free   pro = app.test (set to ACTIVE, restored after), trial = qa-f1-percurso, free = academy.test,
 *                           anon = signed out (APP-534, sign-in pages)
 *   --ui v1|v2              adds ?ui= (only honoured by a development server)
 *   --base http://localhost:3040
 *   --locale pt
 *   --out-root <soji-app folder>   default: the soji-app planning folder
 *   --ignore-selector "<css>"  excluded from every check
 *   --scope main            check only the page content (#app-main): use it while the v1 shell is still around (until APP-511);
 *                           screenshots stay full page
 *   --variants 390-light,1440-dark   subset of the 6 variants
 *   --storage "soji.apps.view.=board"   (APP-520) localStorage preferences for the run: every key starting with the
 *                           prefix reads as the value (per-account keys such as the Lista/Quadro choice); comma separated
 *   --tag board             (APP-520) added to the file names, so a run with --storage does not overwrite the plain one
 *   --click "<sel>||<sel>"  (APP-552) Playwright selectors clicked in order after the load (dialogs, steps); use with --tag
 */
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import prismaPkg from "@prisma/client";

const { PrismaClient } = prismaPkg;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
dotenv.config({ path: path.join(ROOT, ".env"), quiet: true });

const DEFAULT_OUT_ROOT = "/Users/pedroserra/Documents/Projects/Candidaturas em Bulk/Estrategia Social/soji-app";
const ACCOUNTS = {
  pro: { email: "app.test@example.test", forcePro: true },
  trial: { email: "qa-f1-percurso@example.test" },
  free: { email: "academy.test@example.test" },
  // APP-534: signed out (sign-in pages). No session, no cookie, nothing written to the database.
  anon: { anonymous: true },
};
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
// APP-553 round 3: one state file for every worktree of this machine (several worktrees share the local database and the
// test accounts; a per-worktree file let two runs overwrite each other's restore values, leaving app.test on ACTIVE).
const STATE_FILE = path.join(os.tmpdir(), "soji-shots-state.json");
const ALL_VARIANTS = [
  { w: 390, h: 844, theme: "light" },
  { w: 390, h: 844, theme: "dark" },
  { w: 768, h: 1024, theme: "light" },
  { w: 768, h: 1024, theme: "dark" },
  { w: 1440, h: 900, theme: "light" },
  { w: 1440, h: 900, theme: "dark" },
];

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else {
      out[key] = next;
      i++;
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const ticket = args.ticket;
const phase = args.phase;
if (!ticket || !/^APP-\d{3}$/.test(ticket) || !["antes", "depois"].includes(phase)) {
  console.error("Usage: node scripts/ux/shots.mjs --ticket APP-5NN --phase antes|depois --routes /app,... [--accounts pro,trial,free] [--ui v1|v2]");
  process.exit(2);
}
const routes = String(args.routes || "/app").split(",").map((r) => r.trim()).filter(Boolean);
const accounts = String(args.accounts || "pro").split(",").map((a) => a.trim()).filter(Boolean);
for (const a of accounts) if (!ACCOUNTS[a]) {
  console.error(`Unknown account "${a}" (use pro, trial, free).`);
  process.exit(2);
}
const ui = args.ui === "v1" || args.ui === "v2" ? args.ui : null;
const base = String(args.base || "http://localhost:3040").replace(/\/$/, "");
const locale = String(args.locale || "pt");
const outRoot = String(args["out-root"] || DEFAULT_OUT_ROOT);
const ignoreSelector = typeof args["ignore-selector"] === "string" ? args["ignore-selector"] : null;
const scopeMain = args.scope === "main";
const storagePrefs = String(args.storage || "")
  .split(",")
  .map((p) => p.split("="))
  .filter((kv) => kv.length === 2 && kv[0])
  .map(([k, v]) => [k.trim(), v.trim()]);
const tag = typeof args.tag === "string" && /^[a-z0-9-]{1,20}$/.test(args.tag) ? args.tag : null;
// APP-552: Playwright selectors clicked in order after the page loads ("||" between them), to capture dialogs and steps.
const clicks = typeof args.click === "string" ? args.click.split("||").map((x) => x.trim()).filter(Boolean) : [];
const variants = args.variants
  ? String(args.variants).split(",").map((v) => {
      const [w, theme] = v.split("-");
      const found = ALL_VARIANTS.find((x) => String(x.w) === w && x.theme === theme);
      if (!found) {
        console.error(`Unknown variant "${v}".`);
        process.exit(2);
      }
      return found;
    })
  : ALL_VARIANTS;

// Safety: local database only.
const dbUrl = process.env.DATABASE_URL || "";
let dbHost = "";
try {
  dbHost = new URL(dbUrl).hostname;
} catch {
  /* invalid url */
}
if (!["localhost", "127.0.0.1", "::1"].includes(dbHost)) {
  console.error(`Refusing to run: DATABASE_URL host is "${dbHost || "?"}", not a local database.`);
  process.exit(2);
}

const outDir = path.join(outRoot, "revisoes-v2", ticket, phase);
mkdirSync(outDir, { recursive: true });

const slug = (r) => r.replace(/^\//, "").replace(/[/?=&]+/g, "_").replace(/_+$/, "") || "root";
const withUi = (route) => {
  const url = new URL(`${base}/${locale}${route.startsWith("/") ? route : `/${route}`}`);
  if (ui) url.searchParams.set("ui", ui);
  return url.toString();
};

/** In-page checks: overflow, small text, height. Runs in the browser. */
function pageChecks({ ignore, scopeMain }) {
  const vw = document.documentElement.clientWidth;
  const ignored = (el) => (ignore ? !!el.closest(ignore) : false) || (scopeMain ? !el.closest("#app-main") : false);
  const visible = (el) => {
    const s = getComputedStyle(el);
    if (s.visibility === "hidden" || s.display === "none" || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const clippedByAncestor = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ox = getComputedStyle(p).overflowX;
      if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") {
        const pr = p.getBoundingClientRect();
        if (pr.right <= vw + 1) return true;
      }
    }
    return false;
  };
  const describe = (el) => {
    const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 3).join(".") : "";
    return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls ? `.${cls}` : ""} "${(el.textContent || "").trim().slice(0, 40)}"`;
  };
  const all = [...document.body.querySelectorAll("*")];
  const overflow = [];
  for (const el of all) {
    if (ignored(el) || !visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1 && !clippedByAncestor(el)) overflow.push({ el: describe(el), right: Math.round(r.right), vw });
  }
  const smallText = [];
  for (const el of all) {
    if (ignored(el) || !visible(el)) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText) continue;
    if (el.closest("[aria-hidden='true'], .sr-only, script, style, noscript")) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < 12) smallText.push({ el: describe(el), fontSize: fs });
  }
  return {
    overflow: overflow.slice(0, 20),
    overflowCount: overflow.length,
    smallText: smallText.slice(0, 20),
    smallTextCount: smallText.length,
    height: document.documentElement.scrollHeight,
    uiAttr: document.body.getAttribute("data-ui") || "v1",
    title: document.title,
  };
}

const prisma = new PrismaClient();
const created = [];
const restore = [];
/** Sticky/fixed layers that content scrolls out from under (see the (c) note at the top). */
const FLOATING_LAYERS = ".v2-fbar, .v2-tabbar, .v2-fab";

/**
 * Splits serious axe violations into failures and target-size nodes accepted because only a floating layer obscures
 * them. A node is accepted only if it has related nodes and every one of them resolves inside FLOATING_LAYERS.
 */
async function splitFloatingLayer(page, violations) {
  const bad = [];
  const accepted = [];
  for (const v of violations) {
    if (v.id !== "target-size") {
      bad.push(v);
      continue;
    }
    const keep = [];
    for (const n of v.nodes) {
      const related = [...(n.any ?? []), ...(n.all ?? []), ...(n.none ?? [])].flatMap((c) => c.relatedNodes ?? []).map((r) => r.target);
      const allFloating =
        related.length > 0 &&
        (await page.evaluate(
          ({ targets, sel }) =>
            targets.every((t) => {
              // axe's selector may be short (".v2-btn--ghost"): accept only if EVERY element it matches is in a floating
              // layer, so an ambiguous selector can never excuse a node obscured by something else.
              const els = [...document.querySelectorAll(Array.isArray(t) ? t[t.length - 1] : t)];
              return els.length > 0 && els.every((el) => el.closest(sel));
            }),
          { targets: related, sel: FLOATING_LAYERS },
        ));
      if (allFloating) accepted.push({ id: v.id, reason: "accepted:floating-layer", target: n.target?.join(" "), obscuredBy: related.map((t) => (Array.isArray(t) ? t.join(" ") : t)) });
      else keep.push(n);
    }
    if (keep.length) bad.push({ ...v, nodes: keep });
  }
  return { bad, accepted };
}

const report = { ticket, phase, outDir, base, ui, routes, accounts, axeTags: AXE_TAGS, ignoreSelector, scope: scopeMain ? "main" : "page", startedAt: new Date().toISOString(), captures: [] };
let failed = false;
let browser;

try {
  // O1: clean up after a previous run that was killed (kill -9 skips `finally`).
  const stale = await prisma.academySession.deleteMany({ where: { id: { startsWith: "shots_" } } });
  if (stale.count) console.warn(`Removed ${stale.count} stale shots_* session(s) from a previous run.`);
  if (existsSync(STATE_FILE)) {
    const prev = JSON.parse(readFileSync(STATE_FILE, "utf8"));
    // APP-553: another run still going (its pid is alive) — never "restore" its Pro state mid-run, and never save it as
    // the value to restore (that is how app.test was left on ACTIVE): refuse instead.
    if (prev.pid && prev.pid !== process.pid) {
      let alive = false;
      try {
        process.kill(prev.pid, 0);
        alive = true;
      } catch {}
      if (alive) throw new Error(`Another shots.mjs run (pid ${prev.pid}) is changing the test accounts; wait for it to finish.`);
    }
    for (const r of prev.restore || []) {
      await prisma.academyLearner.update({
        where: { id: r.id },
        data: { plan: r.data.plan, currentPeriodEnd: r.data.currentPeriodEnd ? new Date(r.data.currentPeriodEnd) : null },
      });
    }
    unlinkSync(STATE_FILE);
    console.warn(`Restored ${prev.restore?.length || 0} account(s) left changed by a previous run.`);
  }

  // Sessions (and Pro state) per account.
  const sessions = {};
  for (const key of accounts) {
    const spec = ACCOUNTS[key];
    if (spec.anonymous) continue;
    const learner = await prisma.academyLearner.findFirst({ where: { email: spec.email } });
    if (!learner) throw new Error(`Test account ${spec.email} not found in the local database.`);
    if (spec.forcePro) {
      restore.push({ id: learner.id, data: { plan: learner.plan, currentPeriodEnd: learner.currentPeriodEnd } });
      // Written before the change, so a killed run can be undone at the next start.
      writeFileSync(STATE_FILE, JSON.stringify({ savedAt: new Date().toISOString(), pid: process.pid, restore }, null, 2));
      await prisma.academyLearner.update({
        where: { id: learner.id },
        data: { plan: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 30 * 86400_000) },
      });
    }
    const secret = randomBytes(32).toString("hex");
    const id = `shots_${randomBytes(6).toString("hex")}`;
    await prisma.academySession.create({
      data: { id, learnerId: learner.id, tokenHash: createHash("sha256").update(secret).digest("hex") },
    });
    created.push(id);
    sessions[key] = secret;
  }

  browser = await chromium.launch();
  const host = new URL(base).hostname;

  for (const key of accounts) {
    for (const v of variants) {
      const ctx = await browser.newContext({
        viewport: { width: v.w, height: v.h },
        deviceScaleFactor: 1,
        colorScheme: v.theme,
        isMobile: v.w < 768,
        hasTouch: v.w < 768,
      });
      if (sessions[key]) await ctx.addCookies([{ name: "acad_s", value: sessions[key], domain: host, path: "/" }]);
      await ctx.addInitScript(({ theme, prefs }) => {
        try {
          localStorage.setItem("theme", theme);
        } catch {
          /* storage blocked */
        }
        if (prefs.length) {
          const get = Storage.prototype.getItem;
          Storage.prototype.getItem = function (k) {
            const hit = prefs.find(([p]) => String(k).startsWith(p));
            return hit ? hit[1] : get.call(this, k);
          };
        }
        window.__confirmCalls = 0;
        // Never confirm destructive actions during captures: count the call and answer "cancel".
        window.confirm = () => {
          window.__confirmCalls++;
          return false;
        };
      }, { theme: v.theme, prefs: storagePrefs });
      const page = await ctx.newPage();
      const consoleErrors = [];
      page.on("pageerror", (e) => consoleErrors.push(String(e.message).slice(0, 200)));
      // APP-553: console errors too (React warnings in development show as the Next "Issue" badge); reported, not a failure.
      page.on("console", (m) => m.type() === "error" && consoleErrors.push(`console: ${m.text().slice(0, 300)}`));
      for (const route of routes) {
        const url = withUi(route);
        const file = `${key}_${slug(route)}${tag ? `_${tag}` : ""}_${v.w}_${v.theme}.png`;
        const cap = { account: key, route, url, width: v.w, theme: v.theme, file, path: path.join(outDir, file), tag: tag ?? undefined, clicks: clicks.length ? clicks : undefined };
        try {
          const res = await page.goto(url, { waitUntil: "networkidle", timeout: 90_000 });
          cap.status = res?.status() ?? null;
          await page.waitForTimeout(500);
          for (const sel of clicks) {
            await page.locator(sel).first().click({ timeout: 30_000 });
            await page.waitForTimeout(900);
          }
          Object.assign(cap, await page.evaluate(pageChecks, { ignore: ignoreSelector, scopeMain }));
          let axe = new AxeBuilder({ page }).withTags(AXE_TAGS);
          if (scopeMain) axe = axe.include("#app-main");
          if (ignoreSelector) axe = axe.exclude(ignoreSelector);
          const result = await axe.analyze();
          const serious = result.violations.filter((x) => x.impact === "serious" || x.impact === "critical");
          const { bad, accepted } = await splitFloatingLayer(page, serious);
          cap.axeAccepted = accepted;
          cap.axe = bad.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, sample: x.nodes[0]?.target?.join(" ") }));
          cap.axeCount = bad.length;
          cap.confirmCalls = await page.evaluate(() => window.__confirmCalls || 0);
          cap.consoleErrors = consoleErrors.splice(0);
          await page.screenshot({ path: path.join(outDir, file), fullPage: true });
          cap.ok = cap.overflowCount === 0 && cap.smallTextCount === 0 && cap.axeCount === 0;
        } catch (e) {
          cap.ok = false;
          cap.error = String(e?.message || e).slice(0, 300);
        }
        if (!cap.ok) failed = true;
        report.captures.push(cap);
      }
      await ctx.close();
    }
  }
} catch (e) {
  failed = true;
  report.fatal = String(e?.message || e);
  console.error(report.fatal);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (created.length) await prisma.academySession.deleteMany({ where: { id: { in: created } } }).catch(() => {});
  let restored = true;
  for (const r of restore) await prisma.academyLearner.update({ where: { id: r.id }, data: r.data }).catch(() => (restored = false));
  // APP-553 round 3: a request still in flight on the dev server could write the Pro state back after the restore (app.test
  // was found on ACTIVE). Wait, check again, and restore once more if it changed; say so.
  if (restore.length) {
    await new Promise((r) => setTimeout(r, 3000));
    for (const r of restore) {
      const now = await prisma.academyLearner.findUnique({ where: { id: r.id }, select: { plan: true, currentPeriodEnd: true } }).catch(() => null);
      const same = now && now.plan === r.data.plan && String(now.currentPeriodEnd ?? "") === String(r.data.currentPeriodEnd ?? "");
      if (!same) {
        console.warn(`Account ${r.id} changed after the restore; restoring again.`);
        await prisma.academyLearner.update({ where: { id: r.id }, data: r.data }).catch(() => (restored = false));
      }
    }
  }
  if (restored && existsSync(STATE_FILE)) unlinkSync(STATE_FILE);
  await prisma.$disconnect().catch(() => {});
  report.finishedAt = new Date().toISOString();
  report.ok = !failed;
  writeFileSync(path.join(outDir, "report.json"), JSON.stringify(mergeReport(path.join(outDir, "report.json"), report), null, 2));
}

/**
 * Several runs can write to the same folder (APP-517: one per account or seeded state). report.json keeps them all: the
 * captures of this run replace the same capture (account + route + width + theme) from an earlier run, the others stay,
 * and `runs` lists every run. `ok` is true only if every capture kept is OK.
 */
function mergeReport(file, run) {
  let prev = null;
  try {
    prev = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  } catch {
    prev = null;
  }
  const key = (c) => `${c.account} ${c.route} ${c.tag ?? ""} ${c.width} ${c.theme}`;
  const mine = new Set(run.captures.map(key));
  const kept = (prev?.captures ?? []).filter((c) => !mine.has(key(c)));
  const { captures: _c, runs: _r, ...meta } = run;
  void _c;
  void _r;
  const runs = [...(prev?.runs ?? (prev ? [{ startedAt: prev.startedAt, finishedAt: prev.finishedAt, ok: prev.ok, fatal: prev.fatal }] : [])), { startedAt: run.startedAt, finishedAt: run.finishedAt, ok: run.ok, fatal: run.fatal, routes: run.routes, accounts: run.accounts, captures: run.captures.length }];
  const captures = [...kept, ...run.captures];
  return { ...meta, ok: !run.fatal && runs.every((r) => !r.fatal) && captures.every((c) => c.ok), runs, captures };
}

// Console summary.
const rows = report.captures.map((c) => ({
  capture: `${c.account} ${c.route} ${c.width} ${c.theme}`,
  ui: c.uiAttr ?? "?",
  overflow: c.overflowCount ?? "-",
  "<12px": c.smallTextCount ?? "-",
  axe: c.axeCount ?? "-",
  confirm: c.confirmCalls ?? "-",
  height: c.height ?? "-",
  ok: c.ok ? "OK" : `FAIL${c.error ? ` (${c.error.slice(0, 60)})` : ""}`,
}));
if (rows.length) console.table(rows);
console.log(`${report.ok ? "OK" : "FAIL"} · ${report.captures.length} captures · ${path.join(outDir, "report.json")}`);
process.exit(report.ok ? 0 : 1);
