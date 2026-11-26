import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f }));
import { buildSiteReach, editionOfDay } from "./newsletter-stats";

const prefs = { any: 1, fields: 1, country: 0, minPay: 0 };

describe("newsletter reach (T6)", () => {
  it("maps days to the Tuesday edition", () => {
    expect(editionOfDay("2026-12-01")).toBe("2026-12-01");
    expect(editionOfDay("2026-12-07")).toBe("2026-12-01");
    expect(editionOfDay("2026-11-30")).toBe("2026-11-24");
  });
  it("counts e-mail views per subscriber and landings per edition and link", () => {
    const r = buildSiteReach(
      [
        { day: "2026-12-01", path: "/jobs", source: "email", n: 6 },
        { day: "2026-12-01", path: "/pro", source: "email", n: 2 },
        { day: "2026-12-01", path: "/jobs", source: "organic", n: 50 },
        { day: "2026-12-01", path: "event/utm/newsletter/weekly-digest/job-1", source: "email", n: 3 },
        { day: "2026-12-03", path: "event/utm/newsletter/carta-01/app-cta", source: "email", n: 2 },
        { day: "2026-11-25", path: "event/utm/newsletter/weekly-digest/all-jobs", source: "email", n: 1 },
      ],
      4,
      prefs,
      30,
    );
    expect(r.emailViews).toBe(8);
    expect(r.viewsPerSubscriber).toBe(2);
    expect(r.byEdition.map((e) => [e.edition, e.total])).toEqual([["2026-12-01", 5], ["2026-11-24", 1]]);
    expect(r.byEdition[0].byContent[0]).toEqual({ campaign: "weekly-digest", content: "job-1", count: 3 });
  });
});
