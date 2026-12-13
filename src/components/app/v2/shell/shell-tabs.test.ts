import { describe, expect, it } from "vitest";
import { closeTab, initialTabs, MAX_TABS, onNavigate, openTab, sanitize, selectTab, togglePin } from "./shell-tabs";
import { summarize } from "@/lib/app/shell-activity";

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
    expect(summarize([{ status: "QUEUED", createdAt: old }, { status: "CLAIMED", createdAt: now }, { status: "READY", createdAt: now }, { status: "READY", createdAt: old }, { status: "FAILED", createdAt: now }], now)).toEqual({ running: 2, ready: 1 });
  });
});
