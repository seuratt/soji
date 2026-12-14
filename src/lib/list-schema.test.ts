import { describe, expect, it } from "vitest";
import { collectionPageJsonLd, countedList, faqPageJsonLd, techListFaq, worldListFaq } from "./list-schema";
import { techCopy } from "./tech-jobs/copy";
import { worldCopy } from "./world/copy";

describe("collectionPageJsonLd", () => {
  it("numbers items across pages and carries dateModified", () => {
    const ld = collectionPageJsonLd({ name: "L", url: "https://x/l?page=2", total: 95, page: 2, pageSize: 30, dateModified: new Date("2026-11-28T10:00:00Z"), items: [{ url: "https://x/a", name: "A" }, { url: "https://x/b", name: "B" }] });
    expect(ld.dateModified).toBe("2026-11-28T10:00:00.000Z");
    expect(ld.mainEntity?.numberOfItems).toBe(95);
    expect(ld.mainEntity?.itemListElement.map((i) => i.position)).toEqual([31, 32]);
    expect("dateModified" in collectionPageJsonLd({ name: "L", url: "u", total: 0, page: 1, pageSize: 30, dateModified: null, items: [] })).toBe(false);
  });
});

describe("list FAQs", () => {
  it("Tech: four answers from live numbers, and the FAQPage text equals the visible text", () => {
    const faq = techListFaq(techCopy("en"), { total: 24385, checked: "November 28, 2026", region: { WW: 1200, LATAM: 1500, EU: 4000 } }, "en");
    expect(faq).toHaveLength(4);
    expect(faq[0].a).toContain("24,385");
    expect(faq[3].a).toContain("1,200");
    const ld = faqPageJsonLd(faq);
    expect(ld.mainEntity.map((m) => [m.name, m.acceptedAnswer.text])).toEqual(faq.map((f) => [f.q, f.a]));
  });
  it("Tech: questions without a number are left out", () => {
    const faq = techListFaq(techCopy("pt"), { total: 0, checked: null, region: {} }, "pt");
    expect(faq.map((f) => f.q)).toEqual([techCopy("pt").qSource]);
  });
  it("Worldwide: counts by mode and the top three countries, in the page language", () => {
    const faq = worldListFaq(worldCopy("es"), { total: 100, checked: "28 de noviembre de 2026", mode: { hybrid: 50, onsite: 30, remote: 20 }, topCountries: [{ label: "en Alemania", n: 40 }, { label: "en India", n: 30 }, { label: "en Francia", n: 10 }, { label: "en Chile", n: 5 }] }, "es");
    expect(faq).toHaveLength(4);
    expect(faq[0].a).toBe("100 ofertas están abiertas, revisadas por última vez el 28 de noviembre de 2026: 50 híbridas, 30 presenciales y 20 remotas.");
    expect(faq[3].a).toBe("Ahora mismo, la mayoría de las ofertas abiertas están en Alemania (40), en India (30) y en Francia (10).");
    expect(faq[3].a).not.toContain("Chile");
    // Without a live visa count there is no visa question.
    for (const f of faq) expect(`${f.q} ${f.a}`).not.toMatch(/\bvisas?\b|sponsor/i);
  });
  it("Worldwide: adds the visa question with the live count and top countries (SEO-22)", () => {
    const faq = worldListFaq(worldCopy("en"), { total: 100, checked: "November 28, 2026", mode: {}, topCountries: [], visa: 158, topVisaCountries: [{ label: "in the United States", n: 90 }, { label: "in the United Kingdom", n: 17 }] }, "en");
    const v = faq.find((f) => f.q === "Do these jobs offer visa sponsorship?")!;
    expect(v.a).toContain("158 open roles say in the posting that the employer sponsors the visa, most of them in the United States (90) and in the United Kingdom (17).");
  });
  it("countedList joins in the locale", () => {
    expect(countedList([{ label: "A", n: 1 }, { label: "B", n: 2 }], "en")).toBe("A (1) and B (2)");
  });
});

describe("QA D1 F-6: one language per FAQ sentence", () => {
  it("formats numbers and lists in the copy's language", () => {
    const faq = worldListFaq(worldCopy("fr"), { total: 52081, checked: "November 27, 2026", mode: { hybrid: 6295, onsite: 21440, remote: 24346 }, topCountries: [{ label: "in the United States", n: 33344 }, { label: "in the United Kingdom", n: 2420 }, { label: "in Canada", n: 1844 }] }, "en");
    expect(faq[0].a).toBe("52,081 roles are open, last checked on November 27, 2026: 6,295 hybrid, 21,440 on-site and 24,346 remote.");
    expect(faq[3].a).toBe("Right now most open roles are in the United States (33,344), in the United Kingdom (2,420), and in Canada (1,844).");
  });
});
