import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-554 · gamification service against the local MySQL (never a remote database): state creation, settle
 * idempotency (two loads never spend a freeze twice), XP derived from real events (undo removes it), follow-up ledger
 * idempotency, the chest reward behind its switch, and milestones that never repeat.
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/lib/app/gamification/service.integration.test.ts
 */
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Map([["x-app-path", "/pt/app?ui=v2&game=on"]]) }));

import { prisma } from "@/lib/prisma";
import { claimMilestones, ensureState, grantChestReward, loadGame } from "./service";
import { addDays, dayIn, XP_RULES } from "./engine";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";
const ent = { paid: true, readOnly: false };

describe.skipIf(!run)("APP-554 gamification service in local MySQL", () => {
  let id = "";
  let email = "";
  const today = dayIn("Europe/Lisbon", new Date());
  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    vi.stubEnv("APP_DB", "mysql");
    email = `app554-${randomUUID().slice(0, 8)}@example.test`;
    id = (await prisma.academyLearner.create({ data: { email, name: "Ana Teste", timezone: "Europe/Lisbon" } })).id;
  });
  afterAll(async () => {
    const apps = await prisma.proApplication.findMany({ where: { accountId: id }, select: { id: true } });
    await prisma.proApplicationEvent.deleteMany({ where: { applicationId: { in: apps.map((a) => a.id) } } });
    await prisma.proApplication.deleteMany({ where: { accountId: id } });
    await prisma.proGameEvent.deleteMany({ where: { accountId: id } });
    await prisma.proGameState.deleteMany({ where: { accountId: id } });
    await prisma.proCredit.deleteMany({ where: { accountId: id } });
    await prisma.academyLearner.deleteMany({ where: { id } });
    vi.unstubAllEnvs();
  });

  const account = async () => (await prisma.academyLearner.findUniqueOrThrow({ where: { id }, select: { id: true, email: true, timezone: true, uiTips: true } }));

  it("creates the state once, started today and settled up to yesterday", async () => {
    const a = await ensureState(id, today);
    expect(a.fresh).toBe(true);
    expect(a.state.settledDay).toBe(addDays(today, -1));
    expect((await ensureState(id, today)).fresh).toBe(false);
  });

  it("XP comes from real events: a confirmed application with a CV gives XP, undo removes it", async () => {
    const app = await prisma.proApplication.create({ data: { accountId: id, title: "Rater", status: "SAVED", source: "MANUAL", cvChoice: "file" } });
    await prisma.proApplicationEvent.create({ data: { applicationId: app.id, from: null, to: "SAVED" } });
    const before = (await loadGame(await account(), ent)).data.xp.total;
    const move = await prisma.proApplicationEvent.create({ data: { applicationId: app.id, from: "SAVED", to: "APPLIED" } });
    const after = (await loadGame(await account(), ent)).data;
    expect(after.xp.total).toBe(before + XP_RULES.apply_cv.xp);
    expect(after.week.done).toBe(1);
    // Loading again never adds anything (idempotent).
    expect((await loadGame(await account(), ent)).data.xp.total).toBe(after.xp.total);
    await prisma.proApplicationEvent.delete({ where: { id: move.id } });
    expect((await loadGame(await account(), ent)).data.xp.total).toBe(before);
  });

  it("follow-up ledger rows are unique per application per day", async () => {
    const row = { accountId: id, kind: "followup", ref: `x:${today}`, day: today, xp: 25 };
    await prisma.proGameEvent.createMany({ data: [row], skipDuplicates: true });
    await prisma.proGameEvent.createMany({ data: [row], skipDuplicates: true });
    expect(await prisma.proGameEvent.count({ where: { accountId: id, kind: "followup" } })).toBe(1);
  });

  it("two loads at once spend a freeze once", async () => {
    // Streak alive 3 days ago, nothing since: with 2 freezes, the 2 missed days spend both, exactly once.
    const d3 = addDays(today, -3);
    await prisma.proGameEvent.createMany({ data: [{ accountId: id, kind: "view", ref: `${d3}:a`, day: d3 }, { accountId: id, kind: "view", ref: `${d3}:b`, day: d3 }, { accountId: id, kind: "view", ref: `${d3}:c`, day: d3 }] });
    await prisma.proGameState.update({ where: { accountId: id }, data: { settledDay: d3, freezes: 2, frozenDays: [] } });
    await Promise.all([loadGame(await account(), ent), loadGame(await account(), ent)]);
    const st = await prisma.proGameState.findUniqueOrThrow({ where: { accountId: id } });
    expect(st.freezes).toBe(0);
    expect(st.settledDay).toBe(addDays(today, -1));
    expect(await prisma.proGameEvent.count({ where: { accountId: id, kind: "freeze_used" } })).toBe(2);
  });

  it("chest reward: nothing while its switch is off; once a week when on", async () => {
    const week = "2026-11-30";
    const off = { gamificationChestReward: false } as Parameters<typeof grantChestReward>[4];
    expect(await grantChestReward(id, week, today, ent, off)).toBe(false);
    const on = { gamificationChestReward: true } as Parameters<typeof grantChestReward>[4];
    expect(await grantChestReward(id, week, today, { paid: false, readOnly: false }, on)).toBe(false);
    const [a, b] = await Promise.all([grantChestReward(id, week, today, ent, on), grantChestReward(id, week, today, ent, on)]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(await prisma.proCredit.count({ where: { accountId: id, kind: "JOB_PREP" } })).toBe(1);
    expect(await prisma.proGameEvent.count({ where: { accountId: id, kind: "chest_reward" } })).toBe(1);
  });

  it("milestones never repeat; the first load stores old ones silently", async () => {
    const reached = new Set(["first-interview"] as const);
    expect(await claimMilestones(await account(), reached, true)).toEqual([]);
    expect(await claimMilestones(await account(), new Set(["first-interview", "first-offer"] as const), false)).toEqual(["first-offer"]);
    expect(await claimMilestones(await account(), new Set(["first-interview", "first-offer"] as const), false)).toEqual([]);
  });
});
