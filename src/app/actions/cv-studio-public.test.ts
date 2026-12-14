import { beforeEach, describe, expect, it, vi } from "vitest";

const settings = { cvStudioPublic: true };
vi.mock("@/lib/app/settings", () => ({ getAppSettings: async () => settings }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": "203.0.113.9" }) }));

import { checkPublicCvDraft, publicCvFromUpload } from "./cv-studio-public";

const CV_TEXT = `Ana Silva
ana@example.com · Lisbon
Senior Data Annotator

Summary
Data annotator with 5 years of remote work labelling images and text for AI teams.

Experience
Data Annotator, Acme AI
2021 - Present
- Labelled 20,000 images for a vision model
- Reviewed 500 tasks a week with 98% accuracy
- Trained 4 new annotators

Education
BA in Linguistics, University of Lisbon, 2019

Skills
Python, Labelbox, English, Quality review`;

describe("public CV Studio actions", () => {
  beforeEach(() => {
    settings.cvStudioPublic = true;
  });

  it("are off (and do nothing) while the switch is off", async () => {
    settings.cvStudioPublic = false;
    const fd = new FormData();
    fd.set("text", CV_TEXT);
    expect(await publicCvFromUpload(fd)).toEqual({ ok: false, error: "off" });
    expect(await checkPublicCvDraft({ doc: {} as never, contact: {} }, "pt")).toEqual({ ok: false, error: "off" });
  });

  it("turns pasted text into an editable draft without AI", async () => {
    const fd = new FormData();
    fd.set("text", CV_TEXT);
    const r = await publicCvFromUpload(fd);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.doc.experience.length).toBeGreaterThan(0);
      expect(r.contact.email).toBe("ana@example.com");
    }
    const short = new FormData();
    short.set("text", "too short");
    expect(await publicCvFromUpload(short)).toEqual({ ok: false, error: "short" });
  });

  it("the check shows at most 3 issues and counts the rest", async () => {
    const doc = { headline: "", summary: "", experience: [{ company: "A", title: "B", start: "", end: "", bullets: ["did stuff"] }], education: [], skills: [], languages: [], certifications: [], links: [] };
    const r = await checkPublicCvDraft({ doc: doc as never, contact: {} }, "pt");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.findings.length).toBeLessThanOrEqual(3);
      expect((r.hidden ?? 0) + r.findings.length).toBeGreaterThan(3);
      expect(r.findings.every((f) => typeof f.section === "string")).toBe(true);
    }
    expect(await checkPublicCvDraft({ doc: { headline: 1 } as never, contact: {} }, "pt")).toEqual({ ok: false, error: "invalid" });
  });
});
