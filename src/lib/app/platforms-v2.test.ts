import { describe, expect, it } from "vitest";
import { NO_PLATFORM_KEY, monthMinutes, panelWorks, pulsePending, stageTone } from "./platforms-v2";
import { importableSessions } from "@/components/app/v2/screens/money/hours-import";
import { MONEY_PLATFORMS_COPY } from "./copy-money-platforms";

describe("Dinheiro › Plataformas v2 (APP-528)", () => {
  it("panel works: same platform key as the company (case, spaces), active first; NO_PLATFORM_KEY for blank companies", () => {
    const works = [
      { id: "1", company: "Outlier", status: "ENDED" },
      { id: "2", company: " outlier  ", status: "ACTIVE" },
      { id: "3", company: "Mercor", status: "ACTIVE" },
      { id: "4", company: null, status: "PAUSED" },
      { id: "5", company: "  ", status: "ACTIVE" },
    ];
    expect(panelWorks(works, "outlier").map((w) => w.id)).toEqual(["2", "1"]);
    expect(panelWorks(works, NO_PLATFORM_KEY).map((w) => w.id)).toEqual(["5", "4"]);
    expect(panelWorks(works, "telus")).toEqual([]);
  });

  it("stage tones follow the plan (Ativo ok, Avaliação brand, Por começar neutral)", () => {
    expect(stageTone("ACTIVE")).toBe("ok");
    expect(stageTone("ASSESSMENT")).toBe("brand");
    expect(stageTone(null)).toBe("neutral");
    expect(stageTone("ENDED")).toBe("neutral");
  });

  it("caption minutes and pulse platforms still to answer", () => {
    expect(monthMinutes([{ minutes: 30 }, { minutes: 90 }])).toBe(120);
    expect(pulsePending([{ mine: null }, { mine: { hadTasks: "YES" } }, { mine: null }])).toBe(2);
  });

  it("hours import keeps only rows the server accepts (today or earlier, ≤ 10 years back)", () => {
    const rows = [
      { date: "2026-11-27", platform: "A", minutes: 60, note: null },
      { date: "2026-11-28", platform: "A", minutes: 60, note: null },
      { date: "2010-01-01", platform: "A", minutes: 60, note: null },
    ];
    const r = importableSessions(rows, "2026-11-27");
    expect(r.ok.map((x) => x.date)).toEqual(["2026-11-27"]);
    expect(r.out).toBe(2);
  });

  it("copy: same keys in every language, placeholders kept, honest pulse line (totals only, no anonymity claim)", () => {
    const keys = (o: object): string => JSON.stringify(Object.entries(o).map(([k, v]) => [k, typeof v === "object" && v ? keys(v) : ""]).sort());
    const pt = MONEY_PLATFORMS_COPY.pt;
    for (const c of Object.values(MONEY_PLATFORMS_COPY)) {
      expect(keys(c)).toBe(keys(pt));
      expect(c.caption).toMatch(/\{n\}.*\{month\}.*\{h\}/);
      expect(c.logHoursIn).toContain("{p}");
      expect(c.pulse.meta).toMatch(/5/);
      expect(c.pulse.meta.toLowerCase()).not.toMatch(/anón|anon|nunca com nome|never names|nunca nombres/);
    }
  });
});
