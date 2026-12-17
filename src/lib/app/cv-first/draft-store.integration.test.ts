import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Password sign-up in the CV-first wizard (Pedro 17/12) against the local databases: the wizard's draft kept with the
 * address until the confirmation link (7 days), cleaned of name and contact, taken once, replaced by a new sign-up and
 * dropped when it expired. Run with scripts/test-integration.sh (pg_dual soji_pg_apps) or:
 * SOJI_APPS_MYSQL_TEST=1 npx vitest run <this file>
 */
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";
import { appDb } from "@/lib/app/db";
import { SERVER_DRAFT_MS, cleanupServerDrafts, storeServerDraft, takeServerDraft } from "@/lib/app/cv-first/draft-store";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";
const TAG = `cd${randomUUID().slice(0, 6)}`;
const mail = (n: number) => `${TAG}-${n}@example.test`;
const draft = (headline: string) =>
  JSON.stringify({
    v: 1,
    name: "Ana Teste",
    email: "ana@example.test",
    profile: { headline, country: "PT", experiences: [{ title: "Product Designer", company: "Northwind" }], skills: ["Figma"] },
    answers: { roles: ["design"], workplaces: ["REMOTE"], countries: ["PT"], anyRemote: false },
    shown: ["job-a", "job-b", "job-c"],
    offerId: "offer-1",
    origin: "job-a",
  });

describe.skipIf(!run)("cv-first server draft", () => {
  beforeAll(() => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    vi.stubEnv("APP_DB", testAppDb());
    assertLocalTestBackends();
  });
  afterAll(async () => {
    await appDb().cvFirstDraft.deleteMany({ where: { email: { startsWith: TAG } } });
    await prisma.$disconnect();
  });

  it("keeps the cleaned draft and gives it once", async () => {
    const now = new Date();
    expect(await storeServerDraft(mail(1), draft("Designer"), "devhash", now)).toBe(true);
    const row = await appDb().cvFirstDraft.findUnique({ where: { email: mail(1) } });
    expect(row?.expiresAt.getTime()).toBe(now.getTime() + SERVER_DRAFT_MS);
    // Never the name or the e-mail read from the CV: only what the account takes.
    expect(JSON.stringify(row?.draft)).not.toContain("Ana Teste");
    expect(JSON.stringify(row?.draft)).not.toContain("ana@example.test");
    const got = await takeServerDraft(mail(1), now);
    expect(got?.deviceHash).toBe("devhash");
    expect(got?.draft.profile.headline).toBe("Designer");
    expect(got?.draft.shown).toEqual(["job-a", "job-b", "job-c"]);
    expect(got?.draft.offerId).toBe("offer-1");
    expect(await takeServerDraft(mail(1), now)).toBeNull();
  });

  it("a new sign-up replaces the draft; bad input is refused", async () => {
    const now = new Date();
    await storeServerDraft(mail(2), draft("First"), null, now);
    await storeServerDraft(mail(2), draft("Second"), null, now);
    expect((await takeServerDraft(mail(2), now))?.draft.profile.headline).toBe("Second");
    expect(await storeServerDraft(mail(3), "not json", null, now)).toBe(false);
    expect(await storeServerDraft(mail(3), JSON.stringify({ profile: { country: "XX" } }), null, now)).toBe(false);
    expect(await storeServerDraft(mail(3), "x".repeat(70_000), null, now)).toBe(false);
    expect(await appDb().cvFirstDraft.count({ where: { email: mail(3) } })).toBe(0);
  });

  it("an expired draft is not given and the cleanup removes it", async () => {
    const then = new Date(Date.now() - SERVER_DRAFT_MS - 60_000);
    await storeServerDraft(mail(4), draft("Old"), null, then);
    await storeServerDraft(mail(5), draft("Old too"), null, then);
    expect(await takeServerDraft(mail(4), new Date())).toBeNull();
    expect(await appDb().cvFirstDraft.count({ where: { email: mail(4) } })).toBe(0);
    expect(await cleanupServerDrafts(new Date())).toBeGreaterThanOrEqual(1);
    expect(await appDb().cvFirstDraft.count({ where: { email: mail(5) } })).toBe(0);
  });
});
