import { describe, expect, it } from "vitest";
import { eligLines, fitScore, hoursLabel, primaryState, type PrepInput } from "./job-panel";
import { JOBS_COPY } from "./copy-jobs";

const prep = (o: Partial<NonNullable<PrepInput>> = {}): PrepInput => ({ enabled: true, paid: true, status: null, left: 7, ...o });

describe("primaryState (APP-517)", () => {
  it("free plan: trial while the free week is unused, then the plan page", () => {
    expect(primaryState({ paid: false, elig: null, prep: undefined, trialAvailable: true })).toBe("trial");
    expect(primaryState({ paid: false, elig: "ok", prep: prep(), trialAvailable: false })).toBe("pro");
  });

  it("paid: waits for the preparation state before choosing", () => {
    expect(primaryState({ paid: true, elig: "ok", prep: undefined, trialAvailable: false })).toBe("loading");
  });

  it("AI preparation switched off → the listing is the primary", () => {
    expect(primaryState({ paid: true, elig: "ok", prep: prep({ enabled: false }), trialAvailable: false })).toBe("listing");
  });

  it("the five states of the primary", () => {
    expect(primaryState({ paid: true, elig: "ok", prep: prep(), trialAvailable: false })).toBe("prepare");
    expect(primaryState({ paid: true, elig: "ok", prep: prep({ status: "RUNNING" }), trialAvailable: false })).toBe("running");
    expect(primaryState({ paid: true, elig: "ok", prep: prep({ status: "QUEUED" }), trialAvailable: false })).toBe("running");
    expect(primaryState({ paid: true, elig: "ok", prep: prep({ status: "READY" }), trialAvailable: false })).toBe("ready");
    expect(primaryState({ paid: true, elig: "no", prep: prep(), trialAvailable: false })).toBe("no");
    expect(primaryState({ paid: true, elig: "ok", prep: prep({ left: 0 }), trialAvailable: false })).toBe("quota");
  });

  it("check first: active, with the warning caption", () => {
    expect(primaryState({ paid: true, elig: "check", prep: prep(), trialAvailable: false })).toBe("check");
  });

  it("a failed attempt can be retried, unless the quota or the ad blocks it", () => {
    expect(primaryState({ paid: true, elig: "ok", prep: prep({ status: "FAILED" }), trialAvailable: false })).toBe("retry");
    expect(primaryState({ paid: true, elig: "ok", prep: prep({ status: "FAILED", left: 0 }), trialAvailable: false })).toBe("quota");
    expect(primaryState({ paid: true, elig: "no", prep: prep({ status: "FAILED" }), trialAvailable: false })).toBe("no");
  });

  it("a ready or running preparation wins over eligibility and quota (it is already done)", () => {
    expect(primaryState({ paid: true, elig: "no", prep: prep({ status: "READY", left: 0 }), trialAvailable: false })).toBe("ready");
    expect(primaryState({ paid: true, elig: "no", prep: prep({ status: "RUNNING", left: 0 }), trialAvailable: false })).toBe("running");
  });

  it("a read-only paid account (trial ended) is treated like the free plan", () => {
    expect(primaryState({ paid: true, elig: "ok", prep: prep({ paid: false }), trialAvailable: false })).toBe("pro");
  });
});

describe("primaryState · panel data (APP-517 QA I1, I5)", () => {
  it("a failed load gives no primary on paid plans, never a spinner", () => {
    expect(primaryState({ paid: true, elig: "ok", prep: undefined, trialAvailable: false, data: "error" })).toBe("error");
    // Even if a preparation state is cached, the error wins (the listing link is unknown).
    expect(primaryState({ paid: true, elig: "ok", prep: prep({ status: "READY" }), trialAvailable: false, data: "error" })).toBe("error");
  });

  it("the free plan's trial does not depend on the panel's data", () => {
    expect(primaryState({ paid: false, elig: null, prep: undefined, trialAvailable: true, data: "error" })).toBe("trial");
  });

  it("a closed role is closed for every plan, also when it had a ready preparation", () => {
    expect(primaryState({ paid: true, elig: "ok", prep: prep({ status: "READY" }), trialAvailable: false, data: "closed" })).toBe("closed");
    expect(primaryState({ paid: false, elig: null, prep: undefined, trialAvailable: true, data: "closed" })).toBe("closed");
  });

  it("waits while the data loads", () => {
    expect(primaryState({ paid: true, elig: "ok", prep: prep(), trialAvailable: false, data: "loading" })).toBe("loading");
  });
});

describe("eligLines", () => {
  const c = JOBS_COPY.pt.elig;
  const names = { country: (x: string) => ({ PT: "Portugal", BR: "Brasil" })[x] ?? x, language: (x: string) => ({ es: "espanhol" })[x] ?? x };

  it("one sentence per reason, then what to confirm", () => {
    const lines = eligLines({ status: "ok", reasons: [{ kind: "worldwide" }, { kind: "language_ok", language: "es" }], notes: ["authorization", "payment"] }, c, names);
    expect(lines).toEqual([c.worldwide, c.languageOk.replace("{language}", "espanhol"), `${c.notes}: ${c.note.authorization} · ${c.note.payment}.`]);
  });

  it("no notes when the ad rules the person out", () => {
    const lines = eligLines({ status: "no", reasons: [{ kind: "country_no", allowed: ["BR"] }], notes: ["payment"] }, c, names);
    expect(lines).toEqual([c.countryNo.replace("{countries}", "Brasil")]);
  });
});

describe("hoursLabel and fitScore", () => {
  it("hours from the job facts, with an en dash", () => {
    expect(hoursLabel("10-20", "{h} h/semana")).toBe("10–20 h/semana");
    expect(hoursLabel("15", "{h} h/week")).toBe("15 h/week");
    expect(hoursLabel("lots", "{h}")).toBeNull();
    expect(hoursLabel(null, "{h}")).toBeNull();
  });

  it("score out of 100", () => {
    expect(fitScore(94.4)).toBe(94);
    expect(fitScore(118)).toBe(100);
    expect(fitScore(null)).toBeNull();
    expect(fitScore(Number.NaN)).toBeNull();
  });
});
