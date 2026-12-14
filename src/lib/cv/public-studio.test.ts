import { describe, expect, it } from "vitest";
import { clampDoc } from "./clamp-doc";
import { CV_DOC_LIMITS as L } from "./cv-limits";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { PUBLIC_DRAFT_KEY, clearPublicDraft, isEmptyDraft, readPublicDraft, writePublicDraft } from "./public-draft";
import { allowHit } from "@/lib/rate-window";
import { PUBLIC_STUDIO_COPY } from "@/lib/app/copy-cv-studio-public";
import type { StudioInput } from "@/lib/app/cv-studio";

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};
const input: StudioInput = {
  label: "CV",
  doc: { headline: "Engineer", summary: "", experience: [], education: [], skills: ["Go"], languages: [], certifications: [], links: [] },
  contact: { name: "Ana" },
  template: "sidebar",
  sectionOrder: [],
  accent: "teal",
};

describe("public CV Studio", () => {
  it("clampDoc cuts a long parsed CV to the schema limits without inventing anything", () => {
    const long = "x".repeat(5000);
    const doc = clampDoc({
      headline: long,
      summary: long,
      experience: Array.from({ length: 40 }, (_, i) => ({ company: `C${i}`, title: "T", start: "2020", end: "2021", bullets: Array.from({ length: 30 }, () => long) })),
      education: [],
      skills: Array.from({ length: 200 }, (_, i) => `s${i % 150}`),
      languages: [],
      certifications: [],
      links: [],
    });
    expect(doc.experience.length).toBe(L.roles);
    expect(doc.experience[0].bullets.length).toBe(L.bullets);
    expect(doc.skills.length).toBeLessThanOrEqual(L.skills);
    expect(new Set(doc.skills).size).toBe(doc.skills.length);
    expect(cvDocSchema.safeParse(doc).success).toBe(true);
    expect(doc.experience[0].company).toBe("C0");
  });

  it("the draft round-trips through storage, expires after 30 days and is cleared", () => {
    const s = mem();
    writePublicDraft(input, "pt", s);
    expect(readPublicDraft(s)?.input.template).toBe("sidebar");
    expect(readPublicDraft(s)?.locale).toBe("pt");
    expect(readPublicDraft(s, Date.now() + 31 * 24 * 3600_000)).toBeNull();
    s.m.set(PUBLIC_DRAFT_KEY, "{not json");
    expect(readPublicDraft(s)).toBeNull();
    writePublicDraft(input, "pt", s);
    clearPublicDraft(s);
    expect(readPublicDraft(s)).toBeNull();
  });

  it("an untouched blank draft counts as empty and is never imported", () => {
    expect(isEmptyDraft({ ...input, doc: { headline: " ", summary: "", experience: [], education: [], skills: [], languages: [], certifications: [], links: [] } })).toBe(true);
    expect(isEmptyDraft(input)).toBe(false);
  });

  it("allowHit caps hits per key inside the window", () => {
    const t = 1_000_000;
    const k = `test-${Math.random()}`;
    expect([1, 2, 3].map(() => allowHit(k, 2, 1000, t))).toEqual([true, true, false]);
    expect(allowHit(k, 2, 1000, t + 1000)).toBe(true);
  });

  it("copy has the same keys in every language and no paid offer", () => {
    const keys = (o: object) => Object.keys(o).sort();
    expect(keys(PUBLIC_STUDIO_COPY.pt)).toEqual(keys(PUBLIC_STUDIO_COPY.en));
    expect(keys(PUBLIC_STUDIO_COPY.es)).toEqual(keys(PUBLIC_STUDIO_COPY.en));
    for (const c of Object.values(PUBLIC_STUDIO_COPY)) {
      expect(c.lockedTitle).toContain("{n}");
      expect(JSON.stringify(c)).not.toMatch(/€|\$\d/);
    }
  });
});
