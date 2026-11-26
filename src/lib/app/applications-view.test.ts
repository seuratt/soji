import { describe, expect, it } from "vitest";
import { funnelChipCounts, groupApplications, moveTargets, parseAppsQuery, readCollapsed, statusNote, writeAppsQuery, type AppsRow } from "./applications-view";

const row = (id: string, status: AppsRow["status"], extra: Partial<AppsRow> = {}): AppsRow => ({
  id,
  title: `Role ${id}`,
  company: "Mercor",
  status,
  lastChangeAt: "2026-11-20T10:00:00Z",
  appliedAt: null,
  eventAt: null,
  eventKind: null,
  preparedAt: null,
  ...extra,
});

describe("Candidaturas v2 rules (APP-519)", () => {
  it("parses st (funnel stages only) and q", () => {
    expect(parseAppsQuery(new URLSearchParams("st=INTERVIEW&q=  ai   trainer "))).toEqual({ st: "INTERVIEW", q: "ai trainer" });
    expect(parseAppsQuery(new URLSearchParams("st=REJECTED"))).toEqual({ st: null, q: "" });
    expect(parseAppsQuery(new URLSearchParams("st=junk&q=" + "x".repeat(200))).q).toHaveLength(80);
  });
  it("writes st and q, keeping other parameters", () => {
    expect(writeAppsQuery("app=1&v2ready=applications", { st: "OFFER", q: "mercor" })).toBe("app=1&v2ready=applications&st=OFFER&q=mercor");
    expect(writeAppsQuery("st=OFFER&q=x&app=1", { st: null, q: "" })).toBe("app=1");
  });
  it("counts the six live stages", () => {
    const c = funnelChipCounts([row("1", "SAVED"), row("2", "SAVED"), row("3", "REJECTED"), row("4", "WORKING")]);
    expect(c).toEqual({ SAVED: 2, APPLIED: 0, TEST: 0, INTERVIEW: 0, OFFER: 0, WORKING: 1 });
  });
  it("groups by urgency, closed last, empty groups out, newest first", () => {
    const rows = [
      row("s", "SAVED"),
      row("i1", "INTERVIEW", { lastChangeAt: "2026-11-01T00:00:00Z" }),
      row("i2", "INTERVIEW", { lastChangeAt: "2026-11-21T00:00:00Z" }),
      row("r", "REJECTED"),
      row("n", "NO_REPLY"),
      row("a", "APPLIED"),
    ];
    const g = groupApplications(rows, { st: null, q: "" });
    expect(g.map((x) => x.key)).toEqual(["INTERVIEW", "APPLIED", "SAVED", "CLOSED"]);
    expect(g[0].rows.map((r) => r.id)).toEqual(["i2", "i1"]);
    expect(g[3].rows.map((r) => r.id).sort()).toEqual(["n", "r"]);
  });
  it("filters by stage and by search ignoring accents and case", () => {
    const rows = [row("1", "SAVED", { title: "Avaliação de IA" }), row("2", "SAVED", { company: "Outlier" }), row("3", "APPLIED")];
    expect(groupApplications(rows, { st: "APPLIED", q: "" }).map((g) => g.key)).toEqual(["APPLIED"]);
    expect(groupApplications(rows, { st: null, q: "AVALIACAO" })[0].rows.map((r) => r.id)).toEqual(["1"]);
    expect(groupApplications(rows, { st: null, q: "outl" })[0].rows.map((r) => r.id)).toEqual(["2"]);
  });
  it("move targets: other live stages, then closed outcomes", () => {
    expect(moveTargets("APPLIED")).toEqual({ live: ["SAVED", "TEST", "INTERVIEW", "OFFER", "WORKING"], closed: ["REJECTED", "NO_REPLY", "WITHDRAWN"] });
    expect(moveTargets("NO_REPLY").closed).toEqual(["REJECTED", "WITHDRAWN"]);
  });
  it("status note priority: future event, then no reply ≥ 7 days, then prepared", () => {
    const now = new Date("2026-11-26T12:00:00Z");
    expect(statusNote(row("1", "INTERVIEW", { eventAt: "2026-12-01T15:00:00Z" }), now)).toEqual({ kind: "event", at: "2026-12-01T15:00:00Z", event: "INTERVIEW" });
    expect(statusNote(row("1", "INTERVIEW", { eventAt: "2026-11-01T15:00:00Z" }), now)).toBeNull();
    expect(statusNote(row("1", "APPLIED", { appliedAt: "2026-11-07T12:00:00Z" }), now)).toEqual({ kind: "noReply", days: 19 });
    expect(statusNote(row("1", "APPLIED", { appliedAt: "2026-11-22T12:00:00Z" }), now)).toBeNull();
    expect(statusNote(row("1", "SAVED", { preparedAt: "2026-11-25T12:00:00Z" }), now)).toEqual({ kind: "prepared" });
    expect(statusNote(row("1", "REJECTED", { eventAt: "2026-12-01T15:00:00Z", eventKind: "TEST" }), now)).toBeNull();
    expect(statusNote(row("1", "TEST", { eventAt: "2026-12-01T15:00:00Z", eventKind: "TEST" }), now)).toMatchObject({ event: "TEST" });
  });
  it("reads collapsed groups defensively", () => {
    expect(readCollapsed('["CLOSED","SAVED","junk",3]')).toEqual(["CLOSED", "SAVED"]);
    expect(readCollapsed("not json")).toBeNull();
    expect(readCollapsed(null)).toBeNull();
    expect(readCollapsed("{}")).toBeNull();
  });
});
