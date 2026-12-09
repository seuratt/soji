import { describe, expect, it } from "vitest";
import { isPermanentRecipientError } from "./mailer";

const smtpError = (message: string, responseCode?: number, code?: string) =>
  Object.assign(new Error(message), { responseCode, code });

describe("isPermanentRecipientError", () => {
  it("flags a malformed address refused with 504 5.5.2 (e.g. name@gmailcom)", () => {
    expect(isPermanentRecipientError(smtpError("Can't send mail - all recipients were rejected: 504 5.5.2 <ana@gmailcom>: Recipient address rejected: need fully-qualified address", 504, "EENVELOPE"))).toBe(true);
  });
  it("flags an unknown user (550 5.1.1)", () => {
    expect(isPermanentRecipientError(smtpError("550 5.1.1 <x@example.com>: Recipient address rejected: User unknown", 550))).toBe(true);
  });
  it("never flags limits, refused logins or dropped connections", () => {
    expect(isPermanentRecipientError(smtpError("451 4.7.1 Ratelimit exceeded for mailbox", 451))).toBe(false);
    expect(isPermanentRecipientError(smtpError("535 5.7.8 authentication failed", 535, "EAUTH"))).toBe(false);
    expect(isPermanentRecipientError(smtpError("Connection closed unexpectedly", undefined, "ECONNECTION"))).toBe(false);
  });
  it("does not flag a generic server error that says nothing about the recipient", () => {
    expect(isPermanentRecipientError(smtpError("554 5.7.0 Message rejected: spam", 554))).toBe(false);
  });
});
