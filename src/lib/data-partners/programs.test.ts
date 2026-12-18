import { describe, expect, it } from "vitest";
import { REFERRAL_LINK, cleanRef, eligibilityFor, isFreeEmail, parseLead, srcFromParams } from "./programs";
import { formatRange } from "./copy";
import en from "./i18n/en.json";
import pt from "./i18n/pt.json";
import es from "./i18n/es.json";
import fr from "./i18n/fr.json";
import de from "./i18n/de.json";
import it_ from "./i18n/it.json";
import hi from "./i18n/hi.json";

const LOCALES = ["en", "pt", "es", "fr", "de", "it", "hi"];
const ok = { name: "Ana Lima", email: "ana@acme.io", company: "Acme", role: "Liquidator", program: "defunct", authority: true, privacy: true, locale: "pt" };

describe("data partners rules", () => {
  it("eligibility follows the published country lists", () => {
    expect(eligibilityFor("defunct", "gb")).toBe("eligible");
    // Codebase License: North America only. Design & Engineering: global except sanctioned countries and China.
    expect(eligibilityFor("codebase", "CA")).toBe("eligible");
    expect(eligibilityFor("codebase", "GB")).toBe("not_yet");
    expect(eligibilityFor("design", "PT")).toBe("eligible");
    expect(eligibilityFor("design", "CN")).toBe("not_yet");
    expect(eligibilityFor("design", "IR")).toBe("not_yet");
    expect(eligibilityFor("defunct", "PT")).toBe("not_yet");
    expect(eligibilityFor("enterprise", "US")).toBe("eligible");
    expect(eligibilityFor("enterprise", "PT")).toBe("later");
    expect(eligibilityFor("enterprise", "BR")).toBe("not_yet");
    expect(eligibilityFor("video", "BR")).toBe("eligible");
    expect(eligibilityFor("video", "")).toBe("unknown");
  });

  it("refuses free mailboxes, including their subdomains", () => {
    expect(isFreeEmail("x@gmail.com")).toBe(true);
    expect(isFreeEmail("x@Hotmail.co.uk")).toBe(true);
    expect(isFreeEmail("x@mail.yahoo.com")).toBe(true);
    expect(isFreeEmail("x@acme.com")).toBe(false);
    expect(isFreeEmail("x@gmailfoo.com")).toBe(false);
  });

  it("parses a valid lead and drops unknown optional values", () => {
    const r = parseLead({ ...ok, country: "us", companyStatus: "weird", tools: ["slack", "x", "slack"], peakHeadcount: "30-99", updates: true }, LOCALES);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lead).toMatchObject({ country: "US", companyStatus: null, tools: ["slack"], peakHeadcount: "30-99", updates: true, locale: "pt", email: "ana@acme.io" });
  });

  it("requires the step 1 fields and both checkboxes", () => {
    const r = parseLead({ ...ok, email: "ana@gmail.com", authority: false, privacy: "yes", program: "other" }, LOCALES);
    expect(r).toEqual({ ok: false, errors: ["free_email", "program", "authority", "privacy"] });
  });

  it("keeps the referral link and its UTMs exactly as given", () => {
    expect(REFERRAL_LINK).toBe(
      "https://company.micro1.ai/register/?referralCode=aec22caa-ea78-48d5-ae15-401192f93ccd&utm_source=referral&utm_medium=share&utm_campaign=job_referral",
    );
  });

  it("reads the landing UTMs", () => {
    expect(srcFromParams({ utm_source: "linkedin", utm_medium: "post" })).toBe("utm_source=linkedin&utm_medium=post");
    expect(srcFromParams({ utm_campaign: "q1 push&x=1", utm_content: "a<b>" })).toBe("utm_campaign=q1-push-x-1&utm_content=ab");
    expect(cleanRef("Acme Liquidators")).toBe("acme-liquidators");
    expect(cleanRef(["acme-liq", "x"])).toBe("acme-liq");
    expect(cleanRef("<script>")).toBe("script");
    expect(cleanRef("")).toBeNull();
    expect(cleanRef(undefined)).toBeNull();
    expect(srcFromParams({})).toBeNull();
  });

  it("formats the published ranges", () => {
    expect(formatRange("en", 100_000, 3_000_000, true)).toBe("$100K–$3M+");
    expect(formatRange("en", 8, 10, false)).toBe("$8–$10");
  });
});

describe("data partners copy", () => {
  const paths = (o: unknown, p = ""): string[] =>
    o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => paths(v, `${p}.${k}`)) : [p];
  it("every language has the same keys as English", () => {
    for (const c of [pt, es, fr, de, it_, hi]) expect(paths(c)).toEqual(paths(en));
  });
  it("names the buyer only in one FAQ answer", () => {
    for (const c of [en, pt, es, fr, de, it_, hi]) {
      const items = c.faq.items.filter((f) => /micro1/i.test(f.q + f.a));
      expect(items.length).toBe(1);
      const rest = JSON.stringify({ ...c, faq: { ...c.faq, items: c.faq.items.filter((f) => !items.includes(f)) } });
      expect(rest).not.toMatch(/micro1/i);
    }
  });
});
