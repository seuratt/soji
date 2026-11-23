import { describe, expect, it } from "vitest";
import { cleanExternalUrl, funnelCounts, responseSummary, statusPatch } from "./applications";

const NOW = new Date("2026-11-10T10:00:00Z");
const DAY = 86_400_000;

describe("statusPatch", () => {
  it("SAVED → APPLIED sets appliedAt and a reminder 7 days later", () => {
    const p = statusPatch({ status: "SAVED", appliedAt: null }, "APPLIED", NOW)!;
    expect(p.appliedAt).toEqual(NOW);
    expect(p.remindAt).toEqual(new Date(NOW.getTime() + 7 * DAY));
    expect(p.remindSentAt).toBeNull();
  });
  it("back to APPLIED keeps the original applied date", () => {
    const first = new Date("2026-11-01T09:00:00Z");
    const p = statusPatch({ status: "TEST", appliedAt: first }, "APPLIED", NOW)!;
    expect(p.appliedAt).toEqual(first);
    expect(p.remindAt).toEqual(new Date(first.getTime() + 7 * DAY));
  });
  it("any other status clears the reminder", () => {
    expect(statusPatch({ status: "APPLIED", appliedAt: NOW }, "INTERVIEW", NOW)!.remindAt).toBeNull();
    expect(statusPatch({ status: "APPLIED", appliedAt: NOW }, "NO_REPLY", NOW)!.remindAt).toBeNull();
  });
  it("jumping from SAVED straight to INTERVIEW records an applied date", () => {
    expect(statusPatch({ status: "SAVED", appliedAt: null }, "INTERVIEW", NOW)!.appliedAt).toEqual(NOW);
    expect(statusPatch({ status: "SAVED", appliedAt: null }, "WITHDRAWN", NOW)!.appliedAt).toBeUndefined();
  });
  it("same status is a no-op", () => {
    expect(statusPatch({ status: "OFFER", appliedAt: NOW }, "OFFER", NOW)).toBeNull();
  });
});

describe("cleanExternalUrl", () => {
  it("keeps http(s) and rejects the rest", () => {
    expect(cleanExternalUrl(" https://jobs.example.test/a ")).toBe("https://jobs.example.test/a");
    for (const bad of ["", "javascript:alert(1)", "ftp://x.test", "nope", `https://x.test/${"a".repeat(600)}`]) expect(cleanExternalUrl(bad)).toBeNull();
  });
});

describe("funnelCounts", () => {
  it("counts current status per stage, ignores saved and closed", () => {
    const rows = ["APPLIED", "APPLIED", "TEST", "OFFER", "SAVED", "REJECTED"].map((status) => ({ status }));
    expect(funnelCounts(rows)).toEqual([
      { key: "APPLIED", count: 2 },
      { key: "TEST", count: 1 },
      { key: "INTERVIEW", count: 0 },
      { key: "OFFER", count: 1 },
      { key: "WORKING", count: 0 },
    ]);
  });
});

describe("personal response summary", () => {
  it("keeps unreported outcomes unknown and identifies the follow-ups among them", () => {
    const rows = Array.from({ length: 8 }, (_, n) => ({
      id: String(n), status: ["INTERVIEW", "WITHDRAWN"][n] ?? "APPLIED",
      appliedAt: NOW, remindAt: n === 2 ? NOW : null, remindSentAt: null,
    }));
    expect(responseSummary(rows, new Set(["1"]))).toEqual({
      sent: 8, replied: 2, unknown: 6, markedNoReply: 0, followUps: [rows[2]],
    });
    const saved = { ...rows[0]!, status: "SAVED", appliedAt: null };
    expect(responseSummary([saved, { ...rows[2]!, status: "NO_REPLY" }], new Set())).toMatchObject({
      sent: 1, replied: 0, markedNoReply: 1, unknown: 0, followUps: [],
    });
  });
});
