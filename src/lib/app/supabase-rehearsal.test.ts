import { afterEach, expect, it, vi } from "vitest";
import { canonical, requireLocalRehearsal, tablePlan } from "../../../scripts/lib/supabase-rehearsal";

afterEach(() => vi.unstubAllEnvs());

it("covers application models and job mirrors while excluding MySQL credentials and provider tables", () => {
  const plan = tablePlan();
  const names = plan.map((table) => table.target.name);
  expect(new Set(names).size).toBe(81); // Avi agent (2026-12-17): + AviFollow, AviFind, AviSearch, AviPrefs; Password sign-up (2026-12-17): + CvFirstDraft; CV-first (2026-12-16): + GuestOffer; APP-554: + ProGameState, ProGameEvent, ProGameDaily; phase 2: + 5 tables; APP-555 r3: + SubscriptionExtension, SubscriptionLock; APP-559: + AiUsage; Onda B: + JobDetailView
  expect(names).toEqual(expect.arrayContaining(["MatchFeedback", "ProGrant", "BillingState", "ServiceMessage", "FinStatement", "SupportTicket", "SupportEvent", "SupportMessage", "SupportDelivery", "SupportExternalRequest", "AppInvitation", "JobPrep", "ProGameState", "ProGameEvent", "ProGameDaily", "AiUsage"]));
  expect(names).not.toContain("AcademySession");
  expect(names).not.toContain("CvVoucher");
  expect(names).not.toContain("StripeEventApp");
  expect(names.indexOf("AcademyLearner")).toBeLessThan(names.indexOf("ProApplication"));
  expect(names.indexOf("JobMirror")).toBeLessThan(names.indexOf("JobTranslationMirror"));
  expect(names.indexOf("WeeklyMatch")).toBeLessThan(names.indexOf("WeeklyMatchItem"));
  expect(names.indexOf("SupportTicket")).toBeLessThan(names.indexOf("SupportEvent"));
  expect(names.indexOf("SupportEvent")).toBeLessThan(names.indexOf("SupportMessage"));
  expect(names.indexOf("SupportEvent")).toBeLessThan(names.indexOf("SupportDelivery"));
  expect(names.indexOf("AcademyLearner")).toBeLessThan(names.indexOf("AppInvitation"));
  // Supabase-only tables have no MySQL source rows to copy.
  expect(names).not.toContain("AdminAuditOutbox");
  expect(names).not.toContain("LegacyCredential");
  const accountColumns = plan.find((table) => table.target.name === "AcademyLearner")!.columns.map((field) => field.name);
  expect(accountColumns).not.toContain("passwordHash");
  expect(accountColumns).not.toContain("authUserId");
});

it("keeps checksums stable across JSON key order and detects changed values and array order", () => {
  const first = { time: new Date("2026-11-16"), data: { z: 2, a: [true, null, 4] } };
  const second = { data: { a: [true, null, 4], z: 2 }, time: new Date("2026-11-16") };
  expect(JSON.stringify(canonical(first))).toBe(JSON.stringify(canonical(second)));
  expect(canonical(first)).not.toEqual(canonical({ ...second, data: { ...second.data, a: [null, true, 4] } }));
  expect(canonical(Buffer.from("file"))).not.toBe(canonical(Buffer.from("fyle")));
});

it("allows dedicated rehearsal endpoints and rejects regular databases and remote services", () => {
  vi.stubEnv("APP_DB", "supabase");
  vi.stubEnv("DATABASE_URL", "mysql://localhost/soji_migration_source_fixture");
  vi.stubEnv("SUPABASE_DB_URL", "postgresql://localhost/soji_migration_target_fixture");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54321");
  expect(requireLocalRehearsal).not.toThrow();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://remote.supabase.co");
  expect(requireLocalRehearsal).toThrow();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("DATABASE_URL", "mysql://localhost/soji_studio");
  expect(requireLocalRehearsal).toThrow();
  vi.stubEnv("DATABASE_URL", "mysql://localhost/soji_migration_source_fixture");
  vi.stubEnv("SUPABASE_DB_URL", "postgresql://postgres:x@127.0.0.1:55479/postgres");
  expect(requireLocalRehearsal).not.toThrow();
  vi.stubEnv("SUPABASE_DB_URL", "postgresql://postgres:x@db.example.supabase.co:5432/postgres");
  expect(requireLocalRehearsal).toThrow();
});
