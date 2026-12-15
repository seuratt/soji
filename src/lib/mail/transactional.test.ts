import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: { emailLog: { create: vi.fn(async () => ({})) } } }));

import { prisma } from "@/lib/prisma";
import { providerFromEnv, sendTransactional } from "./transactional";
import { renderAppEmail } from "./layout";

const msg = { to: "ana@example.test", subject: "Hi", html: "<p>Hi</p>", text: "Hi", tag: "trial_start", locale: "pt" };
const env = (o: Record<string, string>) => ({ NODE_ENV: "production", ...o }) as unknown as NodeJS.ProcessEnv;

afterEach(() => {
  vi.mocked(globalThis.fetch).mockRestore?.();
  vi.mocked(prisma.emailLog.create).mockClear();
});

describe("providerFromEnv", () => {
  it("needs both the provider name and its key", () => {
    expect(providerFromEnv(env({ TRANSACTIONAL_PROVIDER: "brevo", BREVO_API_KEY: "k" }))).toBe("brevo");
    expect(providerFromEnv(env({ TRANSACTIONAL_PROVIDER: "resend", RESEND_API_KEY: "k" }))).toBe("resend");
    expect(providerFromEnv(env({ TRANSACTIONAL_PROVIDER: "brevo" }))).toBe("none");
  });
  it("outside production falls back to the dev outbox, never to SMTP", () => {
    expect(providerFromEnv({ NODE_ENV: "development" } as unknown as unknown as NodeJS.ProcessEnv)).toBe("dev");
  });
});

describe("sendTransactional", () => {
  it("sends through Brevo and logs SENT", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ messageId: "m1" }), { status: 201 }));
    const r = await sendTransactional(msg, env({ TRANSACTIONAL_PROVIDER: "brevo", BREVO_API_KEY: "k", APP_MAIL_FROM: "SOJI <hello@sojistudio.com>" }));
    expect(r).toEqual({ ok: true, provider: "brevo", id: "m1" });
    const body = JSON.parse(String(f.mock.calls[0]![1]!.body));
    expect(body.sender).toEqual({ name: "SOJI", email: "hello@sojistudio.com" });
    expect(vi.mocked(prisma.emailLog.create).mock.calls[0]![0].data).toMatchObject({ kind: "app_trial_start", status: "SENT" });
  });
  it("Brevo without SMTP in production uses the newsletter sender and replies to info@", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ messageId: "m2" }), { status: 201 }));
    const r = await sendTransactional(msg, { NODE_ENV: "production", BREVO_API_KEY: "k" } as unknown as NodeJS.ProcessEnv);
    expect(r).toMatchObject({ ok: true, provider: "brevo" });
    const body = JSON.parse(String(f.mock.calls[0]![1]!.body));
    expect(body.sender).toEqual({ name: "SOJI", email: "pedro.serra@sojistudio.com" });
    expect(body.replyTo).toEqual({ email: "info@sojistudio.com", name: "SOJI" });
  });
  it("a provider error is returned and logged, not thrown", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("no", { status: 401 }));
    const r = await sendTransactional(msg, env({ TRANSACTIONAL_PROVIDER: "resend", RESEND_API_KEY: "k", APP_MAIL_FROM: "hello@sojistudio.com" }));
    expect(r.ok).toBe(false);
    expect(r.error).toBe("resend 401");
    expect(vi.mocked(prisma.emailLog.create).mock.calls[0]![0].data).toMatchObject({ status: "FAILED" });
  });
  it("production without a provider fails safely", async () => {
    const r = await sendTransactional(msg, env({}));
    expect(r).toMatchObject({ ok: false, provider: "none" });
  });
});

describe("renderAppEmail", () => {
  it("escapes input and adds the preferences footer in the account language", () => {
    const { html, text } = renderAppEmail({ locale: "pt", heading: "Olá <Ana>", body: "Linha 1\n\nLinha 2", button: { label: "Abrir", href: "https://x.test/a?b=1&c=2" } });
    expect(html).toContain("Olá &lt;Ana&gt;");
    expect(html).toContain("https://x.test/a?b=1&amp;c=2");
    expect(html).toContain("Preferências de e-mail");
    expect(text).toContain("Abrir: https://x.test/a?b=1&c=2");
  });
});

describe("providerFromEnv: SMTP mailboxes by default, Brevo kept for sign-in codes (owner decision 2026-12-15)", () => {
  it("uses the SMTP mailboxes in production even when a Brevo key is set", () => {
    expect(providerFromEnv({ NODE_ENV: "production", SMTP_HOST: "smtp.x", SMTP_USER: "a@x", BREVO_API_KEY: "k" } as unknown as NodeJS.ProcessEnv)).toBe("smtp");
  });
  it("TRANSACTIONAL_PROVIDER=smtp keeps the mailboxes", () => {
    expect(providerFromEnv({ NODE_ENV: "production", SMTP_HOST: "smtp.x", SMTP_USER: "a@x", BREVO_API_KEY: "k", TRANSACTIONAL_PROVIDER: "smtp" } as unknown as NodeJS.ProcessEnv)).toBe("smtp");
  });
  it("uses the SMTP mailboxes in production when there is no Brevo key", () => {
    expect(providerFromEnv({ NODE_ENV: "production", SMTP_HOST: "smtp.x", SMTP_USER: "a@x" } as unknown as NodeJS.ProcessEnv)).toBe("smtp");
  });
  it("an explicit Brevo choice still wins", () => {
    expect(providerFromEnv({ NODE_ENV: "production", SMTP_HOST: "smtp.x", SMTP_USER: "a@x", TRANSACTIONAL_PROVIDER: "brevo", BREVO_API_KEY: "k" } as unknown as NodeJS.ProcessEnv)).toBe("brevo");
  });
  it("falls back to Brevo in production when SMTP is not configured", () => {
    expect(providerFromEnv({ NODE_ENV: "production", BREVO_API_KEY: "k" } as unknown as NodeJS.ProcessEnv)).toBe("brevo");
  });
  it("no SMTP in production: none", () => {
    expect(providerFromEnv({ NODE_ENV: "production" } as unknown as NodeJS.ProcessEnv)).toBe("none");
  });
});
