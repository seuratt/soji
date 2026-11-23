import { describe, it, expect } from "vitest";
import { checkPreparation, entrySlug } from "./preparation";
import { fitsConfirmedPreferences } from "./weekly/preferences";
import { statementTotals, pasteRow, sheetMovementColumns } from "./statement";
import { parseCsv } from "./csv-parse";

const rules = {
  residence: ["PT"],
  authorization: null,
  signupCountries: ["PT", "BR"],
  payoutCountries: ["PT", "BR"],
  source: "https://example.test/project",
  checkedAt: "2026-11-20",
  rateOrigin: "listing",
};
const job = {
  company: "Outlier",
  location: "Residents of Portugal",
  remote: true,
  meta: { applicationRules: rules },
  languages: [],
  salaryMin: 10,
  salaryMax: 20,
  salaryCurrency: "EUR",
};
const person = {
  country: "PT",
  workAuth: [{ country: "PT", status: "authorized" }],
  languages: [],
  paymentMethods: [],
};
describe("reviewed first applications", () => {
  it("separates residence, permission and payout", () => {
    expect(checkPreparation(job, person).status).toBe("ok");
    expect(
      checkPreparation(job, { ...person, country: "BR" }).checks.residence,
    ).toBe("no");
    expect(checkPreparation(job, { ...person, country: null }).status).toBe(
      "check",
    );
    expect(checkPreparation({ ...job, meta: {} }, person).checks.payment).toBe(
      "check",
    );
    expect(
      checkPreparation(
        {
          ...job,
          location: "Worldwide",
          meta: {
            applicationRules: {
              ...rules,
              residence: undefined,
              payoutCountries: ["BR"],
            },
          },
        },
        person,
      ).status,
    ).toBe("no");
  });
  it("rejects foreign redirect targets", () =>
    expect(entrySlug("//example.test")).toBe(null));
});
describe("weekly preferences", () => {
  const detail = { ...checkPreparation(job, person), area: "writing" };
  const pref = { currency: "EUR", minRate: 25, excludedArea: null };
  it("keeps the first week intact and applies only confirmed preferences in later weeks", () => {
    expect(fitsConfirmedPreferences(detail, [])).toBe(true);
    expect(fitsConfirmedPreferences(detail, [pref])).toBe(false);
    expect(
      fitsConfirmedPreferences(
        { ...detail, rate: { ...detail.rate, origin: "estimate" } },
        [pref],
      ),
    ).toBe(true);
    expect(fitsConfirmedPreferences({ ...detail, status: "no" }, [])).toBe(
      false,
    );
  });
});
describe("monthly reconciliation", () => {
  const work = [2, 3, 5].map((h) => ({
    minutes: h * 60,
    timeKind: "execution",
  }));
  it("reconciles instalments with the actual work and distinguishes voluntary qualification", () => {
    expect(
      statementTotals(20000, [{ amountCents: 12000 }], work).difference,
    ).toBe(8000);
    const total = statementTotals(
      20000,
      [{ amountCents: 12000 }, { amountCents: 8000 }],
      [...work, { minutes: 120, timeKind: "qualification" }],
    );
    expect(total.difference).toBe(0);
    expect(total.executionRate).toBe(2000);
    expect(total.totalRate).toBeCloseTo(1666.67, 2);
    expect(
      statementTotals(24000, [{ amountCents: 22800 }], []).difference,
    ).toBe(1200);
    expect(
      statementTotals(20000, [{ amountCents: 22800 }], []).difference,
    ).toBe(-2800);
  });
  it("parses pasted cells with decimal commas and rejects ambiguous or impossible dates", () => {
    expect(parseCsv('Data\tValor\r\n2026-11-10\t"1,50"', "\t")[1]).toEqual([
      "2026-11-10",
      "1,50",
    ]);
    const r = {
      kind: "execution",
      date: "2026-11-10",
      platform: "Outlier",
      currency: "EUR",
      value: "1,50",
    };
    expect(pasteRow.parse(r).value).toBe(150);
    for (const date of ["02/03/2026", "2026-02-30"])
      expect(pasteRow.safeParse({ ...r, date }).success).toBe(false);
  });
});

it("maps spreadsheet hours and cash columns without guessing ambiguous rows", () => {
  const [header, hours, cash, ambiguous] = sheetMovementColumns([
    ["Data", "Horas", "Recebido"],
    ["2026-11-01", "2", ""],
    ["2026-12-01", "", "200"],
    ["2026-11-05", "2", "20"],
  ]);
  expect(header?.slice(0, 2)).toEqual(["kind", "value"]);
  expect(hours?.slice(0, 2)).toEqual(["execution", "2"]);
  expect(cash?.slice(0, 2)).toEqual(["payment", "200"]);
  expect(ambiguous?.slice(0, 2)).toEqual(["", ""]);
});

it("interprets native Excel clipboard dates only after selecting an order", async () => {
  const { sheetDate } = await import("./statement");
  expect(sheetDate("11/2/26", "")).toBe("11/2/26");
  expect(sheetDate("11/2/26", "mdy")).toBe("2026-11-02");
  expect(sheetDate("11/2/2026", "dmy")).toBe("2026-02-11");
  expect(sheetDate("2026-12-01", "mdy")).toBe("2026-12-01");
  expect(
    pasteRow.safeParse({
      date: sheetDate("11/31/26", "mdy"),
      kind: "execution",
      currency: "EUR",
      platform: "Piloto",
      value: "2",
    }).success,
  ).toBe(false);
});
