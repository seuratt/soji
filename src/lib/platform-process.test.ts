import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import { PLATFORMS } from "./platforms";
import { PLATFORM_PROCESS, interviewSentence, processFor, processRows, sourcedCount, type ProcessT, type Sourced } from "./platform-process";
import { jobFaq, type JobFaqT } from "./job-extras/job-faq";
import en from "../messages/en.json";
import pt from "../messages/pt.json";
import es from "../messages/es.json";
import fr from "../messages/fr.json";
import de from "../messages/de.json";
import it_ from "../messages/it.json";
import hi from "../messages/hi.json";

const MESSAGES = { en, pt, es, fr, de, it: it_, hi } as const;
const tFor = (locale: keyof typeof MESSAGES, ns = "platformProcess") => createTranslator({ locale, messages: MESSAGES[locale] as never, namespace: ns as never }) as unknown as ProcessT;
const iso = (d: string) => d;
const or = (items: string[]) => items.join(" or ");

describe("PLATFORM_PROCESS (Q-D2-2)", () => {
  it("only has platforms from the registry", () => {
    for (const id of Object.keys(PLATFORM_PROCESS)) expect(PLATFORMS.some((p) => p.id === id), id).toBe(true);
  });

  it("gives every filled field an official https source and a real check date", () => {
    for (const [id, p] of Object.entries(PLATFORM_PROCESS)) {
      for (const field of [p.payMethods, p.cadence, p.interview].filter(Boolean) as Sourced<unknown>[]) {
        expect(field.source, id).toMatch(/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//);
        // No review sites, forums or social media as a source: the platform's own pages only.
        expect(field.source, id).not.toMatch(/trustpilot|glassdoor|reddit|medium\.com|youtube|linkedin/);
        expect(field.checked, id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(Number.isNaN(Date.parse(field.checked))).toBe(false);
      }
    }
  });

  it("leaves unknown platforms and fields empty", () => {
    expect(processFor("toloka")).toEqual({});
    expect(processFor(null)).toEqual({});
    expect(processFor("micro1").payMethods).toBeUndefined();
    expect(sourcedCount(processFor("mercor"))).toBe(3);
  });

  it("renders sourced rows in the page language", () => {
    const rows = processRows(processFor("mercor"), tFor("en"), iso, or);
    expect(rows.map((r) => [r.label, r.value, r.host])).toEqual([
      ["How it pays", "Stripe or Wise", "talent.docs.mercor.com"],
      ["How often", "Weekly", "talent.docs.mercor.com"],
      ["Screening", "AI interview", "talent.docs.mercor.com"],
    ]);
    expect(processRows(processFor("appen"), tFor("pt"), iso, or)[0].value).toContain("transferência bancária local");
    for (const locale of Object.keys(MESSAGES) as (keyof typeof MESSAGES)[]) {
      for (const id of Object.keys(PLATFORM_PROCESS)) {
        for (const r of processRows(processFor(id), tFor(locale), iso, or)) expect(`${r.label} ${r.value}`).not.toMatch(/platformProcess\.|[{}]/);
      }
    }
  });

  it("adds the screening to 'How do I apply?' only when it is sourced", () => {
    expect(interviewSentence(processFor("micro1"), "Micro1", tFor("en"))).toBe("Micro1's own help pages say the screening is an AI interview.");
    expect(interviewSentence(processFor("appen"), "Appen", tFor("en"))).toBeNull();
    const t = tFor("en", "jobExtras") as unknown as JobFaqT;
    const base = { title: "Nurse", company: "Micro1", pay: null, scope: { kind: "unknown" } as const, places: [], checked: "x" };
    const note = interviewSentence(processFor("micro1"), "Micro1", tFor("en"));
    expect(jobFaq({ ...base, apply: { kind: "ai", note } }, t)[0].a).toMatch(/free\. Micro1's own help pages say the screening is an AI interview\.$/);
    expect(jobFaq({ ...base, apply: { kind: "ai", note: null } }, t)[0].a).toMatch(/free\.$/);
  });
});
