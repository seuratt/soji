import { describe, expect, it, vi } from "vitest";

/**
 * APP-554 fix 1 · timings on the heavy local account (2000 applications, 6000 events, 20k views): the read path
 * (Hoje / top bar / Progresso share it) and the bell check. Needs the account seeded by the local perf script.
 * Run with: SOJI_PERF554=1 npx vitest run src/lib/app/gamification/perf.integration.test.ts
 */
vi.mock("next/headers", () => ({ headers: async () => new Map([["x-app-path", "/pt/app"]]) }));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, getAppSettings: async () => ({ ...real.parseAppSettings(() => undefined), uiV2: "on", gamification: "on" }) };
});

import { prisma } from "@/lib/prisma";
import { gameView, maybeSendReminder } from "./service";

const median = (xs: number[]) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

describe.skipIf(process.env.SOJI_PERF554 !== "1")("APP-554 timings (heavy local account)", () => {
  it("read path and bell check", async () => {
    vi.stubEnv("APP_DB", "mysql");
    const a = await prisma.academyLearner.findUniqueOrThrow({ where: { email: "perf554@example.test" } });
    const view: number[] = [];
    const bell: number[] = [];
    for (let i = 0; i < 9; i++) {
      let t = performance.now();
      await gameView(a.id, a.email, a.timezone, `/pt/app/${i}`);
      view.push(performance.now() - t);
      t = performance.now();
      await maybeSendReminder(a, { title: "x", lines: ["y"] }, "/pt/app");
      bell.push(performance.now() - t);
    }
    console.log(JSON.stringify({ viewMs: Math.round(median(view)), bellMs: Math.round(median(bell)), view: view.map(Math.round), bell: bell.map(Math.round) }));
    expect(median(view)).toBeLessThan(100);
    expect(median(bell)).toBeLessThan(50);
  });
});
