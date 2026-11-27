import { describe, expect, it } from "vitest";
import { NO_PLATFORM_KEY, monthMinutes, panelWorks, pulsePending, resolvePlatformParam, stageTone } from "./platforms-v2";
import { dedupeSessions, sessionDupKey } from "./platforms";
import { workDatesOk } from "./work";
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

  it("?platform= resolution (QA B1): normalised key, unknown values, the no-platform row only when it exists", () => {
    const keys = ["mercor", "telus digital"];
    expect(resolvePlatformParam(null, keys, false)).toBeNull();
    expect(resolvePlatformParam("Mercor", keys, false)).toBe("mercor");
    expect(resolvePlatformParam("MERCOR", keys, false)).toBe("mercor");
    expect(resolvePlatformParam("  TELUS   Digital ", keys, false)).toBe("telus digital");
    expect(resolvePlatformParam("zzz", keys, false)).toBe("unknown");
    expect(resolvePlatformParam("<script>", keys, false)).toBe("unknown");
    expect(resolvePlatformParam(NO_PLATFORM_KEY, keys, false)).toBe("unknown");
    expect(resolvePlatformParam(NO_PLATFORM_KEY, keys, true)).toBe(NO_PLATFORM_KEY);
  });

  it("imported hours dedupe (QA I3): same platform key, day and duration; inside the file and against saved ones", () => {
    const rows = [
      { platform: "Outlier", date: "2026-11-10", minutes: 60 },
      { platform: "outlier ", date: "2026-11-10", minutes: 60 },
      { platform: "Outlier", date: "2026-11-10", minutes: 90 },
      { platform: "Mercor", date: "2026-11-11", minutes: 30 },
    ];
    const saved = [sessionDupKey({ platform: "MERCOR", date: "2026-11-11", minutes: 30 })];
    const r = dedupeSessions(rows, saved);
    expect(r.rows.map((x) => x.minutes)).toEqual([60, 90]);
    expect(r.inFile).toBe(1);
    expect(r.existing).toBe(1);
  });

  it("work dates (QA M7): today or earlier, ≤ 10 years back, end not before start", () => {
    const today = "2026-11-27";
    expect(workDatesOk({ startDate: "2026-11-01", status: "ACTIVE" }, today)).toBe(true);
    expect(workDatesOk({ startDate: "2026-11-28", status: "ACTIVE" }, today)).toBe(false);
    expect(workDatesOk({ startDate: "2026-11-10", endDate: "2026-11-05", status: "ENDED" }, today)).toBe(false);
    expect(workDatesOk({ startDate: "2026-11-10", endDate: "2026-11-20", status: "ENDED" }, today)).toBe(true);
    expect(workDatesOk({ startDate: "2026-11-10", endDate: "2026-11-05", status: "ACTIVE" }, today)).toBe(true);
    expect(workDatesOk({ startDate: "2010-01-01", status: "ACTIVE" }, today)).toBe(false);
    expect(workDatesOk({ startDate: null, endDate: null, status: "ENDED" }, today)).toBe(true);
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
