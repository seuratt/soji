import { describe, expect, it } from "vitest";
import { accountCounts, eventCounts } from "./apply-via-app-stats";

describe("apply-via-app funnel", () => {
  it("adds up the modal counters and ignores other paths", () => {
    expect(eventCounts([
      { path: "event/apply-app/open-world", n: 7 },
      { path: "event/apply-app/open-tech", n: 3 },
      { path: "event/apply-app/register-world", n: 2 },
      { path: "event/apply-app/register-tech", n: 1 },
      { path: "event/apply-app/login-tech", n: 1 },
      { path: "event/apply-app/panel-world", n: 4 },
      { path: "event/apply-app/open-ai", n: 9 },
      { path: "event/cv/wizard_open", n: 9 },
    ])).toEqual({ opened: { world: 7, tech: 3 }, clicks: { register: 3, login: 1, panel: 4 } });
  });

  it("counts each account once, only for the job it came for", () => {
    const accounts = [{ id: "a", entryJobSlug: "tech:x" }, { id: "b", entryJobSlug: "world:y" }, { id: "c", entryJobSlug: "tech:z" }, { id: "d", entryJobSlug: null }];
    expect(accountCounts(accounts, [
      { accountId: "a", jobSlug: "tech:x", status: "SAVED" },
      { accountId: "b", jobSlug: "world:y", status: "APPLIED" },
      { accountId: "b", jobSlug: "tech:other", status: "APPLIED" },
      { accountId: "c", jobSlug: "tech:other", status: "APPLIED" },
      { accountId: "d", jobSlug: "tech:x", status: "APPLIED" },
    ])).toEqual({ accounts: 4, saved: 2, applied: 1 });
  });
});
