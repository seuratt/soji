import { describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import en from "@/messages/en.json";

vi.mock("next-intl/server", () => ({
  getTranslations: async ({ namespace }: { namespace: string }) => createTranslator({ locale: "en", messages: en, namespace: namespace as "jobExtras" }),
}));

/** Q-D2-4 + SEO-21: hybrid/on-site Worldwide roles get the visa question only on a clear positive signal. */
describe("careersJobExtras visa question", () => {
  const job = { title: "Data Analyst", company: "Acme", countries: ["GB"], salary: "£50,000–£60,000 / year", ats: "Greenhouse", lastSeenAt: new Date("2026-11-28T00:00:00Z"), workMode: "hybrid" };
  it("asks and answers it when the posting offers sponsorship, never otherwise", async () => {
    const { careersJobExtras } = await import("./extras");
    const yes = await careersJobExtras({ ...job, visa: "yes" }, "en");
    expect(yes.faq.at(-1)).toEqual({ q: "Does this role offer visa sponsorship?", a: "Yes: the posting says Acme sponsors the visa. Confirm the details with the employer before you apply or plan a move." });
    expect(yes.faq.some((f) => f.a.includes("£50,000–£60,000 / year"))).toBe(true);
    for (const visa of ["no", null, undefined]) expect((await careersJobExtras({ ...job, visa }, "en")).faq.some((f) => /visa/i.test(f.q))).toBe(false);
  });
});
