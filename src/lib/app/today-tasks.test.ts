import { describe, expect, it } from "vitest";
import { dayPart, daysBetween, eventInProgress, isLiveEvent, localHour, nextLiveEvent, pickTasks, pickUrgent, stateLine, TASK_RANK, type StateCopy, type TodayTask } from "./today-tasks";

const t = (id: string, kind: TodayTask["kind"], at = ""): TodayTask => ({ id, kind, at, title: id, meta: "", action: "" });

const PT: StateCopy = {
  things: ["{n} coisa", "{n} coisas"],
  jobs: ["{n} vaga nova", "{n} vagas novas"],
  forToday: "para hoje",
  forYou: "para ti",
  and: "e",
  allClear: "Está tudo em dia.",
};

describe("today tasks (APP-521)", () => {
  it("orders by urgency: event, reminder, follow-up, prep, hours, picks, setup/profile", () => {
    const { all } = pickTasks([t("p", "profile"), t("h", "hours"), t("f", "followup", "2026-11-01"), t("e", "event", "2026-11-26T15:00"), t("pk", "picks"), t("pr", "prep"), t("r", "reminder")], 99);
    expect(all.map((x) => x.id)).toEqual(["e", "r", "f", "pr", "h", "pk", "p"]);
  });

  it("inside a kind, earliest first (oldest follow-up first)", () => {
    const { all } = pickTasks([t("new", "followup", "2026-11-20"), t("old", "followup", "2026-11-02"), t("mid", "followup", "2026-11-10")]);
    expect(all.map((x) => x.id)).toEqual(["old", "mid", "new"]);
  });

  it("shows at most 5 and keeps the total", () => {
    const many = Array.from({ length: 8 }, (_, i) => t(`f${i}`, "followup", `2026-11-0${i + 1}`));
    const { shown, total } = pickTasks(many);
    expect(shown).toHaveLength(5);
    expect(total).toBe(8);
    expect(shown[0].id).toBe("f0");
  });

  it("day part from the local hour", () => {
    expect(dayPart(4)).toBe("evening");
    expect(dayPart(5)).toBe("morning");
    expect(dayPart(11)).toBe("morning");
    expect(dayPart(12)).toBe("afternoon");
    expect(dayPart(19)).toBe("afternoon");
    expect(dayPart(20)).toBe("evening");
  });

  it("local hour follows the account time zone", () => {
    const now = new Date("2026-11-26T23:30:00Z");
    expect(localHour(now, "Europe/Lisbon")).toBe(23);
    expect(localHour(now, "America/Sao_Paulo")).toBe(20);
    expect(localHour(now, "Asia/Tokyo")).toBe(8);
  });

  it("state line: only the parts above 0, singular/plural, bold counts", () => {
    const both = stateLine("Quinta, 26 de novembro", 4, 2, PT);
    expect(both.map((s) => s.text).join("")).toBe("Quinta, 26 de novembro · 4 coisas para hoje e 2 vagas novas para ti.");
    expect(both.filter((s) => s.strong).map((s) => s.text)).toEqual(["4 coisas", "2 vagas novas"]);
    expect(stateLine("Quinta", 1, 0, PT).map((s) => s.text).join("")).toBe("Quinta · 1 coisa para hoje.");
    expect(stateLine("Quinta", 0, 1, PT).map((s) => s.text).join("")).toBe("Quinta · 1 vaga nova para ti.");
    expect(stateLine("Quinta", 0, 0, PT).map((s) => s.text).join("")).toBe("Quinta · Está tudo em dia.");
  });

  it("days between two calendar dates", () => {
    expect(daysBetween("2026-11-07", "2026-11-26")).toBe(19);
    expect(daysBetween("2026-11-26", "2026-11-26")).toBe(0);
  });
});


describe("live events (APP-521 QA I1/M1)", () => {
  const now = new Date("2026-11-26T22:00:00Z");
  const at = (iso: string) => new Date(iso);
  it("only Teste and Entrevista count; a rejected application with a future date never does", () => {
    expect(isLiveEvent({ status: "INTERVIEW", eventAt: at("2026-11-28T10:00:00Z") }, now)).toBe(true);
    expect(isLiveEvent({ status: "TEST", eventAt: at("2026-11-28T10:00:00Z") }, now)).toBe(true);
    expect(isLiveEvent({ status: "REJECTED", eventAt: at("2026-11-28T10:00:00Z") }, now)).toBe(false);
    expect(isLiveEvent({ status: "WITHDRAWN", eventAt: at("2026-11-28T10:00:00Z") }, now)).toBe(false);
    expect(isLiveEvent({ status: "APPLIED", eventAt: at("2026-11-28T10:00:00Z") }, now)).toBe(false);
  });
  it("past events drop after 30 min of grace", () => {
    expect(isLiveEvent({ status: "INTERVIEW", eventAt: at("2026-11-26T21:40:00Z") }, now)).toBe(true);
    expect(isLiveEvent({ status: "INTERVIEW", eventAt: at("2026-11-26T21:29:00Z") }, now)).toBe(false);
    expect(eventInProgress(at("2026-11-26T21:40:00Z"), now)).toBe(true);
    expect(eventInProgress(at("2026-11-26T22:10:00Z"), now)).toBe(false);
  });
  it("next live event skips closed applications", () => {
    const apps = [
      { id: "rej", status: "REJECTED", eventAt: at("2026-11-28T10:00:00Z") },
      { id: "int", status: "INTERVIEW", eventAt: at("2026-12-01T15:00:00Z") },
      { id: "none", status: "TEST", eventAt: null },
    ];
    expect(nextLiveEvent(apps, now)?.id).toBe("int");
    expect(nextLiveEvent([apps[0]], now)).toBeNull();
  });
});

describe("free plan tasks (APP-523)", () => {
  it("ranks save and CV check after follow-ups and before set-up/profile", () => {
    expect(TASK_RANK.save).toBeGreaterThan(TASK_RANK.followup);
    expect(TASK_RANK.cvcheck).toBeGreaterThan(TASK_RANK.followup);
    expect(TASK_RANK.save).toBeLessThan(TASK_RANK.profile);
    const { all } = pickTasks([
      { id: "p", kind: "profile", at: "", title: "p", meta: "", action: "" },
      { id: "c", kind: "cvcheck", at: "2", title: "c", meta: "", action: "" },
      { id: "s", kind: "save", at: "1", title: "s", meta: "", action: "" },
      { id: "f", kind: "followup", at: "2026-11-01", title: "f", meta: "", action: "" },
    ]);
    expect(all.map((t) => t.id)).toEqual(["f", "s", "c", "p"]);
  });
});

describe("next step (distill 2026-12-13)", () => {
  it("is the most urgent real task, never a nudge", () => {
    const { all } = pickTasks([t("pk", "picks"), t("p", "profile"), t("h", "hours"), t("f", "followup", "2026-11-01")]);
    expect(pickUrgent(all)?.id).toBe("f");
  });

  it("is null when only nudges are left (the screen then offers jobs)", () => {
    expect(pickUrgent(pickTasks([t("pk", "picks"), t("s", "save"), t("c", "cvcheck"), t("st", "setup")]).all)).toBeNull();
    expect(pickUrgent([])).toBeNull();
  });
});
