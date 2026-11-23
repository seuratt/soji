/** Everything here is annual and in the country's own currency unless stated. */
export type LineId =
  | "incomeTax"
  | "selfEmploymentTax"
  | "socialSecurity"
  | "healthInsurance"
  | "pension"
  | "retirement"
  | "nationalInsurance"
  | "stateTax"
  | "provincialTax"
  | "solidarity"
  | "simplifiedTax"
  | "accounting"
  | "expenses"
  | "localTax"
  | "churchTax"
  | "surcharge"
  | "other";

export type Line = {
  id: LineId;
  /** Official acronym or scheme name shown next to the generic label, e.g. "INSS". */
  name?: string;
  amount: number;
};

export type Warning = { key: "overLimit" | "notModeled" | "floorApplied"; limit?: number };

export type ParamId =
  | "stateRate"
  | "provincialRate"
  | "healthRate"
  | "pensionRate"
  | "socialRate"
  | "surchargeRate"
  | "accountantMonthly"
  | "firstYear"
  | "inssSimplified"
  | "expenseRate"
  | "localRate"
  | "localAmount"
  | "churchRate"
  | "hebesatz"
  | "proLaborePct"
  | "deductionAmount"
  | "filingStatus"
  | "ukRegion"
  | "ptCoeff"
  | "ptStartup"
  | "itCoeff"
  | "caProvince"
  | "inTaxRegime"
  | "clExpenseMode"
  | "peExtra"
  | "rentPaid";

export type OptionKey =
  | "single" | "married" | "head"
  | "england" | "scotland"
  | "ptProf" | "ptOther" | "ptSales"
  | "ptEstablished" | "ptFirst" | "ptSecond"
  | "it78" | "it67" | "it40"
  | "ontario" | "otherProvince"
  | "inNew" | "inOld"
  | "clPresumed" | "clActual";

export type ParamDef =
  | { id: ParamId; kind: "percent" | "amount" | "toggle"; default: number; min?: number; max?: number; step?: number }
  | { id: ParamId; kind: "select"; default: number; options: ReadonlyArray<{ value: number; key: OptionKey }> };

export type Result = { lines: Line[]; warnings?: Warning[] };

export type Regime = {
  id: string;
  name: string;
  /** One English sentence on the assumptions of this regime (proper nouns stay as-is). */
  detail: string;
  params?: ParamDef[];
  compute: (gross: number, p: Record<string, number>) => Result;
};

export type Country = {
  code: string;
  /** URL slug of the country page, e.g. "united-states". */
  slug: string;
  currency: string;
  /** Tax year the numbers belong to. */
  taxYear: number;
  /** Date the figures were last checked against public sources (ISO). */
  verified: string;
  source: { label: string; url: string };
  regimes: Regime[];
};

export type Rates = Record<string, number>;
