import { afterEach, describe, expect, it, vi } from "vitest";

const sent: Array<Record<string, unknown>> = [];
let failWith: Error | null = null;
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/mailer", () => ({
  sendMailStrict: vi.fn(async (opts: Record<string, unknown>) => {
    if (failWith) throw failWith;
    sent.push(opts);
    return { messageId: "<m1@x>" };
  }),
  isMailBlocked: (err: unknown) => /ratelimit|535/i.test(String((err as Error).message)),
}));

import { newsletterProvider, sendNewsletterMail } from "./newsletter";

const prev = { ...process.env };
afterEach(() => {
  process.env = { ...prev };
  sent.length = 0;
  failWith = null;
});

describe("newsletterProvider (owner decision 2026-12-15)", () => {
  it("uses the Hostinger mailboxes when SMTP is configured", () => {
    expect(newsletterProvider({ SMTP_HOST: "smtp.x", SMTP_USER: "a@x", BREVO_API_KEY: "k" } as unknown as NodeJS.ProcessEnv)).toBe("smtp");
  });
  it("NEWSLETTER_PROVIDER=brevo brings Brevo back", () => {
    expect(newsletterProvider({ SMTP_HOST: "smtp.x", SMTP_USER: "a@x", NEWSLETTER_PROVIDER: "brevo" } as unknown as NodeJS.ProcessEnv)).toBe("brevo");
  });
  it("falls back to Brevo without SMTP", () => {
    expect(newsletterProvider({ BREVO_API_KEY: "k" } as unknown as NodeJS.ProcessEnv)).toBe("brevo");
  });
});

describe("sendNewsletterMail over SMTP", () => {
  const mail = { to: "ana@example.test", subject: "S", html: "<p>h</p>", text: "h", unsubscribe: "https://x.test/u/t", edition: "2026-12-15" };

  it("keeps the one-click unsubscribe, the reply-to and the tags", async () => {
    process.env.SMTP_HOST = "smtp.x";
    process.env.SMTP_USER = "pedro.serra@sojistudio.com";
    const r = await sendNewsletterMail(mail);
    expect(r.messageId).toBe("<m1@x>");
    const headers = sent[0]!.headers as Record<string, string>;
    expect(headers["List-Unsubscribe"]).toContain("https://x.test/u/t");
    expect(headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(headers["Reply-To"]).toContain("info@sojistudio.com");
    expect(headers["X-SOJI-Tag"]).toBe("weekly-digest,digest-2026-12-15");
    expect(sent[0]!.fromName).toBe("SOJI");
  });

  it("a mailbox limit or refused login comes back as status 429 so the send loops stop", async () => {
    process.env.SMTP_HOST = "smtp.x";
    process.env.SMTP_USER = "pedro.serra@sojistudio.com";
    failWith = new Error("451 4.7.1 Ratelimit exceeded");
    await expect(sendNewsletterMail(mail)).rejects.toMatchObject({ status: 429 });
  });
});
