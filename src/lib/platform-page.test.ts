import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import { PLATFORMS } from "./platforms";
import { processFor, type ProcessT } from "./platform-process";
import { PLATFORM_SITE, getPlatform, platformAnswer, platformFaq, platformJobs, platformPageState, processLabels, reviewFor, type PlatformT } from "./platform-page";
import type { PayStat } from "./pay-index";
import en from "../messages/en.json";
import pt from "../messages/pt.json";
import es from "../messages/es.json";
import fr from "../messages/fr.json";
import de from "../messages/de.json";
import it_ from "../messages/it.json";
import hi from "../messages/hi.json";

const MESSAGES = { en, pt, es, fr, de, it: it_, hi } as const;
type L = keyof typeof MESSAGES;
const tr = (locale: L, ns: string) => createTranslator({ locale, messages: MESSAGES[locale] as never, namespace: ns as never });
const stat = (n: number): PayStat => ({ n, median: 115, p25: 100, p75: 130, top: 200, lowest: 60, highest: 350 });
const or = (items: string[]) => items.join(" or ");

function input(id: string, locale: L, roles: number, n: number) {
  const process = processFor(id);
  return { name: getPlatform(id)!.name, date: "29 November 2026", roles, worldwide: Math.min(roles, 3), stat: n ? stat(n) : null, process, labels: processLabels(process, tr(locale, "platformProcess") as unknown as ProcessT, or) };
}

describe("platform data pages (SEO-19)", () => {
  it("indexes a page with roles or two sourced facts, noindexes a review-only page, 404s an empty one", () => {
    expect(platformPageState(3, {}, false)).toBe("index");
    expect(platformPageState(0, processFor("prolific"), false)).toBe("index");
    expect(platformPageState(0, {}, true)).toBe("noindex");
    expect(platformPageState(0, processFor("toloka"), false)).toBe("none");
  });

  it("only counts roles of platforms SOJI lists", () => {
    const jobs = [{ company: "Mercor" }, { company: "micro1 (Zara)" }, { company: "Outlier" }];
    expect(platformJobs(jobs, getPlatform("mercor")!)).toHaveLength(1);
    expect(platformJobs(jobs, getPlatform("micro1")!)).toHaveLength(1);
    expect(platformJobs(jobs, getPlatform("outlier")!)).toHaveLength(0);
  });

  it("writes the answer from today's data and sourced facts only", () => {
    expect(platformAnswer(input("mercor", "en", 12, 7), tr("en", "platformPage") as unknown as PlatformT)).toBe(
      "On 29 November 2026, SOJI lists 12 open Mercor roles; 3 accept applicants from any country. The median listed pay is $115/h (middle half $100–$130, n=7). Mercor pays through Stripe or Wise. Pay cadence: Weekly. Screening: AI interview. Listed pay is not guaranteed earnings, and applying through SOJI is free.",
    );
    const outlier = platformAnswer(input("outlier", "en", 0, 0), tr("en", "platformPage") as unknown as PlatformT);
    expect(outlier).toContain("SOJI lists no open Outlier roles");
    expect(outlier).not.toContain("median");
  });

  it("leaves out FAQ questions without a sourced answer", () => {
    const t = tr("en", "platformPage") as unknown as PlatformT;
    expect(platformFaq(input("mercor", "en", 12, 7), t).map((f) => f.q)).toEqual(["How much does Mercor pay?", "How does Mercor pay?", "Does Mercor have an interview?", "How many Mercor roles are open?"]);
    expect(platformFaq(input("micro1", "en", 4, 3), t).map((f) => f.q)).toEqual(["Does Micro1 have an interview?", "How many Micro1 roles are open?"]);
    expect(platformFaq(input("appen", "en", 0, 0), t)[0].a).toBe("Appen's own help pages say it pays through PayPal or local bank transfer or Airtm or SWIFT transfer or Payoneer or gift card. Pay cadence: Monthly.");
    expect(platformFaq(input("handshake-ai", "en", 0, 0), t).find((f) => f.q === "Does Handshake AI have an interview?")?.a).toMatch(/some projects may require evaluations/);
  });

  it("renders every platform in all 7 languages without missing keys", () => {
    for (const locale of Object.keys(MESSAGES) as L[]) {
      const t = tr(locale, "platformPage") as unknown as PlatformT;
      for (const p of PLATFORMS) {
        const text = [platformAnswer(input(p.id, locale, 5, 6), t), ...platformFaq(input(p.id, locale, 5, 6), t).flatMap((f) => [f.q, f.a]), t("title", { name: p.name })].join(" ");
        expect(text, `${locale}/${p.id}`).not.toMatch(/platformPage\.|platformProcess\.|[{}]/);
      }
    }
  });

  it("has an official site for every platform and picks the review in the page language", () => {
    for (const p of PLATFORMS) expect(PLATFORM_SITE[p.id], p.id).toMatch(/^https:\/\//);
    const articles = [
      { slug: "is-mercor-legit-what-to-check-before-you-apply", translations: [{ locale: "en" }] },
      { slug: "mercor-e-confiavel-golpe", translations: [{ locale: "pt" }] },
    ];
    expect(reviewFor(articles, getPlatform("mercor")!, "pt")?.slug).toBe("mercor-e-confiavel-golpe");
    expect(reviewFor(articles, getPlatform("mercor")!, "de")?.slug).toBe("is-mercor-legit-what-to-check-before-you-apply");
    expect(reviewFor(articles, getPlatform("outlier")!, "en")).toBeNull();
  });
});

/* ---------------- meta description (QA final F-4) ---------------- */

import { META_MAX, META_MIN, platformMeta } from "./platform-page";

describe("platform meta description", () => {
  it("promises only what the page has", () => {
    const t = tr("en", "platformPage") as unknown as PlatformT;
    const appen = platformMeta(input("appen", "en", 0, 0), t);
    expect(appen).not.toMatch(/listed pay|Screening/);
    expect(appen).toContain("no open roles");
    const prolific = platformMeta(input("prolific", "en", 0, 0), t);
    expect(prolific).not.toMatch(/Screening|Median/);
    expect(platformMeta(input("mercor", "en", 49, 10), t)).toMatch(/^Mercor on SOJI today: 49 open roles\. Median listed pay \$115\/h \(n=10\)\./);
  });
  it("is 140–160 characters for every indexed platform page, with and without roles, in all 7 languages", () => {
    for (const locale of Object.keys(MESSAGES) as L[]) {
      const t = tr(locale, "platformPage") as unknown as PlatformT;
      for (const p of PLATFORMS) {
        for (const [roles, n] of p.company ? [[49, 10], [1, 0], [0, 0]] : [[0, 0]]) {
          // Review-only pages (Remotasks, Toloka in production) are noindex: their meta is not shown in search.
          if (platformPageState(roles, processFor(p.id), false) !== "index") continue;
          const meta = platformMeta(input(p.id, locale, roles, n), t);
          expect(meta.length, `${locale}/${p.id}/${roles}: ${meta}`).toBeGreaterThanOrEqual(META_MIN);
          expect(meta.length, `${locale}/${p.id}/${roles}: ${meta}`).toBeLessThanOrEqual(META_MAX);
          expect(meta).not.toMatch(/[{}]|platformPage\./);
        }
      }
    }
  });
});
