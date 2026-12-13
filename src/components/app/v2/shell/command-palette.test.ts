import { describe, expect, it } from "vitest";
import { commandMatches, commandStep, type CommandGroup } from "../ui/command-dialog";
import { paletteEntries } from "./palette-items";
import { bellLabel } from "./notifications-bell-v2";
import { SHELL_COPY } from "@/lib/app/copy-shell";
import { APP_COPY } from "@/lib/app/copy";

const noop = () => {};
const g = (id: string, labels: string[], extra: Partial<CommandGroup> = {}): CommandGroup => ({
  id,
  label: id,
  items: labels.map((l, i) => ({ id: `${id}-${i}`, label: l, onSelect: noop })),
  ...extra,
});

describe("commandMatches", () => {
  it("shows everything for an empty query and drops empty groups", () => {
    const r = commandMatches([g("a", ["Hoje", "Vagas"]), g("b", [])], "");
    expect(r.map((x) => x.id)).toEqual(["a"]);
    expect(r[0]!.items).toHaveLength(2);
  });
  it("is accent and case insensitive and also matches keywords and descriptions", () => {
    const groups: CommandGroup[] = [
      { id: "t", label: "t", items: [{ id: "1", label: "Definições", onSelect: noop }, { id: "2", label: "Plano", keywords: "billing subscrição", onSelect: noop }, { id: "3", label: "X", description: "Mercor", onSelect: noop }] },
    ];
    expect(commandMatches(groups, "definicoes")[0]!.items.map((i) => i.id)).toEqual(["1"]);
    expect(commandMatches(groups, "SUBSCRICAO")[0]!.items.map((i) => i.id)).toEqual(["2"]);
    expect(commandMatches(groups, "merc")[0]!.items.map((i) => i.id)).toEqual(["3"]);
  });
  it("keeps server-filtered groups as they are and caps each group", () => {
    const r = commandMatches([g("srv", ["zzz", "yyy"], { filter: false }), g("loc", ["a1", "a2", "a3"])], "a", { max: 2 });
    expect(r.find((x) => x.id === "srv")!.items).toHaveLength(2);
    expect(r.find((x) => x.id === "loc")!.items).toHaveLength(2);
  });
});

describe("commandStep", () => {
  it("wraps and skips disabled items", () => {
    const items = [{ disabled: false }, { disabled: true }, { disabled: false }];
    expect(commandStep(items, 0, 1)).toBe(2);
    expect(commandStep(items, 2, 1)).toBe(0);
    expect(commandStep(items, 0, -1)).toBe(2);
    expect(commandStep([{ disabled: true }], 0, 1)).toBe(-1);
    expect(commandStep([], -1, 1)).toBe(-1);
  });
});

describe("paletteEntries", () => {
  const c = SHELL_COPY.pt;
  it("lists the 6 destinations, the 4 capture actions and the tools", () => {
    const e = paletteEntries(c, "/pt/app");
    expect(e.filter((x) => x.group === "destinations").map((x) => ("href" in x ? x.href : ""))).toEqual(["/pt/app", "/pt/app/jobs", "/pt/app/applications", "/pt/app/calendar", "/pt/app/finance", "/pt/app/profile"]);
    expect(e.filter((x) => x.group === "actions").map((x) => ("capture" in x ? x.capture : ""))).toEqual(["ganho", "horas", "candidatura", "lembrete"]);
    const compare = e.find((x) => x.id === "t-compare");
    expect(compare && "href" in compare ? compare.href : "").toBe("/pt/app/calculator?tab=compare");
    // APP-518 QA I1: the calculator tab compares offers; "Comparar vagas" opens Vagas and keeps its query.
    expect(compare?.label).toBe("Comparar propostas");
    const jobs = e.find((x) => x.id === "t-compareJobs");
    expect(jobs?.label).toBe("Comparar vagas");
    expect(jobs && "href" in jobs ? [jobs.href, jobs.keepQuery] : []).toEqual(["/pt/app/jobs", true]);
    expect(SHELL_COPY.en.palette.tools.compare).toBe("Compare offers");
    expect(SHELL_COPY.es.palette.tools.compare).toBe("Comparar ofertas");
  });
  it("leaves out tools switched off for the account", () => {
    const ids = paletteEntries(c, "/app", ["academy", "interview", "human-review"]).map((x) => x.id);
    expect(ids).not.toContain("t-academy");
    expect(ids).not.toContain("t-interview");
    expect(ids).not.toContain("t-humanReview");
    expect(ids).toContain("t-settings");
  });
  it("opens Calendar as a destination (Ir para), not as a tool, and still finds it by 'agenda'", () => {
    const e = paletteEntries(c, "/pt/app");
    const cal = e.find((x) => x.id === "d-calendar");
    expect(cal).toMatchObject({ group: "destinations", label: "Calendário", href: "/pt/app/calendar", icon: "calendar" });
    expect(cal?.keywords).toMatch(/agenda/);
    expect(e.find((x) => x.id === "t-calendar")).toBeUndefined();
    expect(e.filter((x) => "href" in x && x.href === "/pt/app/calendar")).toHaveLength(1);
    for (const l of ["en", "pt", "es"] as const) expect(SHELL_COPY[l].nav.calendar).toBe({ en: "Calendar", pt: "Calendário", es: "Calendario" }[l]);
  });
  it("has unique ids", () => {
    const ids = paletteEntries(c, "/app").map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("bellLabel", () => {
  it("puts the unread count in the accessible name", () => {
    expect(bellLabel(SHELL_COPY.pt.bell, 0)).toBe("Notificações");
    expect(bellLabel(SHELL_COPY.pt.bell, 2)).toBe("Notificações (2 novas)");
  });
});

describe("v1 palette compare entry (APP-514)", () => {
  it("is labelled 'compare jobs' in every language", () => {
    expect(APP_COPY.pt.palette.compareJobs).toBe("Comparar vagas");
    expect(APP_COPY.en.palette.compareJobs).toBe("Compare jobs");
    expect(APP_COPY.es.palette.compareJobs).toBe("Comparar ofertas");
  });
});

import { isSearchShortcut, modalLayerOpen, typingTarget } from "../hooks/shortcuts";

describe("shortcut guards (APP-514 QA F2)", () => {
  const fakeRoot = (els: { matches: (s: string) => boolean }[]) => ({ querySelectorAll: () => els }) as unknown as ParentNode;
  it("sees an open modal layer, except the ones excluded", () => {
    const palette = { matches: (s: string) => s === ".v2-command" };
    const dialog = { matches: () => false };
    expect(modalLayerOpen(fakeRoot([]))).toBe(false);
    expect(modalLayerOpen(fakeRoot([dialog]))).toBe(true);
    expect(modalLayerOpen(fakeRoot([palette]), ".v2-command")).toBe(false);
    expect(modalLayerOpen(fakeRoot([palette, dialog]), ".v2-command")).toBe(true);
  });
  it("asks for a selector that leaves docked panels out (v3 list + detail is not a modal layer)", () => {
    let seen = "";
    const root = { querySelectorAll: (s: string) => ((seen = s), []) } as unknown as ParentNode;
    modalLayerOpen(root);
    expect(seen).toContain(":not(.v2-sheet--dock)");
  });
  it("recognises ⌘K / Ctrl+K but not with Alt", () => {
    expect(isSearchShortcut({ key: "k", metaKey: true, ctrlKey: false, altKey: false })).toBe(true);
    expect(isSearchShortcut({ key: "K", metaKey: false, ctrlKey: true, altKey: false })).toBe(true);
    expect(isSearchShortcut({ key: "k", metaKey: true, ctrlKey: false, altKey: true })).toBe(false);
    expect(isSearchShortcut({ key: "j", metaKey: true, ctrlKey: false, altKey: false })).toBe(false);
  });
  it("treats events without a DOM target as not typing", () => {
    expect(typingTarget({ target: null })).toBe(false);
  });
});

describe("paletteEntries · free plan locks (APP-523)", () => {
  const c = SHELL_COPY.pt;
  it("keeps locked tools visible with `locked`, never drops them", () => {
    const all = paletteEntries(c, "/pt/app");
    const locked = paletteEntries(c, "/pt/app", [], ["platforms", "interview", "compareJobs"]);
    expect(locked.length).toBe(all.length);
    const byId = Object.fromEntries(locked.map((e) => [e.id, e]));
    expect(byId["t-platforms"]).toMatchObject({ locked: true });
    expect(byId["t-interview"]).toMatchObject({ locked: true });
    expect(byId["t-compareJobs"]).toMatchObject({ locked: true });
    expect(byId["t-calculator"]).not.toHaveProperty("locked");
    expect(byId["d-calendar"]).not.toHaveProperty("locked");
    expect(byId["t-cvCheck"]).not.toHaveProperty("locked");
  });
  it("locks the Calendar destination when the plan cannot open reminders (same lock as before)", () => {
    const locked = paletteEntries(c, "/pt/app", [], ["calendar"]);
    expect(locked.find((x) => x.id === "d-calendar")).toMatchObject({ group: "destinations", locked: true });
    expect(locked.find((x) => x.id === "d-jobs")).not.toHaveProperty("locked");
  });
  it("maps every paid tool to a plan feature and has the lock copy in every language", async () => {
    const { TOOL_FEATURE } = await import("./palette-items");
    expect(Object.keys(TOOL_FEATURE)).toEqual(expect.arrayContaining(["platforms", "calendar", "interview", "cvVersions", "compareJobs"]));
    for (const l of ["en", "pt", "es"] as const) expect(SHELL_COPY[l].palette.locked).toMatch(/Pro/);
  });
});

describe("upsell copy (APP-523 QA I1, M1, M5)", () => {
  it("has a plain 'Pro' lock meta for used trials and an honest trial dialog in every language", async () => {
    const { JOBS_COPY } = await import("@/lib/app/copy-jobs");
    for (const l of ["en", "pt", "es"] as const) {
      expect(SHELL_COPY[l].palette.lockedPro).toBe("Pro");
      const t = JOBS_COPY[l].v2.panel.trial;
      expect(t.body).not.toMatch(/Cancel|Cancelas|Cancelas cuando/i);
      expect(t.body).toMatch(/7/);
      expect(t.waitlisted.length).toBeGreaterThan(20);
    }
  });
});
