import { describe, expect, it } from "vitest";
import { groupWeek, paydays, payMonthDay, payWeekday, weekEvents, weekWindow, type WeekEvent, type WeekInput } from "./today-week";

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
  it("says how many days with events did not fit (QA M1)", () => {
    const evs = ["2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"].map((d) => ev(d, d));
    const w = weekWindow(evs, "2026-11-27");
    expect(w.days.map((d) => d.date)).toEqual(["2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01"]);
    expect(w.hidden).toBe(2);
    expect(weekWindow([ev("a", "2026-11-28")], "2026-11-27").hidden).toBe(0);
  });
  it("crosses the month and the year", () => {
    const days = groupWeek([ev("a", "2027-01-01"), ev("b", "2027-01-02")], "2026-12-30");
    expect(days.map((d) => d.date)).toEqual(["2026-12-30", "2027-01-01", "2027-01-02"]);
  });
});

describe("payday parsing (QA I1: only explicit patterns, never invent)", () => {
  const weekly: [string, number][] = [
    ["todas as sextas", 5],
    ["toda a terça-feira", 2],
    ["Todas as Segundas-feiras.", 1],
    ["todos os sábados", 6],
    ["every Friday", 5],
    ["Weekly on Tuesday", 2],
    ["cada viernes", 5],
    ["cada miércoles", 3],
  ];
  it.each(weekly)("weekly %j → %i", (text, day) => expect(payWeekday(text)).toBe(day));

  const monthly: [string, number][] = [
    ["dia 15 de cada mês", 15],
    ["Dia 1 de cada mes", 1],
    ["on the 15th of each month", 15],
    ["on the 1st of every month", 1],
    ["monthly on the 30th", 30],
    ["el día 5 de cada mes", 5],
  ];
  it.each(monthly)("monthly %j → %i", (text, day) => expect(payMonthDay(text)).toBe(day));

  const nothing = [
    "net 30",
    "Net 15",
    "within 7 days",
    "30 dias após a fatura",
    "pago 15 dias depois do fim do mês",
    "PayPal 2x/month",
    "dia 5 útil",
    "5th business day",
    "1st and 15th",
    "pago depois de ter 50 horas",
    "Mar 15",
    "lunes a viernes",
    "terça",
    "sexta, dia 15",
    "ex.: terça, dia 15",
    "dia 15",
    "15th",
    "every Friday and Monday",
    "on the 45th of each month",
    "",
  ];
  it.each(nothing)("%j → no payday", (text) => {
    expect(payWeekday(text)).toBeNull();
    expect(payMonthDay(text)).toBeNull();
  });

  it("weekly cadence gives every matching weekday; monthly the day, clamped to the month's end", () => {
    expect(paydays({ payCadence: "weekly", payDay: "todas as terças" }, "2026-11-27", "2026-12-03")).toEqual(["2026-12-01"]);
    expect(paydays({ payCadence: "monthly", payDay: "dia 31 de cada mês" }, "2026-11-27", "2026-12-03")).toEqual(["2026-11-30"]);
    expect(paydays({ payCadence: "monthly", payDay: "on the 1st of each month" }, "2026-11-27", "2026-12-03")).toEqual(["2026-12-01"]);
  });
  it("guesses nothing for every 2 weeks, per task, a vague payday or a pattern of the other cadence", () => {
    expect(paydays({ payCadence: "biweekly", payDay: "todas as sextas" }, "2026-11-27", "2026-12-03")).toEqual([]);
    expect(paydays({ payCadence: "per_task", payDay: null }, "2026-11-27", "2026-12-03")).toEqual([]);
    expect(paydays({ payCadence: "monthly", payDay: "net 30" }, "2026-11-27", "2026-12-03")).toEqual([]);
    expect(paydays({ payCadence: "weekly", payDay: "dia 1 de cada mês" }, "2026-11-27", "2026-12-03")).toEqual([]);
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
      { id: "p-welo", name: "Welocalize", payCadence: "weekly", payDay: "todas as terças" },
      { id: "p-appen", name: "Appen", payCadence: "monthly", payDay: "dia 30 de cada mês" },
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
