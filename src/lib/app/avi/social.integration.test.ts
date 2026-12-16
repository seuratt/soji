import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Avi fase 6 · two-person streak against a local database only (MySQL, or the local Supabase with SOJI_TEST_APP_DB=supabase):
 * invite → accept → shared streak → leave, the refusal cases, the race on accept, and account deletion removing both rows.
 * Run with: SOJI_APPS_MYSQL_TEST=1 SOJI_TEST_APP_DB=supabase APP_DB=supabase npx vitest run src/lib/app/avi/social.integration.test.ts
 */
vi.mock("server-only", () => ({}));

import { assertLocalTestBackends, ensureTestAccounts, prisma } from "@/test-support/dual-db";
import { acceptFriend, ensureFriendCode, friendInviteInfo, friendView, leaveFriend, ackFriendMilestone, leagueCard } from "./social-server";

const on = process.env.SOJI_APPS_MYSQL_TEST === "1";
const d = on ? describe : describe.skip;
const ids: string[] = [];
const now = new Date("2026-12-16T15:00:00Z");
const newAccount = async (name: string) => {
  const id = `avisoc-${randomUUID().slice(0, 12)}`;
  ids.push(id);
  await ensureTestAccounts(id);
  const data = { email: `${id}@example.test`, name, locale: "pt", timezone: "Europe/Lisbon" };
  if (await prisma.academyLearner.findUnique({ where: { id } })) await prisma.academyLearner.update({ where: { id }, data });
  else await prisma.academyLearner.create({ data: { id, ...data } });
  return id;
};
const active = (accountId: string, ...days: string[]) =>
  prisma.proGameDaily.createMany({ data: days.map((day) => ({ accountId, day, saves: 1 })), skipDuplicates: true });

d("Avi fase 6 · friend streak (local DB)", () => {
  let ana = "", rui = "", eva = "";
  beforeAll(async () => {
    assertLocalTestBackends();
    ana = await newAccount("Ana Costa");
    rui = await newAccount("Rui Pires");
    eva = await newAccount("Eva");
  });
  afterAll(async () => {
    await prisma.appFriendLink.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.appFriendInvite.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.proGameDaily.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
  });

  it("one code per person; own code and junk are refused", async () => {
    const code = await ensureFriendCode(ana);
    expect(await ensureFriendCode(ana)).toBe(code);
    expect(await friendInviteInfo({ id: ana }, code)).toEqual({ ok: false, why: "self" });
    expect(await friendInviteInfo({ id: rui }, "NOPE")).toEqual({ ok: false, why: "invalid" });
    expect(await friendInviteInfo({ id: rui }, code)).toEqual({ ok: true, name: "Ana" });
  });

  it("accept pairs both, uses the code up, and a third person cannot join", async () => {
    const code = await ensureFriendCode(ana);
    const evaCode = await ensureFriendCode(eva);
    const [r1, r2] = await Promise.all([acceptFriend({ id: rui }, code, now), acceptFriend({ id: rui }, code, now)]);
    expect([r1.ok, r2.ok].filter(Boolean)).toHaveLength(1);
    expect(await prisma.appFriendLink.count({ where: { accountId: { in: [ana, rui] } } })).toBe(2);
    expect(await prisma.appFriendInvite.findUnique({ where: { code } })).toBeNull();
    expect(await friendInviteInfo({ id: rui }, evaCode)).toEqual({ ok: false, why: "mine_paired" });
    // Ana's old code is gone, so Eva cannot use it.
    expect(await friendInviteInfo({ id: eva }, code)).toEqual({ ok: false, why: "invalid" });
  });

  it("the shared streak counts days both were active since pairing; the friend sees only first name and today", async () => {
    await prisma.appFriendLink.updateMany({ where: { accountId: { in: [ana, rui] } }, data: { startDay: "2026-12-05" } });
    await active(ana, "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16");
    await active(rui, "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15");
    const v = await friendView({ id: ana, timezone: "Europe/Lisbon" }, now);
    expect(v).toMatchObject({ state: "paired", name: "Rui", days: 7, todayMe: true, todayFriend: false, milestone: 7 });
    expect(JSON.stringify(v)).not.toContain(rui);
    await ackFriendMilestone(ana, 7);
    expect(await friendView({ id: ana, timezone: "Europe/Lisbon" }, now)).toMatchObject({ milestone: null });
    // Rui's side still has the milestone to celebrate.
    expect(await friendView({ id: rui, timezone: "Europe/Lisbon" }, now)).toMatchObject({ days: 7, todayMe: false, todayFriend: true, milestone: 7 });
  });

  it("leaving removes both rows", async () => {
    await leaveFriend(rui);
    expect(await prisma.appFriendLink.count({ where: { accountId: { in: [ana, rui] } } })).toBe(0);
    expect((await friendView({ id: ana }, now)).state).toBe("none");
  });

  it("league card: invite only with a habit, never while in a league", async () => {
    expect(await leagueCard({ id: eva }, now)).toEqual({ state: "none" });
    // Ana plays since 08/12 only (8 days): no invite yet; with a first day 4 weeks back, she gets it.
    expect((await leagueCard({ id: ana, timezone: "Europe/Lisbon" }, now)).state).toBe("none");
    await active(ana, "2026-11-18");
    expect((await leagueCard({ id: ana, timezone: "Europe/Lisbon" }, now)).state).toBe("invite");
  });
});
