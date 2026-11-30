import { describe, expect, it } from "vitest";
import { baseTitle, groupClones, mergeGroup, variantList, type CloneInput } from "./clones";

const body = "We are building the best voice AI. You will design data pipelines for speech models and work with researchers every day. Requirements: 5 years of Python.";
const job = (over: Partial<CloneInput>): CloneInput => ({
  id: "greenhouse:acme:1", company: "Acme", title: "Software Engineer", location: "Remote", countries: [], url: "https://x.test/1", description: body, ...over,
});

describe("baseTitle", () => {
  it("drops place and work-mode suffixes", () => {
    expect(baseTitle("Software Engineer, AI Data - Brazil", "Brazil")).toBe("Software Engineer, AI Data");
    expect(baseTitle("Account Executive (Remote)", "Remote")).toBe("Account Executive");
    expect(baseTitle("Data Analyst – São Paulo, BR", "São Paulo, Brazil")).toBe("Data Analyst");
    expect(baseTitle("Support Engineer | EMEA")).toBe("Support Engineer");
  });
  it("keeps languages, levels and teams", () => {
    expect(baseTitle("AI Trainer - German", "Remote")).toBe("AI Trainer - German");
    expect(baseTitle("AI Trainer – Japanese Speaker", "Remote")).toBe("AI Trainer – Japanese Speaker");
    expect(baseTitle("Senior Consultant - Vault CRM", "Boston")).toBe("Senior Consultant - Vault CRM");
    expect(baseTitle("Engineer II")).toBe("Engineer II");
  });
});

describe("groupClones + mergeGroup", () => {
  it("collapses one role posted per country into one role with all countries and links", () => {
    const jobs = ["Brazil", "Spain", "India", "Mexico"].map((c, i) =>
      job({ id: `greenhouse:speechify:${i}`, company: "Speechify", title: `Software Engineer, AI Data - ${c}`, location: c, countries: [["BR", "ES", "IN", "MX"][i]], url: `https://x.test/${i}`, description: `${body} This role is based in ${c}.` }));
    const groups = groupClones(jobs);
    expect(groups).toHaveLength(1);
    const m = mergeGroup(groups[0]);
    expect(m.title).toBe("Software Engineer, AI Data");
    expect(m.countries).toEqual(expect.arrayContaining(["BR", "ES", "IN", "MX"]));
    expect(m.variants).toHaveLength(4);
    expect(m.location).toBe("Remote · Brazil, India, Mexico +1");
    expect(m.absorbed).toHaveLength(3);
  });

  it("reads the place from the title when every copy only says Remote (Speechify)", () => {
    const titles = ["Software Engineer, AI Data", "Software Engineer, AI Data - Aarhus, Denmark", "Software Engineer, AI Data - Albuquerque, NM, USA", "Software Engineer, AI Data - Ahmedabad, India"];
    const g = groupClones(titles.map((title, i) => job({ id: `g:s:${i}`, company: "Speechify", title, location: "Remote", countries: [] })));
    expect(g).toHaveLength(1);
    const m = mergeGroup(g[0]);
    expect(m.title).toBe("Software Engineer, AI Data");
    expect(m.countries).toEqual(expect.arrayContaining(["DK", "US", "IN"]));
    expect(m.location).toBe("Remote · Aarhus, Denmark, Ahmedabad, India, Albuquerque, NM, USA");
    expect(m.variants?.map((v) => v.location)).toContain("Aarhus, Denmark");
  });

  it("keeps language variants apart", () => {
    const jobs = ["German", "Spanish"].map((l, i) => job({ id: `g:p:${i}`, company: "Prolific", title: `AI Trainer - ${l}`, description: `${body} Native ${l} required.` }));
    expect(groupClones(jobs)).toHaveLength(2);
  });

  it("keeps same-title roles with different descriptions apart", () => {
    const a = job({ id: "l:v:1", company: "Veeva", title: "Senior Consultant", description: "Help pharma customers roll out Vault CRM across sales teams and train their admins on configuration." });
    const b = job({ id: "l:v:2", company: "Veeva", title: "Senior Consultant", description: "Lead clinical data migrations for biotech sponsors moving to Vault EDC and quality systems." });
    expect(groupClones([a, b])).toHaveLength(2);
  });

  it("merges worldwide with country copies as worldwide", () => {
    const g = groupClones([job({ id: "a:b:1", title: "PM - Anywhere", location: "Anywhere", countries: "worldwide" }), job({ id: "a:b:2", title: "PM - Germany", location: "Germany", countries: ["DE"] })]);
    expect(g).toHaveLength(1);
    expect(mergeGroup(g[0]).countries).toBe("worldwide");
  });

  it("keeps the stored member as the role so its page stays", () => {
    const jobs = [job({ id: "x:y:1", title: "Dev - France", location: "France" }), job({ id: "x:y:2", title: "Dev - Italy", location: "Italy" })];
    expect(mergeGroup(groupClones(jobs)[0], new Set(["x:y:2"])).primary.id).toBe("x:y:2");
    expect(mergeGroup(groupClones(jobs)[0]).primary.id).toBe("x:y:1");
  });

  it("leaves single postings untouched", () => {
    const m = mergeGroup([job({ title: "Data Engineer (Remote)" })]);
    expect(m.title).toBe("Data Engineer (Remote)");
    expect(m.variants).toBeNull();
  });
});

describe("variantList", () => {
  it("drops malformed and non-https entries", () => {
    expect(variantList([{ location: "Spain", countries: ["ES"], url: "https://a.test" }, { url: "javascript:alert(1)" }, 3, null])).toEqual([
      { location: "Spain", countries: ["ES"], url: "https://a.test", applyUrl: null },
    ]);
    expect(variantList("x")).toEqual([]);
  });
});

describe("baseTitle 2-letter segments", () => {
  it("keeps a title word that looks like a country code", () => {
    expect(baseTitle("Engineer - AI", "Remote, USA")).toBe("Engineer - AI");
    expect(baseTitle("Engineer - BR", "São Paulo, BR")).toBe("Engineer");
  });
});
