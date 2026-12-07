import { describe, expect, it } from "vitest";
import {
  CELEBRATION_KINDS,
  CONFETTI_PIECES,
  alreadyCelebrated,
  celebrationKey,
  celebrationMessage,
  confettiPieces,
  isCelebrationKind,
} from "./celebrations";
import { readUiTips, withCelebrated } from "./ui-tips";

describe("APP-535 celebrations", () => {
  it("allowlists the kinds", () => {
    expect(CELEBRATION_KINDS).toEqual(["offer", "goal", "first-application", "week-goal", "first-payment"]);
    expect(isCelebrationKind("offer")).toBe(true);
    expect(isCelebrationKind("party")).toBe(false);
    expect(isCelebrationKind({ toString: () => "offer" })).toBe(false);
  });

  it("builds one key per application, per month and once for the first application", () => {
    expect(celebrationKey("offer", "cmabc12345xyz")).toBe("offer:cmabc12345xyz");
    expect(celebrationKey("offer", "../x")).toBeNull();
    expect(celebrationKey("offer", null)).toBeNull();
    expect(celebrationKey("goal", "2026-11")).toBe("goal:2026-11");
    expect(celebrationKey("goal", "2026-13")).toBeNull();
    expect(celebrationKey("goal", "nov")).toBeNull();
    expect(celebrationKey("first-application")).toBe("first-application");
    expect(celebrationKey("week-goal", "2026-11-30")).toBe("week:2026-11-30");
    expect(celebrationKey("week-goal", "2026-11")).toBeNull();
    expect(celebrationKey("week-goal", null)).toBeNull();
    expect(celebrationKey("first-payment")).toBe("first-payment");
    expect(celebrationKey("first-payment", "ignored")).toBe("first-payment");
    expect(celebrationKey("first-application", "anything")).toBe("first-application");
  });

  it("dedupes by key: same month repeats, next month celebrates again, each offer once", () => {
    let t = readUiTips(null);
    const nov = celebrationKey("goal", "2026-11")!;
    expect(alreadyCelebrated(t.celebrated, nov)).toBe(false);
    t = withCelebrated(t, nov);
    expect(alreadyCelebrated(t.celebrated, nov)).toBe(true);
    expect(alreadyCelebrated(t.celebrated, celebrationKey("goal", "2026-12")!)).toBe(false);
    t = withCelebrated(t, celebrationKey("offer", "cmaaaaaaaa1")!);
    expect(alreadyCelebrated(t.celebrated, "offer:cmaaaaaaaa1")).toBe(true);
    expect(alreadyCelebrated(t.celebrated, "offer:cmbbbbbbbb2")).toBe(false);
    // stored keys survive a JSON round trip and stay valid for the uiTips reader
    expect(readUiTips(JSON.stringify(t)).celebrated).toEqual([nov, "offer:cmaaaaaaaa1"]);
  });

  it("writes the ticket messages from server facts (first name only)", () => {
    expect(celebrationMessage({ kind: "offer", name: "Ana Teste da Silva", company: "Mercor", month: null }, "pt")).toBe("Oferta da Mercor! Parabéns, Ana.");
    expect(celebrationMessage({ kind: "offer", name: "", company: "Mercor", month: null }, "pt")).toBe("Oferta da Mercor! Parabéns.");
    expect(celebrationMessage({ kind: "offer", name: "Ana", company: null, month: null }, "pt")).toBe("Uma oferta! Parabéns, Ana.");
    expect(celebrationMessage({ kind: "goal", name: "Ana", company: null, month: "2026-11" }, "pt")).toBe("Meta de novembro atingida!");
    expect(celebrationMessage({ kind: "goal", name: "Ana", company: null, month: "2026-11" }, "en")).toBe("November goal reached!");
    expect(celebrationMessage({ kind: "goal", name: "Ana", company: null, month: "2026-11" }, "es")).toBe("¡Meta de noviembre alcanzada!");
    expect(celebrationMessage({ kind: "first-application", name: null, company: null, month: null }, "pt")).toBe("Primeira candidatura registada. Bom começo.");
    expect(celebrationMessage({ kind: "week-goal", name: null, company: null, month: null }, "pt")).toBe("Objetivo da semana cumprido. Bom trabalho.");
    expect(celebrationMessage({ kind: "week-goal", name: null, company: null, month: null }, "en")).toBe("Weekly goal reached. Nice work.");
    expect(celebrationMessage({ kind: "first-payment", name: null, company: null, month: null }, "pt")).toBe("Primeiro pagamento registado. Parabéns!");
    expect(celebrationMessage({ kind: "first-payment", name: null, company: null, month: null }, "es")).toBe("Primer pago registrado. ¡Enhorabuena!");
    expect(celebrationMessage({ kind: "offer", name: "Ana", company: "Outlier", month: null }, "en")).toBe("An offer from Outlier! Congratulations, Ana.");
  });

  it("lays out 36 deterministic pieces in the five tones", () => {
    const a = confettiPieces(42);
    expect(a).toHaveLength(CONFETTI_PIECES);
    expect(confettiPieces(42)).toEqual(a);
    expect(new Set(a.map((p) => p.tone))).toEqual(new Set(["brand", "brand-2", "success", "warn", "neutral"]));
    for (const p of a) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(100);
      expect(p.delay).toBeLessThanOrEqual(180);
    }
  });
});

describe("APP-535 QA M4 · uiTips cap", () => {
  it("keeps every tip seen and prunes the oldest celebrated keys first (200 in all)", () => {
    let t = withCelebrated(readUiTips({ seen: ["cmdk", "compare-jobs", "status-menu"], celebrated: [] }), "goal:2020-01");
    for (let i = 0; i < 250; i++) t = withCelebrated(t, `offer:cmx${String(i).padStart(8, "0")}`);
    expect(t.seen).toEqual(["cmdk", "compare-jobs", "status-menu"]);
    expect(t.seen.length + t.celebrated.length).toBe(200);
    expect(t.celebrated).not.toContain("goal:2020-01");
    expect(t.celebrated.at(-1)).toBe("offer:cmx00000249");
    // reading stored data applies the same cap
    const big = { seen: ["cmdk"], celebrated: Array.from({ length: 260 }, (_, i) => `goal:${2000 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`) };
    const r = readUiTips(big);
    expect(r.seen).toEqual(["cmdk"]);
    expect(r.celebrated).toHaveLength(199);
  });

  it("plays each kind as Pedro decided (05/12): small burst, badge without confetti", async () => {
    const { CELEBRATION_STYLE, CONFETTI_SMALL_PIECES, CONFETTI_PIECES } = await import("./celebrations");
    expect(CELEBRATION_STYLE).toEqual({ offer: "confetti", goal: "confetti", "first-application": "small", "week-goal": "badge", "first-payment": "confetti" });
    expect(CONFETTI_SMALL_PIECES).toBeLessThan(CONFETTI_PIECES);
  });
});
