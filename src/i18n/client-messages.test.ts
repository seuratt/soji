import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CLIENT_NAMESPACES, CV_SITE_KEYS, siteClientMessages } from "./client-messages";
import en from "@/messages/en.json";
import cv from "@/messages/cv/en.json";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) && !n.includes(".test.") ? [p] : [];
  });
}

const SRC = join(__dirname, "..");
const sources = files(SRC).map((f) => ({ f, s: readFileSync(f, "utf8") }));
// Components that only render inside /cv-review, where the layout sends every message.
const CV_ROUTE_ONLY = /components\/cv-(wizard|review-form|delivery|flow)/;

describe("site client messages", () => {
  it("lists every namespace a component reads with useTranslations", () => {
    for (const { f, s } of sources) {
      for (const m of s.matchAll(/useTranslations\(([^)]*)\)/g)) {
        const arg = m[1].trim();
        expect(arg, `${f}: useTranslations needs a literal namespace`).toMatch(/^["'][\w.]+["']$/);
        const ns = arg.slice(1, -1).split(".")[0];
        if (ns === "cv") continue;
        expect(CLIENT_NAMESPACES as readonly string[], `${f} uses "${ns}"`).toContain(ns);
      }
    }
  });

  it("outside /cv-review the CV texts come only from the listed keys", () => {
    for (const { f, s } of sources) {
      if (CV_ROUTE_ONLY.test(f) || !/useTranslations\(["']cv/.test(s)) continue;
      expect(s, `${f} reads a cv sub-namespace`).not.toMatch(/useTranslations\(["']cv\./);
      for (const m of s.matchAll(/\bt[a-z]?(?:\.rich|\.raw)?\(\s*[`"']([\w.]+)/g)) {
        const top = m[1].split(".")[0];
        if (Object.hasOwn(cv.cv, top)) expect(CV_SITE_KEYS as readonly string[], `${f}: cv.${m[1]}`).toContain(top);
      }
    }
  });

  it("keeps the listed parts and drops the rest", () => {
    const out = siteClientMessages({ ...en, ...cv });
    expect(Object.keys(out).sort()).toEqual([...CLIENT_NAMESPACES.filter((n) => n in en), "cv"].sort());
    expect(Object.keys(out.cv as object).sort()).toEqual([...CV_SITE_KEYS].sort());
    expect(JSON.stringify(out).length).toBeLessThan(JSON.stringify({ ...en, ...cv }).length / 2);
  });
});
