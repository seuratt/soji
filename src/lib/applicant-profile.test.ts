import { describe, expect, it } from "vitest";
import { emailState, newsletterState } from "./applicant-profile";

describe("emailState", () => {
  it("sent wins", () => {
    expect(emailState({ autoEmail: true, emailSentAt: new Date(), emailSkipReason: "x" })).toBe("sent");
  });
  it("skipped, pending, off", () => {
    expect(emailState({ autoEmail: true, emailSentAt: null, emailSkipReason: "optout" })).toBe("skipped");
    expect(emailState({ autoEmail: true, emailSentAt: null, emailSkipReason: null })).toBe("pending");
    expect(emailState({ autoEmail: false, emailSentAt: null, emailSkipReason: null })).toBe("off");
  });
});

describe("newsletterState", () => {
  it("maps", () => {
    expect(newsletterState(undefined)).toBe("none");
    expect(newsletterState({ unsubscribedAt: null })).toBe("active");
    expect(newsletterState({ unsubscribedAt: new Date() })).toBe("unsubscribed");
  });
});
