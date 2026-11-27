import { describe, expect, it } from "vitest";
import { isTipId, readUiTips, TIP_IDS, TIP_PRIORITY, tipEligible, withCelebrated, withSeen } from "./ui-tips";
import { TIPS_COPY } from "./copy-tips-v2";

const base = { keyboard: true, counters: { todayVisits: 0, sessions: 0 } };

describe("uiTips storage (APP-536)", () => {
  it("reads null, strings and junk safely", () => {
    expect(readUiTips(null)).toEqual({ seen: [], celebrated: [] });
    expect(readUiTips("not json")).toEqual({ seen: [], celebrated: [] });
    expect(readUiTips(JSON.stringify({ seen: ["cmdk"] }))).toEqual({ seen: ["cmdk"], celebrated: [] });
    expect(readUiTips({ seen: ["cmdk", 3, "cmdk", "<script>"], celebrated: "x" })).toEqual({ seen: ["cmdk"], celebrated: [] });
  });
  it("adds once, keeps order and caps at 200", () => {
    const t = withSeen(withSeen(readUiTips(null), "cmdk"), "cmdk");
    expect(t.seen).toEqual(["cmdk"]);
    let c = readUiTips(null);
    for (let i = 0; i < 205; i++) c = withCelebrated(c, `offer:${i}`);
    expect(c.celebrated).toHaveLength(200);
    expect(c.celebrated[0]).toBe("offer:5");
    expect(withCelebrated(c, "bad key!").celebrated).toHaveLength(200);
  });
  it("accepts only allowlisted tip ids", () => {
    expect(TIP_IDS.every(isTipId)).toBe(true);
    for (const v of ["", "CMDK", "cmdk ", "x", null, 1, {}]) expect(isTipId(v)).toBe(false);
  });
});

describe("tip rules (APP-536)", () => {
  it("keyboard tips need a desktop keyboard", () => {
    expect(tipEligible("cmdk", { ...base, keyboard: false, counters: { todayVisits: 9, sessions: 9 } })).toBe(false);
    expect(tipEligible("capture-key", { ...base, keyboard: false, counters: { todayVisits: 9, sessions: 9 } })).toBe(false);
  });
  it("N on the 2nd visit to Hoje, ⌘K from the 3rd session", () => {
    expect(tipEligible("capture-key", { ...base, counters: { todayVisits: 1, sessions: 1 } })).toBe(false);
    expect(tipEligible("capture-key", { ...base, counters: { todayVisits: 2, sessions: 1 } })).toBe(true);
    expect(tipEligible("cmdk", { ...base, counters: { todayVisits: 0, sessions: 2 } })).toBe(false);
    expect(tipEligible("cmdk", { ...base, counters: { todayVisits: 0, sessions: 3 } })).toBe(true);
  });
  it("compare needs ≥ 3 selectable jobs; status needs an application; paste always", () => {
    expect(tipEligible("compare-jobs", { ...base, jobsVisible: 2, jobsSelectable: true })).toBe(false);
    expect(tipEligible("compare-jobs", { ...base, jobsVisible: 3, jobsSelectable: false })).toBe(false);
    expect(tipEligible("compare-jobs", { ...base, keyboard: false, jobsVisible: 3, jobsSelectable: true })).toBe(true);
    expect(tipEligible("status-menu", { ...base, applications: 0 })).toBe(false);
    expect(tipEligible("status-menu", { ...base, applications: 1 })).toBe(true);
    expect(tipEligible("paste-sheet", { ...base, keyboard: false })).toBe(true);
  });
  it("page tips win over the shell-wide ⌘K tip", () => {
    expect(TIP_PRIORITY["compare-jobs"]).toBeLessThan(TIP_PRIORITY.cmdk);
    expect(TIP_PRIORITY["capture-key"]).toBeLessThan(TIP_PRIORITY.cmdk);
  });
  it("every tip has copy of at most 12 words in each language", () => {
    for (const l of ["pt", "en", "es"] as const) {
      for (const id of TIP_IDS) {
        const text = TIPS_COPY[l].tips[id].replace("{key}", "⌘K");
        expect(text.split(/\s+/).filter(Boolean).length, `${l} ${id}`).toBeLessThanOrEqual(12);
      }
    }
  });
});
