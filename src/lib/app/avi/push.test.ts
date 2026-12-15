import { describe, expect, it } from "vitest";
import { lineOfDay, mayAsk, pushDecision } from "./push";
import { AVI_VOICE_COPY } from "@/lib/app/copy-avi-voice";

const base = { today: "2026-12-15", hour: 19, reminderHour: 18, lastActiveDay: "2026-12-14", paused: false, hidden: false };

describe("Avi push rules", () => {
  it("sends at or after the chosen hour when today's task is not done", () => {
    expect(pushDecision(base)).toBe(true);
    expect(pushDecision({ ...base, hour: 17 })).toBe(false);
  });
  it("never sends between 22:00 and 08:00", () => {
    expect(pushDecision({ ...base, hour: 22 })).toBe(false);
    expect(pushDecision({ ...base, hour: 7, reminderHour: 6 })).toBe(false);
    expect(pushDecision({ ...base, hour: 8, reminderHour: 6 })).toBe(true);
  });
  it("stays quiet when done today, paused, hidden or no reminder hour", () => {
    expect(pushDecision({ ...base, lastActiveDay: "2026-12-15" })).toBe(false);
    expect(pushDecision({ ...base, paused: true })).toBe(false);
    expect(pushDecision({ ...base, hidden: true })).toBe(false);
    expect(pushDecision({ ...base, reminderHour: null })).toBe(false);
  });
  it("stops after 3 days with no activity", () => {
    expect(pushDecision({ ...base, lastActiveDay: "2026-12-13" })).toBe(true);
    expect(pushDecision({ ...base, lastActiveDay: "2026-12-12" })).toBe(false);
    expect(pushDecision({ ...base, lastActiveDay: null })).toBe(false);
  });
  it("asks only when supported, undecided and not snoozed", () => {
    expect(mayAsk({ supported: true, permission: "default", snoozedUntil: null, now: 1 })).toBe(true);
    expect(mayAsk({ supported: true, permission: "default", snoozedUntil: 10, now: 5 })).toBe(false);
    expect(mayAsk({ supported: true, permission: "granted", snoozedUntil: null, now: 1 })).toBe(false);
    expect(mayAsk({ supported: false, permission: "default", snoozedUntil: null, now: 1 })).toBe(false);
  });
  it("rotates the reminder line day by day", () => {
    const n = AVI_VOICE_COPY.pt.reminder.lines.length;
    expect(lineOfDay("2026-12-15", n)).not.toBe(lineOfDay("2026-12-16", n));
  });
  it("has the same number of reminder lines in every language", () => {
    expect(AVI_VOICE_COPY.en.reminder.lines).toHaveLength(AVI_VOICE_COPY.pt.reminder.lines.length);
    expect(AVI_VOICE_COPY.es.reminder.lines).toHaveLength(AVI_VOICE_COPY.pt.reminder.lines.length);
  });
});
