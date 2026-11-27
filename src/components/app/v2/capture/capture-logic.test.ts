import { describe, expect, it } from "vitest";
import { addDays, crossedGoal, dateError, errorKey, initialType, lockReason, maxDate, nextMonday, parseAmount, resolveType, type CaptureAccess } from "./capture-logic";
import { comboboxMatches, comboboxStep } from "../ui/combobox";

const access = (o: Partial<CaptureAccess> = {}): CaptureAccess => ({
  plan: { paid: true, readOnly: false },
  can: { finance: true, applications: true, reminders: true },
  applications: { active: 3, limit: null },
  ...o,
});

describe("lockReason", () => {
  it("paid plan: nothing locked", () => {
    for (const t of ["ganho", "horas", "candidatura", "lembrete"] as const) expect(lockReason(t, access())).toBeNull();
  });
  it("free plan: finance and reminders need Pro, applications free under 15", () => {
    const free = access({ plan: { paid: false, readOnly: false }, can: { finance: false, applications: true, reminders: false }, applications: { active: 14, limit: 15 } });
    expect(lockReason("ganho", free)).toBe("pro");
    expect(lockReason("horas", free)).toBe("pro");
    expect(lockReason("lembrete", free)).toBe("pro");
    expect(lockReason("candidatura", free)).toBeNull();
    expect(lockReason("candidatura", { ...free, applications: { active: 15, limit: 15 } })).toBe("limit");
  });
  it("read-only account explains the ended plan", () => {
    const ro = access({ plan: { paid: false, readOnly: true }, can: { finance: false, applications: true, reminders: false } });
    expect(lockReason("ganho", ro)).toBe("readOnly");
  });
  it("no context yet: not locked (the form shows while loading)", () => {
    expect(lockReason("ganho", null)).toBeNull();
  });
});

describe("parseAmount", () => {
  it.each([
    ["450", 450],
    ["450,5", 450.5],
    ["450.50", 450.5],
    ["1 234,56", 1234.56],
    ["1.234,56", 1234.56],
    ["1,234.56", 1234.56],
    ["12,30", 12.3],
    ["1.500", 1500],
  ])("%s → %s", (raw, n) => expect(parseAmount(raw)).toBe(n));
  it.each(["", "0", "-5", "abc", "1,2345", "1e3", "1.50.0"])("%s → null", (raw) => expect(parseAmount(raw)).toBeNull());
  it("reads by locale (APP-526 QA I1)", () => {
    expect(parseAmount("2,000", "en")).toBe(2000);
    expect(parseAmount("12.345", "en")).toBeNull();
    expect(parseAmount("12.345", "pt")).toBe(12345);
  });
});

describe("dates", () => {
  it("addDays crosses months and years", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-12-31", 7)).toBe("2027-01-07");
  });
  it("nextMonday is never the same day", () => {
    expect(nextMonday("2026-11-26")).toBe("2026-11-30"); // Thursday
    expect(nextMonday("2026-11-30")).toBe("2026-12-07"); // Monday → next one
    expect(nextMonday("2026-11-29")).toBe("2026-11-30"); // Sunday
  });
});

describe("crossedGoal", () => {
  it("true only when the save takes the total across the goal", () => {
    expect(crossedGoal({ targetCents: 2000_00, paidCents: 1592_67 }, { targetCents: 2000_00, paidCents: 2003_22 })).toBe(true);
    expect(crossedGoal({ targetCents: 2000_00, paidCents: 1500_00 }, { targetCents: 2000_00, paidCents: 1900_00 })).toBe(false);
    expect(crossedGoal({ targetCents: 2000_00, paidCents: 2100_00 }, { targetCents: 2000_00, paidCents: 2300_00 })).toBe(false);
    expect(crossedGoal(null, { targetCents: 1, paidCents: 2 })).toBe(false);
  });
});

describe("errorKey and initialType", () => {
  it("maps server errors", () => {
    expect(errorKey("free_limit")).toBe("freeLimit");
    expect(errorKey("weird")).toBe("generic");
  });
  it("asked type wins, then the last used, then ganho", () => {
    expect(initialType("horas", "lembrete")).toBe("horas");
    expect(initialType(undefined, "lembrete")).toBe("lembrete");
    expect(initialType(undefined, "nope")).toBe("ganho");
    expect(initialType(undefined, null)).toBe("ganho");
  });
});

describe("Combobox logic", () => {
  const opts = [{ value: "a", label: "Mercor" }, { value: "b", label: "Outlier", description: "Scale" }, { value: "c", label: "Appen", disabled: true }, { value: "d", label: "Ação Íntegra" }];
  it("filters case- and accent-insensitive on label and description", () => {
    expect(comboboxMatches(opts, "merc").map((o) => o.value)).toEqual(["a"]);
    expect(comboboxMatches(opts, "scale").map((o) => o.value)).toEqual(["b"]);
    expect(comboboxMatches(opts, "acao").map((o) => o.value)).toEqual(["d"]);
    expect(comboboxMatches(opts, "").length).toBe(4);
  });
  it("filter={false} keeps the given order and caps at max", () => {
    expect(comboboxMatches(opts, "zzz", { filter: false, max: 2 }).map((o) => o.value)).toEqual(["a", "b"]);
  });
  it("arrow steps skip disabled options and wrap", () => {
    expect(comboboxStep(opts, -1, 1)).toBe(0);
    expect(comboboxStep(opts, 1, 1)).toBe(3); // skips the disabled Appen
    expect(comboboxStep(opts, 3, 1)).toBe(0);
    expect(comboboxStep(opts, 0, -1)).toBe(3);
    expect(comboboxStep([{ disabled: true }], -1, 1)).toBe(-1);
  });
});

describe("resolveType (free plan opens on an allowed type)", () => {
  const free = access({ plan: { paid: false, readOnly: false }, can: { finance: false, applications: true, reminders: false }, applications: { active: 0, limit: 15 } });
  it("N / + on a locked last type → first allowed (Candidatura)", () => {
    expect(resolveType("ganho", false, free)).toBe("candidatura");
    expect(resolveType("lembrete", false, free)).toBe("candidatura");
  });
  it("a type asked by a screen stays, to explain its lock", () => {
    expect(resolveType("horas", true, free)).toBe("horas");
  });
  it("paid plan or unknown context: unchanged", () => {
    expect(resolveType("ganho", false, access())).toBe("ganho");
    expect(resolveType("ganho", false, null)).toBe("ganho");
  });
  it("nothing allowed: unchanged", () => {
    const none = { ...free, applications: { active: 15, limit: 15 } };
    expect(resolveType("ganho", false, none)).toBe("ganho");
  });
});

describe("dateError (mirrors the server, QA F1/R1)", () => {
  const today = "2026-11-26";
  it("paid earnings and hours: not in the future, not older than 10 years", () => {
    expect(dateError("ganho", "2026-11-26", today)).toBeNull();
    expect(dateError("ganho", "2026-11-27", today)).toBe("dateFuturePaid");
    expect(dateError("horas", "2099-01-01", today)).toBe("dateFuture");
    expect(dateError("ganho", "2010-01-01", today)).toBe("dateOld");
    expect(dateError("horas", "", today)).toBe("required");
  });
  it("pending earnings: up to 365 days ahead", () => {
    expect(dateError("ganho", "2026-12-15", today, "PENDING")).toBeNull();
    expect(dateError("ganho", "2027-11-26", today, "PENDING")).toBeNull();
    expect(dateError("ganho", "2027-11-27", today, "PENDING")).toBe("dateTooFar");
  });
  it("reminders: today or later", () => {
    expect(dateError("lembrete", "2026-11-26", today)).toBeNull();
    expect(dateError("lembrete", "2020-01-01", today)).toBe("datePast");
  });
  it("maxDate follows the status", () => {
    expect(maxDate("ganho", today)).toBe(today);
    expect(maxDate("ganho", today, "PENDING")).toBe("2027-11-26");
    expect(maxDate("horas", today)).toBe(today);
    expect(maxDate("lembrete", today)).toBeUndefined();
    expect(addDays("", 3)).toBe("");
  });
  it("server date codes map to their own messages", () => {
    expect(errorKey("date_future_paid")).toBe("dateFuturePaid");
    expect(errorKey("date_too_far")).toBe("dateTooFar");
    expect(errorKey("date_too_old")).toBe("dateOld");
  });
});
