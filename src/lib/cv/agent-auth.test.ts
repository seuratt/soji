import { describe, expect, it } from "vitest";
import { appAgentKey } from "./agent-auth";

describe("appAgentKey", () => {
  it("prefers APP_AGENT_API_KEY", () => {
    expect(appAgentKey({ APP_AGENT_API_KEY: "x".repeat(30), CRON_SECRET: "y".repeat(30) } as unknown as NodeJS.ProcessEnv)).toBe("x".repeat(30));
  });
  it("derives a stable 64-hex key from CRON_SECRET, different from it", () => {
    const k = appAgentKey({ CRON_SECRET: "s".repeat(40) } as unknown as NodeJS.ProcessEnv)!;
    expect(k).toMatch(/^[a-f0-9]{64}$/);
    expect(k).toBe(appAgentKey({ CRON_SECRET: "s".repeat(40) } as unknown as NodeJS.ProcessEnv));
    expect(k).not.toContain("s".repeat(40));
  });
  it("no key without a long enough secret", () => {
    expect(appAgentKey({ CRON_SECRET: "short" } as unknown as NodeJS.ProcessEnv)).toBeUndefined();
    expect(appAgentKey({} as unknown as NodeJS.ProcessEnv)).toBeUndefined();
  });
});
