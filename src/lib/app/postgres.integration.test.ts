import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import type { User } from "@supabase/supabase-js";
import { ALL_LOCALES } from "@/i18n/config";
import { POST as claimInterview } from "@/app/api/app/agent/interview/claim/route";
import { POST as publishJob } from "@/app/api/publish/jobs/route";
import { PATCH as patchJob } from "@/app/api/publish/jobs/[id]/route";
import { POST as verifyJobs } from "@/app/api/publish/jobs/verify/route";
import { GET as mirrorCron } from "@/app/api/cron/jobs-mirror/route";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { POST as webhook } from "@/app/api/webhooks/stripe/route";
import { getCourse } from "@/lib/academy/content";
import { syncJobsMirror } from "@/lib/jobs-mirror";
import { prisma } from "@/lib/prisma";
import { sdb } from "@/lib/supabase-db";
import { appDb, appDbNull, appJobReader, recordPostgresStripeEvent } from "./db";
import { deleteAccountData, exportAccount } from "./account-data";
import { resolveAccount } from "./supabase-auth";
import { getCv, putCv } from "./cv-storage";
import { drainDataCleanup } from "./data-cleanup";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { confirmToken, groupPriceFor, joinWaitlist, resendConfirmation, viewToken } from "@/lib/pro/waitlist";
import { hashToken, newSecret } from "@/lib/academy/crypto";

const mocks = vi.hoisted(() => ({ event: vi.fn(), subscription: vi.fn() }));
vi.mock("@/lib/cv/stripe", () => ({
  getStripe: () => ({ webhooks: { constructEvent: mocks.event }, subscriptions: { retrieve: mocks.subscription } }),
  stripeTestMode: () => true,
}));
vi.mock("@/lib/revalidate", () => ({ revalidatePublicSite: () => {} }));
vi.mock("@/lib/indexnow", () => ({ notifyIndexNow: async () => {} }));
vi.mock("@/lib/academy/mail", () => ({ sendAcademyMail: async () => undefined }));
vi.mock("@/lib/mail/transactional", () => ({ sendTransactional: async () => ({ ok: true, provider: "fixture" }) }));

describe.skipIf(process.env.SOJI_LOCAL_POSTGRES_TEST !== "1")("app database switch with local PostgreSQL and MySQL", () => {
  let configured = false;
  beforeAll(() => {
    const pg = new URL(process.env.SUPABASE_DB_URL ?? "");
    const mysql = new URL(process.env.DATABASE_URL ?? "");
    if (pg.hostname !== "127.0.0.1" || pg.port !== "55479" || pg.pathname !== "/postgres" ||
        !["127.0.0.1", "localhost"].includes(mysql.hostname) || mysql.pathname !== "/soji_founder_047_test") {
      throw new Error("Use isolated local fixture databases");
    }
    vi.stubEnv("APP_DB", "supabase");
    configured = true;
  });

  afterAll(async () => {
    if (!configured) return;
    await Promise.all([sdb().$disconnect(), prisma.$disconnect()]);
    vi.unstubAllEnvs();
  });

  it("reconciles an edited, closed and then removed vacancy without moving the website off MySQL", async () => {
    const id = `job-${randomUUID()}`;
    const slug = id;
    try {
      await prisma.job.create({ data: { id, slug, company: "Fixture", location: "Worldwide", referralUrl: "https://example.test", translations: { create: { locale: "en", title: "First", description: "Text", summary: "Summary" } } } });
      expect(await (sdb().jobMirror as unknown as ReturnType<typeof appJobReader>).findUnique({ where: { id } })).toBeNull();
      expect(await prisma.job.findUnique({ where: { id } })).not.toBeNull();

      await syncJobsMirror();
      expect(await (sdb().jobMirror as unknown as ReturnType<typeof appJobReader>).findUnique({ where: { id }, include: { translations: true } })).toMatchObject({ active: true, translations: [{ title: "First" }] });
      await prisma.job.update({ where: { id }, data: { active: false, translations: { update: { where: { jobId_locale: { jobId: id, locale: "en" } }, data: { title: "Updated" } } } } });
      await syncJobsMirror();
      expect(await (sdb().jobMirror as unknown as ReturnType<typeof appJobReader>).findUnique({ where: { id }, include: { translations: true } })).toMatchObject({ active: false, translations: [{ title: "Updated" }] });

      await prisma.job.delete({ where: { id } });
      await syncJobsMirror();
      expect(await (sdb().jobMirror as unknown as ReturnType<typeof appJobReader>).findUnique({ where: { id } })).toBeNull();
      expect(await sdb().jobTranslationMirror.count({ where: { jobId: id } })).toBe(0);
    } finally {
      await prisma.job.deleteMany({ where: { id } });
      await sdb().jobMirror.deleteMany({ where: { id } });
    }
  });

  it("mirrors the publisher, daily verification, edit, close and periodic recovery", async () => {
    const key = "local-publish-test";
    vi.stubEnv("PUBLISH_API_KEY", key);
    vi.stubEnv("CRON_SECRET", key);
    const slug = `local-${randomUUID()}`;
    const translation = { title: "Test job", summary: "This summary is long enough to publish", description: "Fixture job description ".repeat(5) };
    const headers = { Authorization: `Bearer ${key}` };
    const origin = "http://127.0.0.1";
    let id: string | undefined;
    try {
      const response = await publishJob(new Request(`${origin}/api/publish/jobs`, {
        method: "POST", headers, body: JSON.stringify({ slug, publish: true, earlyAccess: false, company: "Fixture", location: "Remote", referralUrl: "https://example.test", translations: Object.fromEntries(ALL_LOCALES.map((locale) => [locale, translation])) }),
      }));
      expect(response.status).toBe(200);
      ({ id } = await response.json());
      expect(id).toBeTruthy();
      expect(await sdb().jobMirror.findUnique({ where: { id } })).toMatchObject({ active: true, slug });

      const verified = await verifyJobs(new Request(`${origin}/api/publish/jobs/verify`, { method: "POST", headers, body: JSON.stringify({ slugs: [slug] }) }));
      expect(verified.status).toBe(200);
      expect((await sdb().jobMirror.findUnique({ where: { id } }))?.verifiedAt).toBeInstanceOf(Date);
      const changed = await patchJob(new Request(`${origin}/api/publish/jobs/${slug}`, {
        method: "PATCH", headers, body: JSON.stringify({ active: false, translations: { en: { title: "Edited job" } } }),
      }), { params: Promise.resolve({ id: slug }) });
      expect(changed.status).toBe(200);
      expect(await sdb().jobMirror.findUnique({ where: { id }, include: { translations: { where: { locale: "en" } } } })).toMatchObject({ active: false, translations: [{ title: "Edited job" }] });

      await prisma.job.delete({ where: { id } });
      expect((await mirrorCron(new Request(`${origin}/api/cron/jobs-mirror`))).status).toBe(404);
      expect((await mirrorCron(new Request(`${origin}/api/cron/jobs-mirror`, { headers: { "x-cron-secret": key } }))).status).toBe(200);
      expect(await sdb().jobMirror.findUnique({ where: { id } })).toBeNull();
    } finally {
      await prisma.job.deleteMany({ where: { slug } });
      await sdb().jobMirror.deleteMany({ where: { slug } });
    }
  });

  it("links only verified identities, keeps the legacy id, and creates verified new accounts", async () => {
    const existingId = `local-${randomUUID()}`;
    const linkedEmail = `${existingId}@example.test`;
    const user = (email: string, confirmed = true): User => ({
      id: randomUUID(), email, email_confirmed_at: confirmed ? new Date().toISOString() : undefined,
      app_metadata: {}, user_metadata: { name: "Local fixture", locale: "es" }, aud: "authenticated", created_at: new Date().toISOString(),
    });
    const migrated = user(linkedEmail.toUpperCase());
    const newUser = user(`new-${linkedEmail}`);
    try {
      await sdb().academyLearner.create({ data: { id: existingId, email: linkedEmail, name: "Imported" } });
      expect(await resolveAccount(user(linkedEmail, false), "pt", "app")).toBeNull();
      expect(await sdb().academyLearner.findUnique({ where: { id: existingId } })).toMatchObject({ authUserId: null });
      expect(await resolveAccount(migrated, "pt", "app")).toMatchObject({ id: existingId, authUserId: migrated.id, name: "Imported" });
      expect(await resolveAccount(user(linkedEmail), "en", "app")).toBeNull();
      expect(await resolveAccount({ ...migrated, email: `changed-${linkedEmail}` }, "pt", "academy")).toMatchObject({ id: existingId });
      expect(await resolveAccount(newUser, "pt", "academy")).toMatchObject({ email: newUser.email, locale: "es", src: "academy" });
      expect(await resolveAccount(user(`unverified-${linkedEmail}`, false), "en", "app")).toBeNull();
    } finally {
      await sdb().academyLearner.deleteMany({ where: { OR: [{ id: existingId }, { authUserId: newUser.id }] } });
    }
  });

  it("records later verification for a prelinked migrated address", async () => {
    const id = `local-${randomUUID()}`;
    const email = `${id}@example.test`;
    const user: User = { id: randomUUID(), email, app_metadata: {}, user_metadata: {}, aud: "authenticated", created_at: new Date().toISOString() };
    const confirmed = new Date();
    try {
      await sdb().academyLearner.create({ data: { id, name: "Imported", email, authUserId: user.id } });
      expect(await resolveAccount(user, "en", "app")).toBeNull();
      expect(await resolveAccount({ ...user, email: `new-${email}`, email_confirmed_at: confirmed.toISOString() }, "en", "app")).toMatchObject({ emailVerifiedAt: null });
      expect(await resolveAccount({ ...user, email_confirmed_at: confirmed.toISOString() }, "en", "app")).toMatchObject({ id, emailVerifiedAt: confirmed });
    } finally {
      await sdb().academyLearner.deleteMany({ where: { id } });
    }
  });

  it.skipIf(process.env.SOJI_LOCAL_STORAGE_TEST !== "1")("stores an encrypted CV, exports it, retries cleanup and erases both file and metadata", async () => {
    const accountId = `local-${randomUUID()}`;
    const bytes = Buffer.from("Private synthetic PDF bytes");
    const bucket = supabaseAdmin().storage.from("cv-files");
    try {
      await sdb().academyLearner.create({ data: { id: accountId, email: `${accountId}@example.test`, name: "Fixture" } });
      const saved = await putCv(accountId, bytes, "pdf", "cv.pdf");
      expect(saved.fileData).toBeNull();
      const row = await sdb().proCvFile.findUniqueOrThrow({ where: { accountId } });
      expect(row).toMatchObject({ encVersion: 1, fileSize: bytes.length, sha256: expect.stringMatching(/^[a-f0-9]{64}$/) });
      const path = row.storagePath!;
      const raw = await bucket.download(path);
      expect(raw.error).toBeNull();
      const boxed = Buffer.from(await raw.data!.arrayBuffer());
      expect(boxed.length).toBe(bytes.length + 29);
      expect(boxed.includes(bytes)).toBe(false);
      expect(await getCv(accountId, row.id)).toMatchObject({ fileData: bytes });
      expect(await getCv(accountId, "wrong-file")).toBeNull();
      expect((await exportAccount(accountId)).cvFile?.base64).toBe(bytes.toString("base64"));

      const next = await putCv(accountId, Buffer.from("Replacement"), "docx", "new.docx");
      expect(next.id).toBe(row.id);
      expect((await bucket.download(path)).error).not.toBeNull();
      const replacement = await sdb().proCvFile.findUniqueOrThrow({ where: { accountId } });
      const mutation = vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("Fixture storage offline"));
      try {
        await deleteAccountData(accountId);
      } finally {
        mutation.mockRestore();
      }
      expect(await getCv(accountId)).toBeNull();
      expect(await sdb().proCvFile.count({ where: { accountId } })).toBe(0);
      const queued = await sdb().appDataCleanup.findFirstOrThrow({ where: { value: replacement.storagePath! } });
      await sdb().appDataCleanup.update({ where: { id: queued.id }, data: { readyAt: new Date(0) } });
      expect(await drainDataCleanup([queued.id])).toEqual({ removed: 1, pending: 0 });
      expect((await bucket.download(replacement.storagePath!)).error).not.toBeNull();
    } finally {
      const paths = (await bucket.list(accountId)).data?.map((entry) => `${accountId}/${entry.name}`) ?? [];
      if (paths.length) await bucket.remove(paths);
      await sdb().appDataCleanup.deleteMany({ where: { value: { startsWith: `${accountId}/` } } });
      await sdb().academyLearner.deleteMany({ where: { id: accountId } });
    }
  });

  it("allows only one concurrent runner to reclaim an expired interview lease", async () => {
    const id = `runner-${randomUUID()}`;
    const key = "local-interview-runner-test";
    vi.stubEnv("APP_AGENT_API_KEY", key);
    vi.stubEnv("APP_AGENT_ALLOWED_IPS", "");
    const request = () => new Request("http://127.0.0.1/api/app/agent/interview/claim", {
      method: "POST", headers: { Authorization: `Bearer ${key}` }, body: JSON.stringify({ limit: 1 }),
    });
    try {
      await sdb().academyLearner.create({ data: { id, email: `${id}@example.test`, name: "Fixture" } });
      await sdb().interviewSim.create({
        data: { id, accountId: id, jobTitle: "Local fixture", locale: "en", questions: ["What did you do?"], answers: ["Example"], status: "CLAIMED", leaseUntil: new Date(0) },
      });
      const replies = await Promise.all([claimInterview(request()), claimInterview(request())]);
      expect(replies.map((r) => r.status)).toEqual([200, 200]);
      const items = (await Promise.all(replies.map((r) => r.json()))).flatMap((r) => r.items);
      expect(items.map((item) => item.id)).toEqual([id]);
      expect(await sdb().interviewSim.findUnique({ where: { id } })).toMatchObject({ status: "CLAIMED", attempts: 1 });
    } finally {
      await sdb().academyLearner.deleteMany({ where: { id } });
    }
  });

  it("writes and exports account data in PostgreSQL and prevents orphaned rows", async () => {
    const id = `app-${randomUUID()}`;
    try {
      const course = await getCourse("pt");
      expect(course[0]).toMatchObject({ slug: "pg-fixture", title: "Catálogo Postgres" });
      await appDb().academyLearner.create({ data: { id, email: `${id}@example.test`, name: "Fixture", emailPrefs: appDbNull() } });
      await appDb().cancelReason.create({ data: { accountId: id, reason: "OTHER", text: "PostgreSQL only" } });
      expect((await exportAccount(id)).cancelReasons).toMatchObject([{ text: "PostgreSQL only" }]);
      expect(await prisma.academyLearner.findUnique({ where: { id } })).toBeNull();
      await expect(appDb().cancelReason.create({ data: { accountId: "no-matching-account", reason: "OTHER" } })).rejects.toMatchObject({ code: "P2003" });
    } finally {
      await sdb().academyLearner.deleteMany({ where: { id } });
    }
  });

  it("hands out distinct founder places with the PostgreSQL transaction lock", async () => {
    const prefix = randomUUID();
    const secrets = Array.from({ length: 20 }, () => newSecret());
    try {
      await sdb().proWaitlist.createMany({ data: secrets.map((secret, index) => ({ email: `${prefix}-${index}@example.test`, locale: "pt", tokenHash: hashToken(secret), tokenAt: new Date(), consentAt: new Date() })) });
      const results = await Promise.all(secrets.map((secret) => confirmToken(secret)));
      expect(results.every((r) => r.state === "confirmed")).toBe(true);
      expect(results.flatMap((r) => r.state === "confirmed" && r.seat ? [r.seat] : []).sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    } finally {
      await sdb().proWaitlist.deleteMany({ where: { email: { startsWith: prefix } } });
    }
  });

  it("public launch: a founder who signs up with the list e-mail (any case) gets the group price, a stranger does not", async () => {
    const prefix = randomUUID();
    const email = `${prefix}-founder@example.test`;
    const signUp = (address: string): User => ({
      id: randomUUID(), email: address, email_confirmed_at: new Date().toISOString(),
      app_metadata: {}, user_metadata: { name: "Founder fixture", locale: "pt" }, aud: "authenticated", created_at: new Date().toISOString(),
    });
    const founderUser = signUp(email.toUpperCase());
    const strangerUser = signUp(`${prefix}-stranger@example.test`);
    try {
      await sdb().proWaitlist.create({ data: { email, locale: "pt", tokenHash: hashToken(newSecret()), tokenAt: new Date(), consentAt: new Date("2026-11-20T10:00:00Z"), confirmedAt: new Date("2026-11-20T10:05:00Z"), wave: 2, seat: 40 } });
      const founder = await resolveAccount(founderUser, "pt", "app");
      const stranger = await resolveAccount(strangerUser, "pt", "app");
      expect(founder?.email.toLowerCase()).toBe(email);
      expect(await groupPriceFor(founder!, new Date(), false)).toMatchObject({ wave: 2, forfeited: false, price: { month: 2400, year: 24000 } });
      expect(await groupPriceFor(stranger!, new Date(), false)).toMatchObject({ wave: null, price: { month: 2900 } });
    } finally {
      await sdb().academyLearner.deleteMany({ where: { authUserId: { in: [founderUser.id, strangerUser.id] } } });
      await sdb().proWaitlist.deleteMany({ where: { email: { startsWith: prefix } } });
    }
  });

  it("public launch: an expired founder link can be renewed once (consent date kept, parallel clicks send one e-mail); a valid link or a new e-mail does not", async () => {
    const prefix = randomUUID();
    const listed = `${prefix}-pending@example.test`;
    const stranger = `${prefix}-new@example.test`;
    const oldSecret = newSecret();
    const consentAt = new Date("2026-12-01T10:00:00Z");
    const oldTokenAt = new Date("2026-12-02T10:00:00Z");
    vi.stubEnv("MAIL_TRANSPORT", "json"); // no SMTP: nodemailer's JSON transport
    try {
      await sdb().proWaitlist.create({ data: { email: listed, locale: "pt", tokenHash: hashToken(oldSecret), tokenAt: oldTokenAt, consentAt } });
      expect(await viewToken(oldSecret)).toEqual({ state: "expired" });
      expect(await resendConfirmation(oldSecret)).toBe("sent");
      const renewed = await sdb().proWaitlist.findUniqueOrThrow({ where: { email: listed } });
      expect(renewed.tokenHash).not.toBe(hashToken(oldSecret));
      expect(renewed.tokenAt.getTime()).toBeGreaterThan(oldTokenAt.getTime());
      expect(renewed.consentAt.toISOString()).toBe(consentAt.toISOString());
      expect(renewed.mailedAt).not.toBeNull();
      expect(renewed.confirmedAt).toBeNull();
      expect(await viewToken(oldSecret)).toEqual({ state: "invalid" }); // the old link is replaced
      expect(await resendConfirmation(oldSecret)).toBe("invalid");

      // A still-valid link does not renew (only expired ones do).
      const validSecret = newSecret();
      await sdb().proWaitlist.create({ data: { email: `${prefix}-valid@example.test`, locale: "en", tokenHash: hashToken(validSecret), tokenAt: new Date(), consentAt } });
      expect(await resendConfirmation(validSecret)).toBe("valid");

      // Five parallel clicks with the same expired link: one swap, one e-mail.
      const raceSecret = newSecret();
      await sdb().proWaitlist.create({ data: { email: `${prefix}-race@example.test`, locale: "en", tokenHash: hashToken(raceSecret), tokenAt: oldTokenAt, consentAt } });
      const results = await Promise.all(Array.from({ length: 5 }, () => resendConfirmation(raceSecret)));
      expect(results.filter((r) => r === "sent")).toHaveLength(1);
      expect(results.filter((r) => r !== "sent").every((r) => r === "invalid")).toBe(true);

      expect(await joinWaitlist({ email: stranger, locale: "en", source: "hero", existingOnly: true })).toEqual({ mailed: false, found: false });
      expect(await sdb().proWaitlist.findUnique({ where: { email: stranger } })).toBeNull();
      const again = await joinWaitlist({ email: listed, locale: "pt", source: "hero", existingOnly: true });
      expect(again).toEqual({ mailed: true, found: true });
      expect((await sdb().proWaitlist.findUniqueOrThrow({ where: { email: listed } })).consentAt.toISOString()).toBe(consentAt.toISOString());
    } finally {
      vi.unstubAllEnvs();
      vi.stubEnv("APP_DB", "supabase");
      await sdb().proWaitlist.deleteMany({ where: { email: { startsWith: prefix } } });
    }
  });

  it("rolls back the ledger on failure and applies a signed app checkout only once", async () => {
    const id = `stripe-${randomUUID()}`;
    const eventId = `evt_${id}`;
    const ref = randomUUID();
    const sub = `sub_${id}`;
    const cs = `cs_test_${id}`;
    const secret = "whsec_postgres_fixture";
    const stripe = new Stripe("sk_test_fixture");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
    mocks.event.mockImplementation((body, signature, key) => stripe.webhooks.constructEvent(body, signature, key));
    const metadata = { kind: "app", accountId: id, checkoutRef: ref, founderSeatId: "none" };
    mocks.subscription.mockResolvedValue({ id: sub, status: "active", customer: `cus_${id}`, metadata, items: { data: [] } });
    const payload = JSON.stringify({ id: eventId, livemode: false, type: "checkout.session.completed", data: { object: {
      id: cs, mode: "subscription", status: "complete", payment_status: "paid", metadata, subscription: sub, client_reference_id: id,
    } } });
    const request = () => new Request("http://localhost/api/webhooks/stripe", { method: "POST", body: payload, headers: {
      "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret }),
    } });
    try {
      await sdb().academyLearner.create({ data: { id, email: `${id}@example.test`, name: "Fixture", plan: "TRIAL", checkoutRef: ref, checkoutSessionId: cs } });
      await expect(recordPostgresStripeEvent({ id: eventId, type: "fixture" }, async () => {
        await appDb().academyLearner.update({ where: { id }, data: { plan: "ACTIVE" } });
        throw new Error("fixture rollback");
      })).rejects.toThrow("fixture rollback");
      expect(await sdb().stripeEventApp.findUnique({ where: { id: eventId } })).toBeNull();
      expect((await sdb().academyLearner.findUnique({ where: { id } }))?.plan).toBe("TRIAL");

      expect((await webhook(request())).status).toBe(200);
      await expect((await webhook(request())).json()).resolves.toMatchObject({ duplicate: true });
      expect((await sdb().academyLearner.findUnique({ where: { id } }))?.plan).toBe("ACTIVE");
      expect(await sdb().subEvent.count({ where: { accountId: id, type: "SUBSCRIBED" } })).toBe(1);
      expect(await prisma.stripeEvent.findUnique({ where: { id: eventId } })).toBeNull();
    } finally {
      await sdb().stripeEventApp.deleteMany({ where: { id: eventId } });
      await sdb().subEvent.deleteMany({ where: { accountId: id } });
      await sdb().academyLearner.deleteMany({ where: { id } });
    }
  });

  it("replays an Academy voucher write across databases without replaying the paid event", async () => {
    const id = `academy-${randomUUID()}`;
    const eventId = `evt_${id}`;
    const cs = `cs_test_${id}`;
    const email = `${id}@example.test`;
    const secret = "whsec_academy_fixture";
    const stripe = new Stripe("sk_test_fixture");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
    mocks.event.mockImplementation((body, signature, key) => stripe.webhooks.constructEvent(body, signature, key));
    const metadata = { kind: "academy", learnerId: id };
    const payload = JSON.stringify({ id: eventId, livemode: false, type: "checkout.session.completed", data: { object: {
      id: cs, mode: "payment", status: "complete", payment_status: "paid", metadata, client_reference_id: id, amount_total: 2900,
    } } });
    const request = () => new Request("http://localhost/api/webhooks/stripe", { method: "POST", body: payload, headers: {
      "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret }),
    } });
    try {
      await sdb().academyLearner.create({ data: { id, email, name: "Fixture" } });
      expect((await webhook(request())).status).toBe(500); // MySQL voucher depends on its local legacy account id.
      expect((await sdb().academyLearner.findUnique({ where: { id } }))?.paidAt).toBeInstanceOf(Date);
      expect(await sdb().stripeEventApp.count({ where: { id: eventId } })).toBe(1);
      await prisma.academyLearner.create({ data: { id, email, name: "Fixture" } });
      await expect((await webhook(request())).json()).resolves.toMatchObject({ duplicate: true });
      await expect((await webhook(request())).json()).resolves.toMatchObject({ duplicate: true });
      expect(await prisma.cvVoucher.count({ where: { learnerId: id } })).toBe(1);
      expect((await prisma.academyLearner.findUnique({ where: { id } }))?.paidAt).toBeNull();
      expect(await prisma.stripeEvent.findUnique({ where: { id: eventId } })).toBeNull();
    } finally {
      await sdb().stripeEventApp.deleteMany({ where: { id: eventId } });
      await sdb().academyLearner.deleteMany({ where: { id } });
      await prisma.cvVoucher.deleteMany({ where: { learnerId: id } });
      await prisma.academyLearner.deleteMany({ where: { id } });
    }
  });
});
