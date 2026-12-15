import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const created: string[] = [];
const attempts: string[] = [];
const failing = new Map<string, string>(); // user -> error message
vi.mock("nodemailer", () => ({
  default: {
    createTransport: (o: { auth?: { user: string } }) => {
      const user = o.auth?.user;
      if (user) created.push(user);
      return {
        sendMail: async () => {
          if (user) attempts.push(user);
          const msg = user ? failing.get(user) : undefined;
          if (msg) throw new Error(msg);
          return {};
        },
      };
    },
  },
}));

const ENV_KEYS = ["SMTP_HOST", "SMTP_PORT", ...Array.from({ length: 12 }, (_, i) => [`SMTP_USER${i ? `_${i + 1}` : ""}`, `SMTP_PASS${i ? `_${i + 1}` : ""}`]).flat()];
const saved: Record<string, string | undefined> = {};

describe("mailbox order", () => {
  beforeEach(() => {
    created.length = 0;
    attempts.length = 0;
    failing.clear();
    vi.resetModules();
    for (const k of ENV_KEYS) { saved[k] = process.env[k]; delete process.env[k]; }
    process.env.SMTP_HOST = "smtp.example.test";
    process.env.SMTP_PORT = "465";
  });
  afterEach(() => { for (const k of ENV_KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } });

  it("puts pedro.serra first and info second, whatever the env order, and keeps the others after them", async () => {
    const users = ["hello@sojistudio.com", "info@sojistudio.com", "jobs@sojistudio.com", "pedro.serra@sojistudio.com", "careers@sojistudio.com"];
    users.forEach((u, i) => { process.env[`SMTP_USER${i ? `_${i + 1}` : ""}`] = u; process.env[`SMTP_PASS${i ? `_${i + 1}` : ""}`] = "x"; });
    const { sendMailStrict } = await import("./mailer");
    await sendMailStrict({ to: "a@b.test", subject: "s", html: "h", text: "t" });
    expect(created.slice(0, 2)).toEqual(["pedro.serra@sojistudio.com", "info@sojistudio.com"]);
    expect(created.slice(2).sort()).toEqual(["careers@sojistudio.com", "hello@sojistudio.com", "jobs@sojistudio.com"]);
  });

  it("ignores a mailbox without a password and counts the rest", async () => {
    process.env.SMTP_USER = "info@sojistudio.com"; process.env.SMTP_PASS = "x";
    process.env.SMTP_USER_2 = "jobs@sojistudio.com";
    const { mailboxCount } = await import("./mailer");
    expect(mailboxCount()).toBe(1);
  });

  const mail = { to: "a@b.test", subject: "s", html: "h", text: "t" };
  const setup = (users: string[]) => users.forEach((u, i) => { process.env[`SMTP_USER${i ? `_${i + 1}` : ""}`] = u; process.env[`SMTP_PASS${i ? `_${i + 1}` : ""}`] = "x"; });

  it("skips a mailbox whose login is refused and sends from the next one", async () => {
    setup(["pedro.serra@sojistudio.com", "info@sojistudio.com"]);
    failing.set("pedro.serra@sojistudio.com", "Invalid login: 535 5.7.8 Error: authentication failed: Too many failed logins");
    const { sendMailStrict } = await import("./mailer");
    await sendMailStrict(mail);
    expect(attempts).toEqual(["pedro.serra@sojistudio.com", "info@sojistudio.com"]);
  });

  it("does not try a refused login again, and stops trying when every login was refused", async () => {
    setup(["pedro.serra@sojistudio.com", "info@sojistudio.com"]);
    failing.set("pedro.serra@sojistudio.com", "535 5.7.8 authentication failed: Temporarily blacklisted IP/Login Tuple");
    failing.set("info@sojistudio.com", "535 5.7.8 authentication failed: Too many failed logins");
    const { sendMailStrict, isMailBlocked } = await import("./mailer");
    const first = await sendMailStrict(mail).catch((e) => e);
    expect(isMailBlocked(first)).toBe(true);
    expect(attempts).toHaveLength(2);
    const second = await sendMailStrict(mail).catch((e) => e);
    expect(isMailBlocked(second)).toBe(true);
    expect(attempts).toHaveLength(2); // no new login attempt
  });

  it("rethrows other errors without trying the next mailbox", async () => {
    setup(["pedro.serra@sojistudio.com", "info@sojistudio.com"]);
    failing.set("pedro.serra@sojistudio.com", "550 mailbox unavailable");
    const { sendMailStrict } = await import("./mailer");
    await expect(sendMailStrict(mail)).rejects.toThrow("550");
    expect(attempts).toEqual(["pedro.serra@sojistudio.com"]);
  });

  it("retries a dropped connection on the same mailbox, then moves to the next one", async () => {
    setup(["pedro.serra@sojistudio.com", "info@sojistudio.com"]);
    failing.set("pedro.serra@sojistudio.com", "Connection closed unexpectedly");
    const { sendMailStrict, configureMailRetry } = await import("./mailer");
    configureMailRetry(0);
    await sendMailStrict(mail);
    expect(attempts).toEqual(["pedro.serra@sojistudio.com", "pedro.serra@sojistudio.com", "info@sojistudio.com"]);
  });

  it("does not block a mailbox after a dropped connection, and reports every mailbox when all drop", async () => {
    setup(["pedro.serra@sojistudio.com", "info@sojistudio.com"]);
    failing.set("pedro.serra@sojistudio.com", "Connection closed unexpectedly");
    failing.set("info@sojistudio.com", "Greeting never received");
    const { sendMailStrict, configureMailRetry } = await import("./mailer");
    configureMailRetry(0);
    const err = await sendMailStrict(mail).catch((e) => e as Error);
    expect(err.message).toMatch(/all 2 of 2 mailbox/);
    expect(attempts).toHaveLength(4);
    failing.clear();
    await sendMailStrict(mail);
    expect(attempts[4]).toBe("pedro.serra@sojistudio.com"); // not skipped afterwards
  });
});

describe("daily capacity (owner 2026-12-15: pedro.serra@ and info@ send 1,000 a day)", () => {
  it("gives the two main mailboxes the bigger limit and the rest the old one", async () => {
    const { dailyLimitFor } = await import("./mailer");
    const env = {} as NodeJS.ProcessEnv;
    expect(dailyLimitFor("pedro.serra@sojistudio.com", env)).toBe(950);
    expect(dailyLimitFor("INFO@sojistudio.com", env)).toBe(950);
    expect(dailyLimitFor("jobs@sojistudio.com", env)).toBe(95);
    expect(dailyLimitFor("info@sojistudio.com", { SMTP_DAILY_PRIORITY_MAILBOX: "500" } as unknown as NodeJS.ProcessEnv)).toBe(500);
  });
});
