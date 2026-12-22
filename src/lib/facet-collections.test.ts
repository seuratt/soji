import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ jobs: [] as unknown[] }));
vi.mock("./jobs", () => ({ getActiveJobs: async () => h.jobs }));

import { getCountryCollection, getFacetCollections } from "./facet-collections";

const job = (location: string) => ({
  id: Math.random().toString(), slug: `r-${Math.random()}`, company: "Micro1", location, remote: true, languages: [], categories: [],
  salaryMin: 20, salaryMax: 30, salaryCurrency: "USD", referralUrl: `https://x/${Math.random()}`, createdAt: new Date(), updatedAt: new Date(),
});
const worldwide = (n: number) => Array.from({ length: n }, () => job("Worldwide"));

beforeEach(() => { h.jobs = []; });

describe("country pages of priority markets", () => {
  it("stay up and indexed in English when their last local role closes", async () => {
    h.jobs = worldwide(5);
    const en = await getCountryCollection("nigeria", "en");
    expect(en).toMatchObject({ specificCount: 0, openCount: 5, indexing: "en", indexable: true });
    expect((await getCountryCollection("nigeria", "pt"))?.indexable).toBe(false);
    expect((await getFacetCollections("en")).countries.map((c) => c.facet.slug)).toEqual(["philippines", "nigeria"]);
    expect((await getFacetCollections("pt")).countries.every((c) => !c.indexable)).toBe(true);
  });
  it("other countries without a role of their own still have no page", async () => {
    h.jobs = worldwide(5);
    expect(await getCountryCollection("kenya", "en")).toBeNull();
  });
  it("three roles naming the country index it in every language", async () => {
    h.jobs = [...worldwide(2), job("Kenya"), job("Kenya"), job("Kenya")];
    expect(await getCountryCollection("kenya", "pt")).toMatchObject({ indexing: "all", indexable: true });
  });
  it("a priority market with fewer than three eligible roles is not indexed", async () => {
    h.jobs = worldwide(2);
    expect(await getCountryCollection("nigeria", "en")).toBeNull();
  });
});
