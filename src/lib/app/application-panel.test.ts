import { describe, expect, it } from "vitest";
import { panelTimeline, TIMELINE_VISIBLE } from "./application-panel";
import { boardColumns, readView, searchApplications, viewKey } from "./applications-view";

const ev = (id: string, to: "SAVED" | "APPLIED" | "TEST" | "INTERVIEW" | "OFFER", at: string) => ({ id, to, at });

describe("panelTimeline (APP-520)", () => {
  it("puts the newest step first and folds the older ones", () => {
    const events = [ev("a", "SAVED", "2026-11-01T10:00:00Z"), ev("b", "APPLIED", "2026-11-02T10:00:00Z"), ev("c", "TEST", "2026-11-05T10:00:00Z"), ev("d", "INTERVIEW", "2026-11-09T10:00:00Z"), ev("e", "OFFER", "2026-11-20T10:00:00Z")];
    const r = panelTimeline(events, TIMELINE_VISIBLE);
    expect(r.shown.map((e) => e.id)).toEqual(["e", "d", "c", "b"]);
    expect(r.hidden).toBe(1);
    expect(panelTimeline(events, Infinity).hidden).toBe(0);
  });
  it("is empty without history", () => {
    expect(panelTimeline([], 4)).toEqual({ shown: [], hidden: 0 });
  });
});

const row = (id: string, status: "SAVED" | "APPLIED" | "INTERVIEW" | "REJECTED", lastChangeAt: string, title = id, company: string | null = null) => ({
  id,
  title,
  company,
  status,
  lastChangeAt,
  appliedAt: null,
  eventAt: null,
  eventKind: null,
  preparedAt: null,
});

describe("boardColumns (APP-520)", () => {
  const rows = [row("1", "SAVED", "2026-11-01T00:00:00Z"), row("2", "SAVED", "2026-11-03T00:00:00Z"), row("3", "INTERVIEW", "2026-11-02T00:00:00Z"), row("4", "REJECTED", "2026-11-04T00:00:00Z")];
  it("has the 6 live stages in pipeline order, closed applications left out, newest first", () => {
    const cols = boardColumns(rows, null);
    expect(cols.map((c) => c.status)).toEqual(["SAVED", "APPLIED", "TEST", "INTERVIEW", "OFFER", "WORKING"]);
    expect(cols[0]!.rows.map((r) => r.id)).toEqual(["2", "1"]);
    expect(cols.flatMap((c) => c.rows).some((r) => r.id === "4")).toBe(false);
    expect(cols[1]!.rows).toEqual([]);
  });
  it("shows only the filtered stage", () => {
    expect(boardColumns(rows, "INTERVIEW").map((c) => c.status)).toEqual(["INTERVIEW"]);
  });
});

describe("searchApplications and the view preference (APP-520)", () => {
  it("matches title or company, ignoring accents and case", () => {
    const rows = [row("1", "SAVED", "2026-11-01T00:00:00Z", "Tradutor", "Ação Lda"), row("2", "SAVED", "2026-11-01T00:00:00Z", "Annotator", "Mercor")];
    expect(searchApplications(rows, "acao").map((r) => r.id)).toEqual(["1"]);
    expect(searchApplications(rows, "").length).toBe(2);
  });
  it("reads the saved view safely", () => {
    expect(readView("board")).toBe("board");
    expect(readView("list")).toBe("list");
    expect(readView(null)).toBe("list");
    expect(readView("junk")).toBe("list");
    expect(viewKey("abc")).toBe("soji.apps.view.abc");
  });
});
