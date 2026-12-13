import { describe, expect, it } from "vitest";
import { closeTab, initialTabs, MAX_TABS, onNavigate, openTab, sanitize, selectTab, togglePin } from "./shell-tabs";
import { activityCount, activityGroups, dockMood, justFinished, summarize, type ShellActivity } from "@/lib/app/shell-activity";

const B = "/pt/app";
describe("v3 tabs", () => {
  it("navigating changes the active tab, never opens one", () => {
    let s = initialTabs(B, "Hoje", "a");
    s = onNavigate(s, `${B}/jobs`, "Vagas", "b");
    expect(s.tabs).toEqual([{ id: "a", href: `${B}/jobs`, title: "Vagas" }]);
  });
  it("+ opens a tab; navigating to another tab's address selects it", () => {
    let s = openTab(initialTabs(`${B}/jobs`, "Vagas", "a"), B, "", "b");
    s = onNavigate(s, B, "Hoje");
    expect(s.active).toBe("b");
    s = onNavigate(s, `${B}/jobs`, "Vagas");
    expect(s.active).toBe("a");
    expect(s.tabs).toHaveLength(2);
  });
  it("closing the active tab goes to its neighbour; the last tab stays", () => {
    const s = openTab(initialTabs(`${B}/jobs`, "Vagas", "a"), `${B}/finance`, "Dinheiro", "b");
    const r = closeTab(s, "b");
    expect(r.goTo).toBe(`${B}/jobs`);
    expect(closeTab(r.state, "a").state.tabs).toHaveLength(1);
    expect(selectTab(s, "a").goTo).toBe(`${B}/jobs`);
  });
  it("a pinned tab keeps its address (navigation opens a new tab) and cannot close", () => {
    let s = togglePin(initialTabs(B, "Hoje", "a"), "a");
    s = onNavigate(s, `${B}/jobs`, "Vagas", "b");
    expect(s.tabs.map((t) => t.href)).toEqual([B, `${B}/jobs`]);
    expect(closeTab(s, "a").state).toBe(s);
  });
  it("caps at MAX_TABS dropping the oldest inactive tab; sanitize drops foreign or broken tabs", () => {
    let s = initialTabs(B, "0", "t0");
    for (let i = 1; i <= MAX_TABS + 2; i++) s = openTab(s, `${B}/x${i}`, String(i), `t${i}`);
    expect(s.tabs).toHaveLength(MAX_TABS);
    expect(s.tabs.some((t) => t.id === "t0")).toBe(false);
    expect(sanitize({ tabs: [{ id: "x", href: "https://evil.example", title: "x" }] }, B)).toBeNull();
    expect(sanitize({ tabs: [{ id: "x", href: `${B}/jobs`, title: "V" }], active: "nope" }, B)?.active).toBe("x");
  });
});

describe("v3 activity", () => {
  it("counts running rows (any age) and READY of the last 24 h", () => {
    const now = new Date("2026-12-13T20:00:00Z");
    const old = new Date("2026-12-10T20:00:00Z");
    expect(summarize([{ status: "QUEUED", createdAt: old }, { status: "CLAIMED", createdAt: now }, { status: "READY", createdAt: now }, { status: "READY", createdAt: old }, { status: "FAILED", createdAt: now }, { status: "FAILED", createdAt: old }], now)).toEqual({ running: 2, ready: 1, needs: 1 });
  });

  const act = (pr: number, pd: number, pn: number, cr = 0, cd = 0, cn = 0): ShellActivity => ({ prep: { running: pr, ready: pd, needs: pn }, cv: { running: cr, ready: cd, needs: cn } });

  it("dock mascot: thinking while busy, celebrating only right after a finish, asleep otherwise", () => {
    expect(dockMood(act(1, 0, 0), true)).toBe("pensar");
    expect(dockMood(act(0, 2, 0), true)).toBe("celebrar");
    expect(dockMood(act(0, 2, 0), false)).toBe("dormir");
    expect(dockMood(null, false)).toBe("dormir");
  });

  it("a finish = fewer running and more ready than the last poll", () => {
    expect(justFinished(act(1, 0, 0), act(0, 1, 0))).toBe(true);
    expect(justFinished(act(1, 0, 0), act(0, 0, 1))).toBe(false); // failed, not finished
    expect(justFinished(null, act(0, 1, 0))).toBe(false); // first load never celebrates
  });

  it("groups in order Precisa de ti → A trabalhar → Prontas, empty ones left out; badge counts all", () => {
    const a = act(1, 2, 0, 0, 1, 1);
    expect(activityGroups(a).map((g) => [g.id, g.pose, g.prep, g.cv])).toEqual([
      ["needs", "lembrar", 0, 1],
      ["working", "pensar", 1, 0],
      ["ready", "celebrar", 2, 1],
    ]);
    expect(activityGroups(act(0, 0, 0))).toEqual([]);
    expect(activityCount(a)).toBe(5);
  });
});
