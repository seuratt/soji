import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { codeLanding, isOtp, nameFromEmail, normalizeOtp, OTP_RESEND_SECONDS, resendLeft, swapAppLocale } from "./auth-otp";
import { AUTH_V2_COPY } from "./copy-auth-v2";

const read = (p: string) => readFileSync(p, "utf8");
const codeForm = read("src/components/app/v2/screens/auth/code-auth.tsx");
const action = read("src/app/actions/app-auth.ts");
const supa = read("src/lib/app/supabase-auth.ts");

describe("code sign-in · pure parts", () => {
  it("keeps the digits of a typed or pasted code, at most 6", () => {
    expect(normalizeOtp("123 456")).toBe("123456");
    expect(normalizeOtp("123-456-789")).toBe("123456");
    expect(normalizeOtp(" 12a3 ")).toBe("123");
    expect(normalizeOtp(null)).toBe("");
    expect(isOtp("123456")).toBe(true);
    expect(isOtp("12345")).toBe(false);
    expect(isOtp("12345a")).toBe(false);
  });

  it("counts the resend cooldown down, never above it and never below 0", () => {
    const t = 1_000_000;
    expect(resendLeft(null, t)).toBe(0);
    expect(resendLeft(t, t)).toBe(OTP_RESEND_SECONDS);
    expect(resendLeft(t, t + 59_100)).toBe(1);
    expect(resendLeft(t, t + 60_000)).toBe(0);
    expect(resendLeft(t + 5_000, t)).toBe(OTP_RESEND_SECONDS); // server clock ahead of the browser
  });

  it("starts a code-created account with a name from the e-mail", () => {
    expect(nameFromEmail("ana.silva@x.pt")).toBe("Ana Silva");
    expect(nameFromEmail("agent-auth-1@example.test")).toBe("Agent Auth");
    expect(nameFromEmail("j@x.pt")).toBe("j");
    expect(nameFromEmail("12345@x.pt")).toBe("12345");
  });

  it("switches the language of the same App page, keeping the query", () => {
    expect(swapAppLocale("/pt/app/login", "?next=%2Fapp", "es")).toBe("/es/app/login?next=%2Fapp");
    expect(swapAppLocale("/app/register", "?plan=month&ref=ABCD2345", "pt")).toBe("/pt/app/register?plan=month&ref=ABCD2345");
    expect(swapAppLocale("/es/app/login", "", "en")).toBe("/app/login");
    expect(swapAppLocale("/something-else", "", "pt")).toBe("/pt/app");
  });

  it("lands like the e-mail callback: new accounts to the setup, existing ones to next / home", () => {
    const base = { home: "/pt/app", onboarding: "/pt/app/onboarding", prepare: "/pt/app/prepare" };
    expect(codeLanding({ ...base, next: "/pt/app/jobs", isNew: true, entryJobSlug: null, setupDone: false })).toBe("/pt/app/onboarding");
    expect(codeLanding({ ...base, next: null, isNew: true, entryJobSlug: "job-1", setupDone: false })).toBe("/pt/app/prepare");
    expect(codeLanding({ ...base, next: "/pt/app/jobs", isNew: false, entryJobSlug: null, setupDone: true })).toBe("/pt/app/jobs");
    expect(codeLanding({ ...base, next: null, isNew: false, entryJobSlug: null, setupDone: true })).toBe("/pt/app");
    expect(codeLanding({ ...base, next: null, isNew: false, entryJobSlug: null, setupDone: false })).toBe("/pt/app/onboarding");
  });
});

describe("code sign-in · copy", () => {
  it("every locale has the same keys and the same placeholders", () => {
    const keys = Object.keys(AUTH_V2_COPY.en).sort();
    for (const l of ["pt", "es"] as const) expect(Object.keys(AUTH_V2_COPY[l]).sort()).toEqual(keys);
    const holes = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join();
    for (const k of keys as (keyof typeof AUTH_V2_COPY.en)[]) {
      for (const l of ["pt", "es"] as const) expect(holes(AUTH_V2_COPY[l][k]), `${l}.${k}`).toBe(holes(AUTH_V2_COPY.en[k]));
    }
  });
  it("Pedro's words (pt)", () => {
    const pt = AUTH_V2_COPY.pt;
    expect(pt.codeTitle).toBe("Entra na SOJI");
    expect(pt.codeIntro).toBe("Usa o teu e-mail para entrar ou criar conta. Enviamos-te um código.");
    expect(pt.sendCode).toBe("Enviar código");
    expect(pt.usePassword).toBe("Usar palavra-passe");
    expect(pt.termsLine.replace("{terms}", pt.termsWord).replace("{privacy}", pt.privacyWord)).toBe("Ao continuar, aceitas os Termos e declaras ter lido a Política de privacidade.");
    expect(pt.planLine.replace("{price}", "6,90 €")).toBe("Grátis para sempre · Pro desde 6,90 €");
  });
});

describe("code sign-in · wiring", () => {
  it("the code field is a one-time-code, digits keyboard, paste never blocked", () => {
    expect(codeForm).toContain('autoComplete="one-time-code"');
    expect(codeForm).toContain('inputMode="numeric"');
    expect(codeForm).not.toMatch(/\bon(Paste|Copy|Cut|KeyPress|BeforeInput)=/);
    expect(codeForm).toContain('<Input name="email" autoComplete="email" {...emailProps}');
  });
  it("posts the terms notice, keeps the honeypot and the sign-up context (job, plan, src, invite)", () => {
    expect(codeForm).toContain('<input type="hidden" name="terms" value="notice" />');
    expect(codeForm).toContain('<input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />');
    for (const n of ["job", "plan", "src", "next", "locale"]) expect(codeForm).toContain(`name="${n}"`);
    expect(codeForm).toContain("<InviteFields code={refCode} />");
  });
  it("the server refuses a send without the notice, limits sends and checks, and lands through acceptAuthSession", () => {
    expect(action).toContain('if (fd.get("terms") !== "notice") return { error: "consent"');
    expect(action).toMatch(/codeLimit\.check\(ip\)\.ok \|\| !resendLimit\.check\(`\$\{ip\}\|\$\{email\}`\)\.ok/);
    expect(action).toContain("verifyLimit.check(`${ip}|${email}`)");
    expect(action).toContain("recordReferralSignup(account.id, ref");
    expect(action).toContain("await setAppHint();");
    expect(action).toContain("importSavedJobs(account)");
    expect(supa).toContain("signInWithOtp");
    expect(supa).toContain("shouldCreateUser: input.create");
    expect(supa).toContain('verifyOtp({ email, token, type: "email" })');
    expect(supa).toMatch(/const account = await acceptAuthSession\(data\.session, locale, area\);/);
  });
});
