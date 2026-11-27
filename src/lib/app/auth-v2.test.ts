import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { passwordProblem } from "@/lib/academy/crypto";
import { AUTH_EMAIL_RE, passwordProblemClient, serverErrorField, validateAuth } from "./auth-v2";
import { AUTH_V2_COPY } from "./copy-auth-v2";

const forms = readFileSync(join(process.cwd(), "src/components/app/v2/screens/auth/auth-forms.tsx"), "utf8");
const invite = readFileSync(join(process.cwd(), "src/components/app/v2/screens/auth/invitation-v2.tsx"), "utf8");
const actions = readFileSync(join(process.cwd(), "src/app/actions/app-auth.ts"), "utf8");

describe("APP-534 · client checks mirror the server", () => {
  it("password rule is the same as academy/crypto passwordProblem", () => {
    for (const pw of ["", "short", "aaaaaaaaaa", "abababababab", "abcabcabcabc", "Correct horse 9", "x".repeat(201), "y".repeat(200) + "abc"]) {
      expect(passwordProblemClient(pw)).toBe(passwordProblem(pw));
    }
  });
  it("e-mail pattern is the server's", () => {
    expect(actions).toContain(`const EMAIL_RE = ${AUTH_EMAIL_RE.toString()};`);
  });
  it("login: both filled, e-mail shape; never the new-password rules", () => {
    expect(validateAuth("login", { email: "", password: "" })).toEqual({ email: "required", password: "required" });
    expect(validateAuth("login", { email: "ana", password: "x" })).toEqual({ email: "invalid_email" });
    // QA M3: never stricter than the server for sign-in (it only answers bad_login): any address with an @ goes through.
    expect(validateAuth("login", { email: "a@b", password: "x" })).toEqual({});
    expect(validateAuth("login", { email: "ana@intranet", password: "x" })).toEqual({});
    expect(validateAuth("login", { email: "Ana@Example.com ", password: "old" })).toEqual({});
  });
  it("register: name, e-mail, password rules, terms", () => {
    expect(validateAuth("register", { name: "", email: "", password: "", terms: false })).toEqual({ name: "required", email: "required", password: "required", terms: "consent" });
    expect(validateAuth("register", { name: "A", email: "a@b.pt", password: "aaaaaaaaaa", terms: true })).toEqual({ name: "name_short", password: "too_weak" });
    expect(validateAuth("register", { name: "Ana", email: "a@b.pt", password: "Uma frase longa 7", terms: true })).toEqual({});
  });
  it("forgot / reset / invite", () => {
    expect(validateAuth("forgot", { email: "x" })).toEqual({ email: "invalid_email" });
    expect(validateAuth("reset", { password: "123" })).toEqual({ password: "too_short" });
    expect(validateAuth("invite", { password: "Uma frase longa 7", terms: false })).toEqual({ terms: "consent" });
  });
  it("server codes: field ones are pinned, the rest stay in the summary (bad_login never says which field)", () => {
    expect(serverErrorField("invalid_email")).toBe("email");
    expect(serverErrorField("too_weak")).toBe("password");
    expect(serverErrorField("consent")).toBe("terms");
    for (const c of ["bad_login", "locked", "rate_limited", "exists", "generic", "pilot_intake_paused", undefined]) expect(serverErrorField(c)).toBeNull();
  });
});

describe("APP-534 QA M1 · reset link checked on load (read-only)", () => {
  it("same conditions as appReset", async () => {
    const { resetTokenUsableRow } = await import("./reset-token");
    const ok = { purpose: "reset_password", usedAt: null, expiresAt: new Date(Date.now() + 60_000), learner: { deletedAt: null } };
    expect(resetTokenUsableRow(ok)).toBe(true);
    expect(resetTokenUsableRow(null)).toBe(false);
    expect(resetTokenUsableRow({ ...ok, purpose: "verify_email" })).toBe(false);
    expect(resetTokenUsableRow({ ...ok, usedAt: new Date() })).toBe(false);
    expect(resetTokenUsableRow({ ...ok, expiresAt: new Date(Date.now() - 1) })).toBe(false);
    expect(resetTokenUsableRow({ ...ok, learner: { deletedAt: new Date() } })).toBe(false);
  });
  it("never writes", () => {
    const src = readFileSync(join(process.cwd(), "src/lib/app/reset-token.ts"), "utf8");
    expect(src).not.toMatch(/\.(update|create|delete|upsert)(Many)?\(/);
  });
});

describe("APP-534 · summary names each field", () => {
  it("label: message", async () => {
    const { summaryText } = await import("@/components/app/v2/screens/auth/auth-forms");
    expect(summaryText("E-mail", "Preenche este campo.")).toBe("E-mail: Preenche este campo.");
    expect(summaryText(undefined, "Aceita os termos.")).toBe("Aceita os termos.");
  });
});

describe("APP-534 · form attributes", () => {
  it("every field has the right autocomplete", () => {
    expect(forms).toContain('<Input name="email" autoComplete="email"');
    expect(forms).toContain('<PasswordInput v={v} name="password" autoComplete="current-password" />');
    expect((forms.match(/autoComplete="new-password"/g) ?? []).length).toBe(2); // register + reset
    expect(forms).toContain('<Input name="name" autoComplete="name"');
    expect(invite).toContain('autoComplete="new-password"');
    // e-mail fields: e-mail keyboard, no capitalisation or correction
    expect(forms).toContain('type: "email", inputMode: "email", autoCapitalize: "none", autoCorrect: "off", spellCheck: false');
  });
  it("paste is never blocked and nothing filters keys", () => {
    for (const src of [forms, invite]) expect(src).not.toMatch(/\bon(Paste|Copy|Cut|KeyPress|BeforeInput)=/);
  });
  it("the sign-up honeypot is kept (same field as v1)", () => {
    expect(forms).toContain('<input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />');
  });
  it("forms validate on submit and focus the error summary", () => {
    expect((forms.match(/noValidate className/g) ?? []).length).toBe(4);
    // QA M5: focus, not a live region (no double announcement)
    expect(forms).toContain('aria-labelledby={headingId} tabIndex={-1}');
    expect(forms).not.toContain('className="v2-auth-summary" role="alert"');
    expect(forms).toContain("ref.current?.focus()");
  });
  it("no upsell copy on the sign-in pages", () => {
    for (const l of ["en", "pt", "es"] as const) expect(AUTH_V2_COPY[l].registerIntro).not.toMatch(/\bPro\b|grátis|gratis|\bfree\b|€|\$/i);
  });
  it("copy keys match across locales", () => {
    const keys = Object.keys(AUTH_V2_COPY.en).sort();
    expect(Object.keys(AUTH_V2_COPY.pt).sort()).toEqual(keys);
    expect(Object.keys(AUTH_V2_COPY.es).sort()).toEqual(keys);
  });
});
