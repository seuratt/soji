import { describe, expect, it, vi } from "vitest";
import { getActiveJobs } from "./jobs";

/**
 * The App reads jobs from the Supabase mirror (billed egress). It must ask only for the person's language and English, and never
 * for the long descriptions: one full read was ~18 MB (7 languages with descriptions), 300 reads exceeded the monthly allowance.
 */
describe("getActiveJobs from the App reader", () => {
  it("asks only for the page language and English, without descriptions, and keeps the shape", async () => {
    const findMany = vi.fn(async () => [
      { id: "j1", slug: "s", company: "Acme", publicAt: null, createdAt: new Date("2026-11-20"), earlyUntil: null, translations: [{ locale: "pt", title: "Título", summary: "Resumo" }, { locale: "en", title: "Title", summary: "Summary" }] },
    ]);
    const jobs = await getActiveJobs("pt", { source: { findMany } as never });
    const args = (findMany.mock.calls[0] as unknown as [{ include: { translations: { where: unknown; select: Record<string, boolean> } } }])[0];
    expect(args.include.translations.where).toEqual({ locale: { in: ["pt", "en"] } });
    expect(args.include.translations.select.description).toBeUndefined();
    expect(jobs[0]!.translation?.title).toBe("Título");
    expect(jobs[0]!.translation?.description).toBe("Resumo");
  });
});
