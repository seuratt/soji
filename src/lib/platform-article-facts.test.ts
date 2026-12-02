import { describe, expect, it } from "vitest";
import { factPlatformsFor } from "./platform-article-facts";

describe("live-data block: article -> platforms (wave 2)", () => {
  it("shows Micro1 and Mercor, in that order, on the micro1 vs mercor article", () => {
    expect(factPlatformsFor("micro1-vs-mercor-which-platform-fits-your-profile").map((p) => p.id)).toEqual(["micro1", "mercor"]);
  });

  it("shows one platform on its legit / how-it-works / interview articles", () => {
    expect(factPlatformsFor("is-micro1-legit-what-to-check-before-you-apply").map((p) => p.id)).toEqual(["micro1"]);
    expect(factPlatformsFor("micro1-ai-interview-real-or-fake-what-to-expect").map((p) => p.id)).toEqual(["micro1"]);
    expect(factPlatformsFor("is-mercor-legit-what-to-check-before-you-apply").map((p) => p.id)).toEqual(["mercor"]);
    expect(factPlatformsFor("how-getting-hired-on-mercor-works-step-by-step").map((p) => p.id)).toEqual(["mercor"]);
    expect(factPlatformsFor("how-to-pass-the-mercor-interview-and-assessment").map((p) => p.id)).toEqual(["mercor"]);
  });

  it("shows the block on every trust article about a platform SOJI lists, in any language (SEO-18)", () => {
    expect(factPlatformsFor("mercor-e-confiavel-paga-mesmo").map((p) => p.id)).toEqual(["mercor"]);
    expect(factPlatformsFor("micro1-es-confiable-opiniones-y-pagos").map((p) => p.id)).toEqual(["micro1"]);
    // Platforms without roles on SOJI, and platforms in the running tests, get no block.
    expect(factPlatformsFor("is-toloka-legit-pay")).toEqual([]);
    expect(factPlatformsFor("outlier-e-confiavel")).toEqual([]);
  });

  it("never touches articles of the platforms under test, nor unmapped articles", () => {
    for (const slug of [
      "alignerr-vs-mercor-which-fits-your-profile",
      "handshake-ai-vs-mercor-which-fits-your-profile",
      "mercor-vs-outlier-which-fits-your-profile",
      "mercor-vs-data-annotation-which-fits-your-profile",
      "is-outlier-legit-pay-and-alternatives",
      "how-much-does-mercor-pay-by-field",
      "virtual-assistant-jobs-where-to-find-and-how-to-land-one-1",
    ]) {
      expect(factPlatformsFor(slug), slug).toEqual([]);
    }
  });
});

/* ---------------- column values ---------------- */

import { factColumns } from "./platform-article-facts";
import { PLATFORMS } from "./platforms";

const P = (id: string) => PLATFORMS.find((p) => p.id === id)!;
const d = (s: string) => new Date(s);
const jobs = [
  { company: "Micro1", location: "Worldwide", remote: true, verifiedAt: d("2026-11-20T10:00:00Z") },
  { company: "Micro1", location: "Brazil", remote: true, verifiedAt: d("2026-11-25T10:00:00Z") },
  { company: "Micro1", location: "Brazil, Mexico", remote: true, verifiedAt: null },
  { company: "Mercor", location: "United States", remote: true, verifiedAt: null },
];
const payIndex = { platforms: [{ name: "Micro1", stat: { n: 12, median: 75.4, p25: 60, p75: 90.2 } as never }] };

describe("live-data block: column values", () => {
  it("uses the Pay Index and /platforms numbers, formatted like /platforms", () => {
    const [micro1] = factColumns([P("micro1")], jobs, payIndex, "pt");
    expect(micro1).toMatchObject({
      name: "Micro1",
      roles: 3,
      median: "$75/h",
      sample: 12,
      range: "$60–$90/h",
      worldwide: "1",
      countries: "Brasil (2) · México (1)",
      hub: "/jobs/company/micro1",
    });
    expect(micro1.lastChecked).toContain("2026");
  });

  it("shows n/d, never a made-up number, when a value is missing", () => {
    const [mercor] = factColumns([P("mercor")], jobs, payIndex, "en");
    expect(mercor).toMatchObject({ roles: 1, median: "n/d", sample: null, range: "n/d", worldwide: "0", lastChecked: "n/d" });
    const [empty] = factColumns([P("mercor")], [], payIndex, "en");
    expect(empty).toMatchObject({ roles: 0, median: "n/d", range: "n/d", worldwide: "n/d", countries: "n/d", lastChecked: "n/d", hub: null });
  });
});
