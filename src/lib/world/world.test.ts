import { describe, expect, it } from "vitest";
import { worldFilterCopy } from "./filter-copy";
import { dedupKeyOf, gunz, gz, primaryCountry, qualified } from "./store";
import { facetValues, LIST_CAP, listUnits, workModeOf } from "@/lib/tech-jobs/workday/reader";
import { worldLocationLine } from "./workday";
import { WORLD_WORKDAY_SITES } from "@/lib/tech-jobs/workday/world-sites";
import { cleanWorldUrl, derivedWorldPassword, resolveWorldUrl } from "./db";
import { worldCopy, worldNavLabel } from "./copy";

describe("WORLD_DATABASE_URL as pasted", () => {
  it("cleans quotes, spaces and a pasted variable name; refuses anything that is not mysql://", () => {
    const u = "mysql://u:p@127.0.0.1:3306/db";
    for (const raw of [u, ` ${u} `, `"${u}"`, `'${u}'`, `WORLD_DATABASE_URL=${u}`, `WORLD_DATABASE_URL = "${u}"`]) expect(cleanWorldUrl(raw)).toBe(u);
    for (const raw of ["", "p4ssw0rd", "u226701972_soji_world", "https://x", undefined]) expect(cleanWorldUrl(raw)).toBeUndefined();
  });
  it("falls back to the password derived from CRON_SECRET only when the variable is present but unusable", () => {
    const pw = derivedWorldPassword("s3cret");
    expect(pw).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(resolveWorldUrl({ WORLD_DATABASE_URL: "garbage", CRON_SECRET: "s3cret" } as unknown as NodeJS.ProcessEnv)).toBe(`mysql://u226701972_soji_world:${pw}@127.0.0.1:3306/u226701972_soji_world`);
    expect(resolveWorldUrl({ CRON_SECRET: "s3cret" } as unknown as NodeJS.ProcessEnv)).toBeUndefined();
    expect(resolveWorldUrl({ WORLD_DATABASE_URL: "mysql://a:b@h/d", CRON_SECRET: "s3cret" } as unknown as NodeJS.ProcessEnv)).toBe("mysql://a:b@h/d");
  });
});

describe("storage", () => {
  it("compresses and restores descriptions", () => {
    const text = "About the role\n\n• Build things\n• Ship them\n\nOlá, ¿qué tal? 日本語".repeat(50);
    const z = gz(text);
    expect(z.length).toBeLessThan(text.length / 3);
    expect(gunz(z)).toBe(text);
    expect(gunz(null)).toBe("");
  });
  it("keeps qualified work, internships included; leaves retail floor, warehouse and driving out", () => {
    for (const t of ["Software Engineer", "Registered Nurse", "Finance Intern", "Graduate Analyst", "Sales Development Representative", "Field Service Engineer"]) expect(qualified(t)).toBe(true);
    for (const t of ["Cashier", "Warehouse Associate", "Delivery Driver", "Crew Member", "Retail Sales Associate", "Barista", "Housekeeper"]) expect(qualified(t)).toBe(false);
  });
  it("gives one key to the same role on two boards, and different keys to different places or work modes", () => {
    const a = dedupKeyOf("Acme Inc.", "Data Analyst - Lisbon", "Lisbon, Portugal", "onsite");
    expect(dedupKeyOf("ACME", "Data Analyst", "Lisbon", "onsite")).toBe(a);
    expect(dedupKeyOf("Acme", "Data Analyst", "Porto, Portugal", "onsite")).not.toBe(a);
    expect(dedupKeyOf("Acme", "Data Analyst", "Lisbon, Portugal", "hybrid")).not.toBe(a);
    expect(dedupKeyOf("Other Co", "Data Analyst", "Lisbon, Portugal", "onsite")).not.toBe(a);
  });
  it("picks the first country", () => {
    expect(primaryCountry(["pt", "ES"])).toBe("PT");
    expect(primaryCountry(["worldwide"])).toBe("");
    expect(primaryCountry([])).toBe("");
  });
});

describe("Workday work mode", () => {
  it("reads remoteType first, then the locations", () => {
    expect(workModeOf("Hybrid", ["Lisbon"])).toBe("hybrid");
    expect(workModeOf("Remote Type - Hybrid", ["Lisbon"])).toBe("hybrid");
    expect(workModeOf("Remote", ["Lisbon"])).toBe("remote");
    expect(workModeOf("On Site", ["Lisbon"])).toBe("onsite");
    expect(workModeOf("Remote Type - Not eligible", ["Remote, US"])).toBe("onsite");
    expect(workModeOf("", ["Remote - Germany"])).toBe("remote");
    expect(workModeOf("", ["Berlin, Germany"])).toBe("onsite");
    expect(workModeOf("", ["Hybrid - London"])).toBe("hybrid");
  });
  it("location line of several locations", () => {
    expect(worldLocationLine(["Lisbon, Portugal"])).toBe("Lisbon, Portugal");
    expect(worldLocationLine(["Lisbon, Portugal", "Porto, Portugal", "Madrid, Spain"])).toBe("Lisbon, Portugal +2");
  });
});

describe("Workday full list plan", () => {
  const facets = (o: Record<string, number[]>) => new Map(Object.entries(o).map(([p, counts]) => [p, counts.map((count, i) => ({ id: `${p}${i}`, count }))]));
  it("plain pages under the cap", () => {
    const u = listUnits(45, new Map());
    expect(u.map((x) => x.offset)).toEqual([0, 20, 40]);
    expect(u.every((x) => Object.keys(x.facets).length === 0)).toBe(true);
  });
  it("over the cap: splits by job family when every family is under it", () => {
    const u = listUnits(LIST_CAP, facets({ jobFamilyGroup: [640, 1500, 37], timeType: [2069, 30] }));
    expect(u.length).toBe(32 + 75 + 2);
    expect(u[0].facets).toEqual({ jobFamilyGroup: ["jobFamilyGroup0"] });
  });
  it("a value still over the cap is split again by a second facet", () => {
    const u = listUnits(LIST_CAP, facets({ jobFamilyGroup: [2600, 100], locationCountry: [900, 1000] }));
    expect(u.some((x) => x.facets.jobFamilyGroup?.[0] === "jobFamilyGroup0" && x.facets.locationCountry)).toBe(true);
    expect(u.some((x) => x.facets.jobFamilyGroup?.[0] === "jobFamilyGroup1" && !x.facets.locationCountry)).toBe(true);
  });
  it("reads nested facet groups with counts", () => {
    const f = facetValues([
      { facetParameter: "jobFamilyGroup", values: [{ descriptor: "Eng", id: "a", count: 10 }, { descriptor: "Ops", id: "b", count: 0 }] },
      { facetParameter: "locationMainGroup", values: [{ facetParameter: "locationCountry", values: [{ descriptor: "Portugal", id: "pt", count: 4 }] }] },
    ]);
    expect(f.get("jobFamilyGroup")).toEqual([{ id: "a", count: 10 }]);
    expect(f.get("locationCountry")).toEqual([{ id: "pt", count: 4 }]);
  });
});

describe("sites", () => {
  it("has every Workday site found, no internal ones, no repeats", () => {
    expect(WORLD_WORKDAY_SITES.length).toBeGreaterThan(1400);
    expect(WORLD_WORKDAY_SITES.some((s) => /alumni|redeploy|confidential|referral|campus/i.test(s))).toBe(false);
    expect(new Set(WORLD_WORKDAY_SITES.map((s) => s.toLowerCase().split("|").filter((_, i) => i !== 1).join("/"))).size).toBe(WORLD_WORKDAY_SITES.length);
  });
});

describe("Worldwide names (plan §2.1, SEO-04)", () => {
  it("menu labels use the searched words, never the third-party brand", () => {
    expect(worldNavLabel("pt")).toBe("Vagas internacionais");
    expect(worldNavLabel("es")).toBe("Trabajos en el extranjero");
    expect(worldNavLabel("en")).toBe("Worldwide jobs");
    // Pedro 2026-12-05: fr/de/it/hi name the section in their own language, like the hubs' breadcrumbs.
    expect(worldNavLabel("fr")).toBe("Emplois dans le monde");
    expect(worldNavLabel("de")).toBe("Jobs weltweit");
    expect(worldNavLabel("it")).toBe("Lavoro nel mondo");
    expect(worldNavLabel("hi")).toBe("दुनिया भर की नौकरियाँ");
    for (const l of ["fr", "de", "it", "hi"]) expect(worldCopy(l).badge).toBe(worldNavLabel(l));
    for (const l of ["en", "pt", "es"]) expect(JSON.stringify(worldCopy(l))).not.toMatch(/pelo mundo/i);
  });
  it("the visible intro and meta name visa sponsorship now that the visa filter exists (SEO-22)", () => {
    for (const l of ["en", "pt", "es"]) for (const text of [worldCopy(l).listIntro, worldCopy(l).listMetaDescription]) expect(text).toMatch(/\bvisas?\b|\bvisto\b|sponsor/i);
  });
  it("has visa-free intro and meta for when no open role offers sponsorship (QA D4 F-6, QA final F-17)", () => {
    for (const l of ["en", "pt", "es"]) for (const text of [worldCopy(l).listIntroNoVisa, worldCopy(l).listMetaDescriptionNoVisa, worldCopy(l).listMetaTitleNoVisa]) expect(text).not.toMatch(/\bvisas?\b|\bvisto\b|sponsor|patroc/i);
  });
  it("localizes the filter bar in FR/DE/IT/HI (QA D4 F-10)", () => {
    expect(worldCopy("fr").mode).toBe("Mode de travail");
    expect(worldCopy("de").areas.data).toBe("Daten & KI");
    expect(worldCopy("it").results(2)).toBe("2 posizioni aperte");
    expect(worldCopy("hi").country).toBe("देश");
    expect(worldFilterCopy("fr").salaryShown).toBe("Salaire indiqué");
    expect(worldFilterCopy("de").dayBuckets["3"]).toBe("3 Tage pro Woche");
  });
});
