#!/usr/bin/env node
/**
 * e2e link check for the /pro landing (v3, 2026-12-11): every link on /{locale}/pro in all 7 languages must answer 200
 * (/app/finance may answer 307 to the login page). Covers the links in the server HTML and the role links the page's data
 * carries for the quiz and hero (those are drawn in the browser).
 * Usage: node scripts/check-pro-links.mjs [base]   (default http://localhost:3040; e.g. https://hiring.sojistudio.com)
 */
const base = (process.argv[2] || "http://localhost:3040").replace(/\/$/, "");
const LOCALES = ["", "/pt", "/es", "/fr", "/de", "/it", "/hi"];
const loginRedirect = (path, r) => r.status === 307 && /\/finance/.test(path) && /login/.test(r.headers.get("location") || "");
const seen = new Map();
let bad = 0;
let total = 0;

async function check(path) {
  if (!seen.has(path)) {
    const r = await fetch(base + path, { redirect: "manual" });
    seen.set(path, r.status === 200 || loginRedirect(path, r) ? "ok" : `${r.status} ${r.headers.get("location") || ""}`.trim());
  }
  return seen.get(path);
}

for (const l of LOCALES) {
  const page = `${l}/pro`;
  const r = await fetch(base + page, { redirect: "manual" });
  if (r.status !== 200) {
    console.log(`PAGE ${r.status} ${page}`);
    bad++;
    continue;
  }
  const html = await r.text();
  const at = html.indexOf('class="p3"');
  if (at < 0) {
    console.log(`NO V3 ${page} (old page served: launch off or pro_landing_v3=off)`);
    bad++;
    continue;
  }
  const body = html.slice(at);
  const links = new Set();
  for (const m of body.matchAll(/href="([^"]+)"/g)) links.add(m[1].replace(/&amp;/g, "&"));
  // Role links inside the page data (RSC payload, quotes escaped).
  for (const m of html.matchAll(/\\?"href\\?":\\?"(\/[^"\\]+)/g)) links.add(m[1]);
  const dead = (body.match(/href="#"/g) || []).length;
  if (dead) {
    console.log(`DEAD href="#" x${dead} ${page}`);
    bad++;
  }
  const paths = [...links].filter((h) => h.startsWith("/") && !h.startsWith("//") && !h.startsWith("/_next") && !h.startsWith("/pro/v3/"));
  for (const p of paths) {
    total++;
    const s = await check(p);
    if (s !== "ok") {
      console.log(`BAD ${s} on ${page}: ${p}`);
      bad++;
    }
  }
  console.log(`${page}: ${paths.length} links`);
}
console.log(`${total} links checked (${seen.size} unique), ${bad} problems`);
process.exit(bad ? 1 : 0);
