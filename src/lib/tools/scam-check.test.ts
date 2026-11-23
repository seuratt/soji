import { describe, expect, it } from "vitest";
import { checkOffer } from "./scam-check";

const ids = (t: string) => checkOffer(t).signals.map((s) => s.id);

describe("suspicious-offer checker", () => {
  it("flags the classic task scam (IC3): crypto deposit to unlock earnings, optimization tasks, Telegram", () => {
    const r = checkOffer(
      "Hi! We found your resume. Earn $300 per day optimizing products. Contact our mentor on Telegram t.me/hr_team. Deposit USDT to unlock your commission.",
    );
    expect(r.level).toBe("high");
    expect(ids("Earn $300 per day optimizing products, deposit USDT to unlock your commission")).toEqual(expect.arrayContaining(["crypto", "deposit_unlock", "task_scam", "too_good"]));
    expect(r.signals.map((s) => s.id)).toEqual(expect.arrayContaining(["unsolicited", "chat_app"]));
  });

  it("flags fees, fake checks and requests for codes in PT and ES", () => {
    expect(ids("Para começar tens de pagar a taxa de inscrição de 50 €.")).toContain("pay_fee");
    expect(ids("Vamos enviar-te um cheque para comprares o equipamento.")).toContain("fake_check");
    expect(ids("Envía el código de verificación que te llegó por SMS.")).toContain("sensitive_data");
    expect(ids("Has sido seleccionada, responde hoy mismo.")).toEqual(expect.arrayContaining(["unsolicited", "urgency"]));
  });

  it("spots look-alike platform domains but not the official ones", () => {
    expect(ids("Apply at https://mercor-careers.com/apply")).toContain("lookalike");
    expect(ids("Apply at https://work.mercor.com/jobs/123 or https://outlier.ai")).not.toContain("lookalike");
    expect(ids("Visit micro1-hiring.net now")).toContain("lookalike");
    expect(ids("We work at scale with large teams, see example.com")).not.toContain("lookalike");
  });

  it("flags recruiter mail on a free address and short links", () => {
    expect(ids("Write to recruiter.mercor@gmail.com or bit.ly/abc123")).toEqual(expect.arrayContaining(["free_email", "short_link"]));
  });

  it("a normal ad with nothing suspicious has no signals and is never called safe", () => {
    const r = checkOffer("Mercor is hiring evaluators for spreadsheet QA. Paid hourly, weekly payouts via Stripe or Wise. Apply on mercor.com.");
    expect(r).toEqual({ level: "none", signals: [] });
  });

  it("one medium sign alone is 'low'; two medium signs are 'high'", () => {
    expect(checkOffer("Let's continue on WhatsApp.").level).toBe("low");
    expect(checkOffer("We found your CV. Let's continue on WhatsApp.").level).toBe("high");
  });
});
