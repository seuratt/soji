import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const transaction = vi.fn();
vi.mock("@/lib/supabase-db", () => ({ sdb: () => ({ $transaction: transaction }) }));
vi.mock("@/lib/prisma", () => ({ prisma: { job: { findMany: vi.fn(async () => []) } } }));
vi.mock("@/lib/app/db", () => ({ usingAppPostgres: () => false }));
vi.mock("@/generated/prisma-supabase", () => ({ Prisma: { DbNull: null } }));

const { jobsMirrorEnabled, mirrorAfterJobWrite, mirrorFingerprints, sourceFingerprint, reconcileDue, RECONCILE_EVERY_MS } = await import("./jobs-mirror");

const PROD = {
  JOBS_MIRROR: "1",
  SUPABASE_DB_URL: "postgresql://user:x@aws-0-eu-west-1.pooler.supabase.com:5432/postgres",
  DATABASE_URL: "mysql://user:x@127.0.0.1:3306/site",
} as unknown as NodeJS.ProcessEnv;

describe("jobsMirrorEnabled", () => {
  it("is off by default (production keeps APP_DB=mysql and no switch)", () => {
    expect(jobsMirrorEnabled({ ...PROD, JOBS_MIRROR: undefined })).toBe(false);
  });
  it("turns on with JOBS_MIRROR=1, a remote Supabase URL and the local MySQL source", () => {
    expect(jobsMirrorEnabled(PROD)).toBe(true);
  });
  it("stays off without a postgres target", () => {
    expect(jobsMirrorEnabled({ ...PROD, SUPABASE_DB_URL: undefined })).toBe(false);
    expect(jobsMirrorEnabled({ ...PROD, SUPABASE_DB_URL: "mysql://x@db:3306/a" })).toBe(false);
  });
  it("stays off when MySQL is not local (never reads a remote site database)", () => {
    expect(jobsMirrorEnabled({ ...PROD, DATABASE_URL: "mysql://u:x@srv1.hstgr.io:3306/site" })).toBe(false);
  });
});

describe("mirrorAfterJobWrite", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    vi.useFakeTimers();
    Object.assign(process.env, PROD);
    transaction.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
    process.env = { ...saved };
  });

  it("does nothing while the mirror is off", async () => {
    delete process.env.JOBS_MIRROR;
    await mirrorAfterJobWrite({ id: "j1" });
    expect(transaction).not.toHaveBeenCalled();
  });

  it("never throws when Supabase fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    transaction.mockRejectedValue(new Error("connection refused"));
    await expect(mirrorAfterJobWrite({ id: "j1" })).resolves.toBeUndefined();
    error.mockRestore();
  });

  it("gives up after 5 s so a hanging Supabase does not hold the job write", async () => {
    transaction.mockReturnValue(new Promise(() => {}));
    let done = false;
    const run = mirrorAfterJobWrite({ id: "j1" }).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(4_900);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    await run;
    expect(done).toBe(true);
  });
});

describe("reconciliation fingerprints (egress fix 2026-11-26)", () => {
  const job = { id: "j1", slug: "ai-trainer", company: "Acme" };
  const tr = (locale: string, description: string) => ({ id: `t-${locale}`, jobId: "j1", locale, title: `T ${locale}`, description, summary: "Avalia a segurança dos modelos." });
  // md5 hex as Postgres md5() returns it for the same UTF-8 text.
  const md5 = (s: string) => createHash("md5").update(s, "utf8").digest("hex");

  it("a MySQL job equals its mirror when the texts are the same", () => {
    const source = sourceFingerprint({ ...job, translations: [tr("pt", "Descrição longa"), tr("en", "Long description")] } as never);
    const mirror = mirrorFingerprints([job], [tr("en", md5("Long description")), tr("pt", md5("Descrição longa"))].map((t) => ({ ...t, summary: md5(t.summary) })));
    expect(mirror[0]).toEqual(source);
  });

  it("a changed description makes them differ", () => {
    const source = sourceFingerprint({ ...job, translations: [tr("en", "New text")] } as never);
    const mirror = mirrorFingerprints([job], [{ ...tr("en", md5("Old text")), summary: md5(tr("en", "").summary) }]);
    expect(mirror[0]).not.toEqual(source);
  });

  it("a job without translations in the mirror differs from one with translations", () => {
    expect(mirrorFingerprints([job], [])[0]).not.toEqual(sourceFingerprint({ ...job, translations: [tr("en", "x")] } as never));
  });
});

describe("reconcileDue (egress fix 2026-12-14)", () => {
  const now = Date.UTC(2026, 11, 14, 16);
  it("runs when it never ran", () => expect(reconcileDue(0, now)).toBe(true));
  it("waits a full day after the last run", () => {
    expect(RECONCILE_EVERY_MS).toBe(24 * 3_600_000);
    expect(reconcileDue(now - 23 * 3_600_000, now)).toBe(false);
    expect(reconcileDue(now - 25 * 3_600_000, now)).toBe(true);
  });
});
