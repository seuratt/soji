import { describe, expect, it } from "vitest";
import { groupWeek, paydays, payMonthDay, payWeekday, weekEvents, type WeekEvent, type WeekInput } from "./today-week";

const c = { interview: "Entrevista · {company}", test: "Teste · {company}", payment: "Pagamento previsto · {platform}", payday: "Dia de pagamento · {platform}", picks: "Vagas para ti", workEnd: "Fim do trabalho · {title}" };
const href = { application: (id: string) => `/app/applications?app=${id}`, calendar: "/app/calendar", finance: "/app/finance", jobs: "/app/jobs" };
const base = (over: Partial<WeekInput>): WeekInput => ({ now: new Date("2026-11-27T10:00:00Z"), tz: "Europe/Lisbon", apps: [], items: [], platforms: [], picks: [], c, href, ...over });
const ev = (id: string, date: string, time: string | null = null): WeekEvent => ({ id, date, time, kind: "reminder", text: id });

describe("groupWeek", () => {
  it("always shows today, then only days with events, at most 5", () => {
    const days = groupWeek([ev("a", "2026-11-29"), ev("b", "2026-11-30"), ev("c", "2026-12-01"), ev("d", "2026-12-02"), ev("e", "2026-12-03")], "2026-11-27");
    expect(days.map((d) => d.date)).toEqual(["2026-11-27", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02"]);
    expect(days[0]).toMatchObject({ isToday: true, events: [] });
  });
  it("drops events before today and after today + 6, and duplicates", () => {
    const days = groupWeek([ev("old", "2026-11-26"), ev("far", "2026-12-04"), ev("x", "2026-12-03"), ev("x", "2026-12-03")], "2026-11-27");
    expect(days.map((d) => [d.date, d.events.length])).toEqual([["2026-11-27", 0], ["2026-12-03", 1]]);
  });
  it("orders events by time, all-day last", () => {
    const [day] = groupWeek([ev("allday", "2026-11-27"), ev("late", "2026-11-27", "15:00"), ev("early", "2026-11-27", "09:00")], "2026-11-27");
    expect(day.events.map((e) => e.id)).toEqual(["early", "late", "allday"]);
  });
  it("crosses the month and the year", () => {
    const days = groupWeek([ev("a", "2027-01-01"), ev("b", "2027-01-02")], "2026-12-30");
    expect(days.map((d) => d.date)).toEqual(["2026-12-30", "2027-01-01", "2027-01-02"]);
  });
});

describe("payday parsing", () => {
  it("reads weekdays in pt, en and es", () => {
    expect(payWeekday("terça-feira")).toBe(2);
    expect(payWeekday("ex.: terça, dia 15")).toBe(2);
    expect(payWeekday("every Friday")).toBe(5);
    expect(payWeekday("los viernes")).toBe(5);
    expect(payWeekday("Sábado")).toBe(6);
    expect(payWeekday("dia 15")).toBeNull();
    expect(payWeekday(null)).toBeNull();
  });
  it("reads the day of the month", () => {
    expect(payMonthDay("dia 15")).toBe(15);
    expect(payMonthDay("15th")).toBe(15);
    expect(payMonthDay("el 1")).toBe(1);
    expect(payMonthDay("terça")).toBeNull();
  });
  it("weekly cadence gives every matching weekday; monthly the day, clamped to the month's end", () => {
    expect(paydays({ payCadence: "weekly", payDay: "terça" }, "2026-11-27", "2026-12-03")).toEqual(["2026-12-01"]);
    expect(paydays({ payCadence: "monthly", payDay: "dia 31" }, "2026-11-27", "2026-12-03")).toEqual(["2026-11-30"]);
    expect(paydays({ payCadence: "monthly", payDay: "dia 1" }, "2026-11-27", "2026-12-03")).toEqual(["2026-12-01"]);
  });
  it("guesses nothing for every 2 weeks, per task or an unreadable payday", () => {
    expect(paydays({ payCadence: "biweekly", payDay: "sexta" }, "2026-11-27", "2026-12-03")).toEqual([]);
    expect(paydays({ payCadence: "per_task", payDay: null }, "2026-11-27", "2026-12-03")).toEqual([]);
    expect(paydays({ payCadence: "weekly", payDay: "quando calha" }, "2026-11-27", "2026-12-03")).toEqual([]);
  });
});

describe("weekEvents", () => {
  it("places interviews by the account's time zone, live stages only and not past", () => {
    const apps = [
      // 23:30 in New York on 30 Nov = 04:30 UTC on 1 Dec: it belongs to 30 Nov for that account.
      { id: "ny", title: "Rater", company: "Scale AI", status: "INTERVIEW", eventAt: new Date("2026-12-01T04:30:00Z"), eventKind: "INTERVIEW" },
      { id: "rej", title: "X", company: "Y", status: "REJECTED", eventAt: new Date("2026-11-29T10:00:00Z"), eventKind: "INTERVIEW" },
      { id: "past", title: "X", company: "Y", status: "TEST", eventAt: new Date("2026-11-27T08:00:00Z"), eventKind: "TEST" },
    ];
    const out = weekEvents(base({ tz: "America/New_York", now: new Date("2026-11-27T15:00:00Z"), apps }));
    expect(out).toEqual([{ id: "app:ny", date: "2026-11-30", time: "23:30", kind: "interview", text: "Entrevista · Scale AI", href: "/app/applications?app=ny" }]);
  });
  it("keeps open reminders, expected payments and work ends; skips done ones", () => {
    const items = [
      { id: "r1", kind: "reminder", date: "2026-11-28", time: "09:00", title: "Ligar à Appen" },
      { id: "r2", kind: "reminder", date: "2026-11-28", time: null, title: "Feito", status: "DONE" },
      { id: "p1", kind: "payment", date: "2026-12-01", time: null, title: "", platform: "Welocalize" },
      { id: "w1", kind: "workEnd", date: "2026-12-02", time: null, title: "Projeto X" },
      { id: "f1", kind: "followup", date: "2026-11-28", time: null, title: "ignored" },
    ];
    const out = weekEvents(base({ items }));
    expect(out.map((e) => [e.kind, e.date, e.text])).toEqual([
      ["reminder", "2026-11-28", "Ligar à Appen"],
      ["payment", "2026-12-01", "Pagamento previsto · Welocalize"],
      ["workEnd", "2026-12-02", "Fim do trabalho · Projeto X"],
    ]);
  });
  it("adds paydays from platform settings unless that payment is already expected that day", () => {
    const items = [{ id: "p1", kind: "payment", date: "2026-12-01", time: null, title: "", platform: "Welocalize" }];
    const platforms = [
      { name: "Welocalize", payCadence: "weekly", payDay: "terça" },
      { name: "Appen", payCadence: "monthly", payDay: "dia 30" },
    ];
    const out = weekEvents(base({ items, platforms }));
    expect(out.filter((e) => e.kind === "payment").map((e) => [e.date, e.text])).toEqual([
      ["2026-12-01", "Pagamento previsto · Welocalize"],
      ["2026-11-30", "Dia de pagamento · Appen"],
    ]);
  });
  it("shows the Monday delivery at the account's local time", () => {
    // 08:00 Lisbon on 30 Nov = 08:00 UTC = 17:00 in Tokyo.
    const out = weekEvents(base({ tz: "Asia/Tokyo", picks: [new Date("2026-11-30T08:00:00Z")] }));
    expect(out).toEqual([{ id: "picks:2026-11-30", date: "2026-11-30", time: "17:00", kind: "picks", text: "Vagas para ti", href: "/app/jobs" }]);
  });
});
