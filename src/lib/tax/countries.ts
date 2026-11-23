import { progressive, clamp, pos, type Brackets } from "./engine";
import type { Country, Line, OptionKey, ParamDef, ParamId, Regime, Warning } from "./types";

const INF = Number.POSITIVE_INFINITY;
const VERIFIED = "2026-10-14";

// ── parameter helpers ──
const percent = (id: ParamId, d: number, max = 60): ParamDef => ({ id, kind: "percent", default: d, min: 0, max, step: 0.5 });
const amount = (id: ParamId, d: number, max = 1e9, step = 50): ParamDef => ({ id, kind: "amount", default: d, min: 0, max, step });
const toggle = (id: ParamId): ParamDef => ({ id, kind: "toggle", default: 0 });
const select = (id: ParamId, d: number, options: ReadonlyArray<readonly [number, OptionKey]>): ParamDef => ({
  id,
  kind: "select",
  default: d,
  options: options.map(([value, key]) => ({ value, key })),
});
const expenses = (d = 0) => percent("expenseRate", d, 90);
const L = (id: Line["id"], amount: number, name?: string): Line => ({ id, amount, name });
const over = (limit: number): Warning[] => [{ key: "overLimit", limit }];

// ───────────────────────────── United States (2026) ─────────────────────────────
type Status = 1 | 2 | 3;
const US_BRACKETS: Record<Status, Brackets> = {
  1: [[12400, 0.1], [50400, 0.12], [105700, 0.22], [201775, 0.24], [256225, 0.32], [640600, 0.35], [INF, 0.37]],
  2: [[24800, 0.1], [100800, 0.12], [211400, 0.22], [403550, 0.24], [512450, 0.32], [768700, 0.35], [INF, 0.37]],
  3: [[17700, 0.1], [67450, 0.12], [105700, 0.22], [201775, 0.24], [256200, 0.32], [640600, 0.35], [INF, 0.37]],
};
const US_STD: Record<Status, number> = { 1: 16100, 2: 32200, 3: 24150 };
const us: Regime = {
  id: "us-sole",
  name: "Sole proprietor (Schedule C)",
  detail:
    "Federal income tax on the 2026 brackets and standard deduction for your filing status, self-employment tax (15.3% on 92.35% of profit, Social Security capped at $184,500, 0.9% additional Medicare), half of it deducted, and a 20% QBI deduction phased out as for a specified-service business above ~$201,775 (single) of taxable income. Retirement contributions (SEP / solo 401k) are deducted up to $72,000. State tax is a flat % you set (about 0% in TX/FL/WA, 4–6% in many states, 9%+ in CA/NY at higher incomes). Sales tax on services depends on the state and is not included.",
  params: [
    select("filingStatus", 1, [[1, "single"], [2, "married"], [3, "head"]]),
    expenses(),
    percent("pensionRate", 0, 25),
    percent("stateRate", 0, 15),
  ],
  compute(gross, p) {
    const s = (p.filingStatus || 1) as Status;
    const profit = gross * (1 - p.expenseRate / 100);
    const seBase = profit * 0.9235;
    const ss = 0.124 * Math.min(seBase, 184500);
    const medicare = 0.029 * seBase + 0.009 * pos(seBase - (s === 2 ? 250000 : 200000));
    const halfSe = (ss + 0.029 * seBase) / 2;
    const retirement = Math.min((p.pensionRate / 100) * profit, 72000);
    const agi = profit - halfSe - retirement;
    const beforeQbi = pos(agi - US_STD[s]);
    const start = s === 2 ? 403550 : 201775;
    const phase = clamp(1 - (beforeQbi - start) / (s === 2 ? 100000 : 50000), 0, 1);
    const qbi = Math.min(0.2 * pos(profit - halfSe - retirement), 0.2 * beforeQbi) * phase;
    const federal = progressive(pos(beforeQbi - qbi), US_BRACKETS[s]);
    return {
      lines: [
        L("incomeTax", federal, "Federal"),
        L("selfEmploymentTax", ss + medicare, "Social Security + Medicare"),
        L("stateTax", pos(agi) * (p.stateRate / 100)),
        L("retirement", retirement),
        L("expenses", gross - profit),
      ],
    };
  },
};

// ───────────────────────────── United Kingdom (2026/27) ─────────────────────────────
const UK_ENGLAND: Brackets = [[37700, 0.2], [125140, 0.4], [INF, 0.45]];
const UK_SCOTLAND: Brackets = [[3967, 0.19], [16956, 0.2], [31092, 0.21], [62430, 0.42], [112570, 0.45], [INF, 0.48]];
const gb: Regime = {
  id: "gb-sole",
  name: "Self Assessment (sole trader)",
  detail:
    "2026/27 rates. Personal allowance £12,570, tapered above £100,000. England/Wales/Northern Ireland bands (20/40/45%) or Scottish bands (19–48%). Class 4 National Insurance 6% between £12,570 and £50,270 and 2% above; Class 2 is voluntary. Pension contributions reduce taxable income. VAT registration is only needed above £90,000 and is not counted here. Trading through a limited company is not modeled.",
  params: [select("ukRegion", 0, [[0, "england"], [1, "scotland"]]), expenses(), percent("pensionRate", 0, 40)],
  compute(gross, p) {
    const profit = gross * (1 - p.expenseRate / 100);
    const pension = (p.pensionRate / 100) * profit;
    const adjusted = pos(profit - pension);
    const allowance = adjusted <= 100000 ? 12570 : pos(12570 - (adjusted - 100000) / 2);
    const tax = progressive(pos(adjusted - allowance), p.ukRegion ? UK_SCOTLAND : UK_ENGLAND);
    const ni = 0.06 * pos(Math.min(profit, 50270) - 12570) + 0.02 * pos(profit - 50270);
    return { lines: [L("incomeTax", tax), L("nationalInsurance", ni, "Class 4"), L("retirement", pension), L("expenses", gross - profit)] };
  },
};

// ───────────────────────────── Brazil (2026) ─────────────────────────────
const BR_MIN_WAGE = 1621;
const BR_INSS_CEILING = 8475.55;
const BR_IR_MONTHLY: Brackets = [[2428.8, 0], [2826.65, 0.075], [3751.05, 0.15], [4664.68, 0.225], [INF, 0.275]];
/** Monthly IRPF (Lei 15.270/2025: exempt up to R$5,000, phased out to R$7,350). */
function brIrpfMonthly(monthlyTaxable: number, inss: number) {
  const deduction = Math.max(inss, 607.2);
  const raw = progressive(pos(monthlyTaxable - deduction), BR_IR_MONTHLY);
  const reduction = monthlyTaxable <= 5000 ? 312.89 : monthlyTaxable <= 7350 ? pos(978.62 - 0.133145 * monthlyTaxable) : 0;
  return pos(raw - reduction);
}
const brAutonomo: Regime = {
  id: "br-autonomo",
  name: "Autônomo (Carnê-Leão + INSS)",
  detail:
    "Individual taxpayer: INSS 20% on income between the minimum wage (R$1,621) and the ceiling (R$8,475.55), or the 11% simplified plan. IRPF by the monthly table with the 2026 reduction (exempt up to R$5,000, phased out to R$7,350). Livro-caixa expenses reduce the IRPF base only. ISS (municipal) is not charged on most autonomous services abroad and is not included.",
  params: [toggle("inssSimplified"), expenses()],
  compute(gross, p) {
    const monthly = gross / 12;
    const inss = p.inssSimplified ? 0.11 * BR_MIN_WAGE : 0.2 * clamp(monthly, BR_MIN_WAGE, BR_INSS_CEILING);
    const taxable = monthly * (1 - p.expenseRate / 100);
    return { lines: [L("socialSecurity", inss * 12, "INSS"), L("incomeTax", brIrpfMonthly(taxable, inss) * 12, "IRPF"), L("expenses", gross * (p.expenseRate / 100))] };
  },
};
const BR_III: ReadonlyArray<readonly [number, number, number]> = [[180000, 0.06, 0], [360000, 0.112, 9360], [720000, 0.135, 17640], [1800000, 0.16, 35640], [3600000, 0.21, 125640], [4800000, 0.33, 648000]];
const BR_V: ReadonlyArray<readonly [number, number, number]> = [[180000, 0.155, 0], [360000, 0.18, 4500], [720000, 0.195, 9900], [1800000, 0.205, 17100], [3600000, 0.23, 62100], [4800000, 0.305, 540000]];
const brPj: Regime = {
  id: "br-pj",
  name: "PJ — Simples Nacional (Anexo III / V)",
  detail:
    "Company (ME) in Simples Nacional. With pro-labore of at least 28% of revenue (Fator R) it is taxed by Annex III (from 6%); below that, by Annex V (from 15.5%). Pro-labore pays INSS 11% and IRPF; profit distribution is exempt. Accounting fees are an estimate. Exported services can lower ISS in practice and are not modeled.",
  params: [percent("proLaborePct", 28, 100), amount("accountantMonthly", 300, 5000)],
  compute(gross, p) {
    const table = p.proLaborePct >= 28 ? BR_III : BR_V;
    const band = table.find(([cap]) => gross <= cap) ?? table[table.length - 1];
    const rate = gross > 0 ? (gross * band[1] - band[2]) / gross : 0;
    const proLabore = Math.max(BR_MIN_WAGE, ((p.proLaborePct / 100) * gross) / 12);
    const inss = 0.11 * Math.min(proLabore, BR_INSS_CEILING);
    return {
      lines: [
        L("simplifiedTax", gross * rate, "Simples"),
        L("socialSecurity", inss * 12, "INSS"),
        L("incomeTax", brIrpfMonthly(proLabore, inss) * 12, "IRPF"),
        L("accounting", p.accountantMonthly * 12),
      ],
      warnings: gross > 4800000 ? over(4800000) : [],
    };
  },
};
const brMei: Regime = {
  id: "br-mei",
  name: "MEI",
  detail: "Microempreendedor Individual: fixed monthly DAS of R$86.05 (INSS 5% of the minimum wage + ISS R$5). Revenue limit R$81,000 a year, and not every profession qualifies.",
  compute(gross) {
    return { lines: [L("simplifiedTax", 86.05 * 12, "DAS")], warnings: gross > 81000 ? over(81000) : [] };
  },
};

// ───────────────────────────── Portugal (2026) ─────────────────────────────
const PT_BRACKETS: Brackets = [[8342, 0.125], [12587, 0.157], [17838, 0.212], [23089, 0.241], [29397, 0.311], [43090, 0.349], [46566, 0.431], [86634, 0.446], [INF, 0.48]];
const ptIrs = (taxable: number) => progressive(taxable, PT_BRACKETS) + 0.025 * pos(Math.min(taxable, 250000) - 80000) + 0.05 * pos(taxable - 250000);
const PT_IAS_CAP = 6445.56;
const ptSs = (gross: number, coeffSales: boolean, exempt: boolean) =>
  exempt ? 0 : 0.214 * Math.min(((coeffSales ? 0.2 : 0.7) * gross) / 12, PT_IAS_CAP) * 12;
const ptSimplified: Regime = {
  id: "pt-simplified",
  name: "Recibos verdes (regime simplificado)",
  detail:
    "Mainland, single. Simplified regime: only a share of income is taxed (coefficient 0.75 for professional services, 0.35 other services, 0.15 sales), cut by 50% in the first year and 25% in the second. IRS 2026 brackets plus the solidarity surcharge. Social Security 21.4% on 70% of services income (20% for sales), base capped at 12× IAS, exempt for the first 12 months. VAT: exempt below €15,000 a year (art. 53 CIVA); services to EU companies are normally reverse-charged. The IFICI (20% flat) and IRS Jovem incentives apply only to eligible people and are not included.",
  params: [
    select("ptCoeff", 0.75, [[0.75, "ptProf"], [0.35, "ptOther"], [0.15, "ptSales"]]),
    select("ptStartup", 0, [[0, "ptEstablished"], [1, "ptFirst"], [2, "ptSecond"]]),
  ],
  compute(gross, p) {
    const reduction = p.ptStartup === 1 ? 0.5 : p.ptStartup === 2 ? 0.25 : 0;
    const taxable = gross * p.ptCoeff * (1 - reduction);
    return { lines: [L("incomeTax", ptIrs(taxable), "IRS"), L("socialSecurity", ptSs(gross, p.ptCoeff === 0.15, p.ptStartup === 1), "Segurança Social")] };
  },
};
const ptOrganised: Regime = {
  id: "pt-organised",
  name: "Contabilidade organizada",
  detail:
    "Organised accounting: you are taxed on real profit (income minus documented expenses and Social Security). Needs a certified accountant, whose fee is an estimate you can edit. Social Security as in the simplified regime.",
  params: [expenses(20), amount("accountantMonthly", 80, 2000, 10), select("ptStartup", 0, [[0, "ptEstablished"], [1, "ptFirst"]])],
  compute(gross, p) {
    const spent = gross * (p.expenseRate / 100);
    const ss = ptSs(gross, false, p.ptStartup === 1);
    const taxable = pos(gross - spent - ss - p.accountantMonthly * 12);
    return {
      lines: [L("incomeTax", ptIrs(taxable), "IRS"), L("socialSecurity", ss, "Segurança Social"), L("accounting", p.accountantMonthly * 12), L("expenses", spent)],
    };
  },
};

// ───────────────────────────── Spain (2026) ─────────────────────────────
const ES_TRAMOS: ReadonlyArray<readonly [number, number]> = [
  [670, 653.59], [900, 718.95], [1166.7, 849.67], [1300, 950.98], [1500, 960.78], [1700, 960.78], [1850, 1143.79], [2030, 1209.15],
  [2330, 1274.51], [2760, 1356.21], [3190, 1437.91], [3620, 1519.61], [4050, 1601.31], [6000, 1732.03], [INF, 1928.1],
];
const ES_IRPF: Brackets = [[12450, 0.19], [20200, 0.24], [35200, 0.3], [60000, 0.37], [300000, 0.45], [INF, 0.47]];
const es: Regime = {
  id: "es-autonomo",
  name: "Autónomo (RETA + IRPF)",
  detail:
    "Estimación directa simplificada. RETA fee: 31.5% of the minimum base of your net-income bracket (2026 table, includes MEI, cese and training), or the €80/month flat rate in year one. IRPF on the average state + regional scale with the €5,550 personal minimum and the 5% hard-to-justify expenses (max €2,000). Regional scales differ by up to a few points. VAT: services to companies in other EU countries are not charged IVA (reverse charge); you still file quarterly.",
  params: [toggle("firstYear"), expenses()],
  compute(gross, p) {
    const profit = gross * (1 - p.expenseRate / 100);
    const base = (ES_TRAMOS.find(([cap]) => profit / 12 <= cap) ?? ES_TRAMOS[ES_TRAMOS.length - 1])[1];
    const ss = (p.firstYear ? 80 : 0.315 * base) * 12;
    const net = pos(profit - ss);
    const taxBase = net - Math.min(0.05 * net, 2000);
    const irpf = pos(progressive(taxBase, ES_IRPF) - progressive(5550, ES_IRPF));
    return { lines: [L("incomeTax", irpf, "IRPF"), L("socialSecurity", ss, "RETA"), L("expenses", gross - profit)] };
  },
};

// ───────────────────────────── Mexico (2026) ─────────────────────────────
const MX_ANNUAL: Brackets = [[10135.11, 0.0192], [86022.11, 0.064], [151176.19, 0.1088], [175735.66, 0.16], [210403.69, 0.1792], [424353.97, 0.2136], [668840.14, 0.2352], [1276925.98, 0.3], [1702567.97, 0.32], [5107703.92, 0.34], [INF, 0.35]];
const mxResico: Regime = {
  id: "mx-resico",
  name: "RESICO (persona física)",
  detail:
    "Régimen Simplificado de Confianza: ISR of 1% to 2.5% on monthly income actually collected, no deductions. Limit MXN 3.5 million a year. IVA (16%) is separate: services exported abroad are normally 0%. IMSS is voluntary and not included.",
  compute(gross) {
    const m = gross / 12;
    const rate = m <= 25000 ? 0.01 : m <= 50000 ? 0.011 : m <= 83333.33 ? 0.015 : m <= 208333.33 ? 0.02 : 0.025;
    return { lines: [L("incomeTax", gross * rate, "ISR")], warnings: gross > 3500000 ? over(3500000) : [] };
  },
};
const mxProfesional: Regime = {
  id: "mx-profesional",
  name: "Actividad profesional (régimen general)",
  detail:
    "Servicios profesionales (honorarios): ISR by the annual 2026 table on income minus deductible expenses. No ceiling. IVA is separate (0% on exported services). IMSS is voluntary and not included.",
  params: [expenses(20)],
  compute(gross, p) {
    const spent = gross * (p.expenseRate / 100);
    return { lines: [L("incomeTax", progressive(gross - spent, MX_ANNUAL), "ISR"), L("expenses", spent)] };
  },
};

// ───────────────────────────── Argentina (Aug 2026 – Jan 2027) ─────────────────────────────
const AR_MONOTRIBUTO: ReadonlyArray<readonly [string, number, number]> = [
  ["A", 12009410.45, 49527.18], ["B", 17595182.74, 56379.08], ["C", 24670494.31, 66020.12], ["D", 30628651.43, 84612.93],
  ["E", 36028231.33, 119811.45], ["F", 45151659.41, 150784.21], ["G", 53995798.87, 230312.94], ["H", 81924660.37, 522706.68],
  ["I", 91699761.9, 963368], ["J", 105012519.2, 1166841], ["K", 126610838.75, 1613800],
];
const ar: Regime = {
  id: "ar-monotributo",
  name: "Monotributo (servicios)",
  detail:
    "One monthly fee covering income tax, pension (SIPA) and health insurance (obra social), by category of annual billing. Scale of August 2026 – January 2027 (categories I–K derived from the 16.8% update). Provincial Ingresos Brutos is charged separately in some provinces (exports of services are often exempt): set the rate if it applies to you. Above category K you move to the general regime (Ganancias + autónomos), which is not modeled.",
  params: [percent("localRate", 0, 10)],
  compute(gross, p) {
    const cat = AR_MONOTRIBUTO.find(([, cap]) => gross <= cap);
    const used = cat ?? AR_MONOTRIBUTO[AR_MONOTRIBUTO.length - 1];
    return {
      lines: [L("simplifiedTax", used[2] * 12, `Monotributo ${used[0]}`), L("localTax", gross * (p.localRate / 100), "IIBB")],
      warnings: cat ? [] : [{ key: "notModeled", limit: AR_MONOTRIBUTO[AR_MONOTRIBUTO.length - 1][1] }],
    };
  },
};

// ───────────────────────────── Colombia (2026) ─────────────────────────────
const CO_UVT = 52374;
const CO_SMMLV = 1750905;
const CO_BRACKETS: Brackets = [[1090, 0], [1700, 0.19], [4100, 0.28], [8670, 0.33], [18970, 0.35], [31000, 0.37], [INF, 0.39]];
function coSocial(gross: number) {
  const ibc = clamp((0.4 * gross) / 12, CO_SMMLV, 25 * CO_SMMLV);
  const ratio = ibc / CO_SMMLV;
  const fsp = ratio < 4 ? 0 : ratio < 16 ? 0.01 : ratio < 17 ? 0.012 : ratio < 18 ? 0.014 : ratio < 19 ? 0.016 : ratio < 20 ? 0.018 : 0.02;
  return { health: 0.125 * ibc * 12, pension: (0.16 + fsp) * ibc * 12 };
}
const co: Regime = {
  id: "co-independiente",
  name: "Independiente (prestación de servicios)",
  detail:
    "Service contractor: contributions on 40% of income (min 1, max 25 minimum wages): health 12.5%, pension 16% and the solidarity fund. Income tax: art. 241 table in UVT (2026 UVT COP 52,374) after the 25% exempt-income allowance (cap 790 UVT). ICA (municipal industry and commerce tax, roughly 0.4–1.4% of income depending on the city) is not included by default: set the rate if it applies. Exported services are usually IVA-exempt.",
  params: [percent("localRate", 0, 3)],
  compute(gross, p) {
    const { health, pension } = coSocial(gross);
    const net = pos(gross - health - pension);
    const exempt = Math.min(0.25 * net, 790 * CO_UVT, 0.4 * net, 1340 * CO_UVT);
    const tax = progressive(pos(net - exempt) / CO_UVT, CO_BRACKETS) * CO_UVT;
    return { lines: [L("incomeTax", tax, "Renta"), L("healthInsurance", health, "EPS"), L("pension", pension), L("localTax", gross * (p.localRate / 100), "ICA")] };
  },
};
const coSimple: Regime = {
  id: "co-simple",
  name: "Régimen Simple de Tributación (RST)",
  detail:
    "Consolidated tax on gross income at the rate of its bracket (professional services: 5.9% to 14.5%, up to 100,000 UVT). It already includes ICA. Health and pension contributions are still paid on 40% of income as above. Registration is yearly (until 28 February).",
  compute(gross) {
    const uvt = gross / CO_UVT;
    const rate = uvt <= 6000 ? 0.059 : uvt <= 15000 ? 0.073 : uvt <= 30000 ? 0.12 : 0.145;
    const { health, pension } = coSocial(gross);
    return {
      lines: [L("simplifiedTax", gross * rate, "RST"), L("healthInsurance", health, "EPS"), L("pension", pension)],
      warnings: uvt > 100000 ? over(100000 * CO_UVT) : [],
    };
  },
};

// ───────────────────────────── Chile (2026) ─────────────────────────────
const CL_UTA = 12 * 72151;
const CL_BRACKETS: Brackets = [[13.5, 0], [30, 0.04], [50, 0.08], [70, 0.135], [90, 0.23], [120, 0.304], [310, 0.35], [INF, 0.4]];
const cl: Regime = {
  id: "cl-honorarios",
  name: "Boleta de honorarios",
  detail:
    "Independent on boletas de honorarios: Global Complementario (UTA brackets) on income minus either the 30% presumed expense (cap 15 UTA) or your real documented expenses, and minus contributions. Mandatory contributions (pension, health, insurances) are an estimate on 80% of income: edit the rate. The 15.25% withholding on your invoices (16% in 2027) is an advance against these taxes, not an extra tax. Honorarios are exempt from IVA.",
  params: [select("clExpenseMode", 0, [[0, "clPresumed"], [1, "clActual"]]), expenses(), percent("socialRate", 18.5, 30)],
  compute(gross, p) {
    const contrib = 0.8 * gross * (p.socialRate / 100);
    const spent = p.clExpenseMode ? gross * (p.expenseRate / 100) : Math.min(0.3 * gross, 15 * CL_UTA);
    const tax = progressive(pos(gross - spent - contrib) / CL_UTA, CL_BRACKETS) * CL_UTA;
    return { lines: [L("incomeTax", tax, "IGC"), L("socialSecurity", contrib), L("expenses", p.clExpenseMode ? spent : 0)] };
  },
};

// ───────────────────────────── Peru (2026) ─────────────────────────────
const PE_UIT = 5500;
const PE_BRACKETS: Brackets = [[5, 0.08], [20, 0.14], [35, 0.17], [45, 0.2], [INF, 0.3]];
const pe: Regime = {
  id: "pe-cuarta",
  name: "Cuarta categoría (recibos por honorarios)",
  detail:
    "Fourth-category income: 20% deduction (cap 24 UIT), then 7 UIT, then the 8%–30% scale (UIT 2026 = S/ 5,500). Optionally the extra 3 UIT for documented spending on rent, professional fees, health and similar. Pension (ONP/AFP) is voluntary for independents. Exported services are exempt from IGV.",
  params: [toggle("peExtra")],
  compute(gross, p) {
    const extra = p.peExtra ? 3 * PE_UIT : 0;
    const net = pos(gross - Math.min(0.2 * gross, 24 * PE_UIT) - 7 * PE_UIT - extra);
    return { lines: [L("incomeTax", progressive(net / PE_UIT, PE_BRACKETS) * PE_UIT, "SUNAT")] };
  },
};

// ───────────────────────────── Egypt (2026) ─────────────────────────────
const EG_BRACKETS: Brackets = [[40000, 0], [55000, 0.1], [70000, 0.15], [200000, 0.2], [400000, 0.225], [1200000, 0.25], [INF, 0.275]];
const egProgressive: Regime = {
  id: "eg-freelancer",
  name: "Freelancer (progressive income tax)",
  detail:
    "Non-commercial professions taxed on the progressive scale (0%–27.5%) after a EGP 20,000 personal exemption, on income minus real expenses. Social insurance for freelancers is voluntary: set a rate to include it. Stamp and e-invoicing duties are not included.",
  params: [expenses(), percent("socialRate", 0, 20)],
  compute(gross, p) {
    const spent = gross * (p.expenseRate / 100);
    return { lines: [L("incomeTax", progressive(pos(gross - spent - 20000), EG_BRACKETS)), L("socialSecurity", gross * (p.socialRate / 100)), L("expenses", spent)] };
  },
};
const egSimple: Regime = {
  id: "eg-simplified",
  name: "Simplified turnover regime (Law 6/2025)",
  detail:
    "Optional tax on turnover for businesses up to EGP 20 million, from 0.4% to 1.5% depending on the turnover band (applied here to total turnover). It needs a request to the tax authority: confirm your eligibility and the rates.",
  compute(gross) {
    const rate = gross <= 500000 ? 0.004 : gross <= 2000000 ? 0.005 : gross <= 3000000 ? 0.0075 : gross <= 10000000 ? 0.01 : 0.015;
    return { lines: [L("simplifiedTax", gross * rate)], warnings: gross > 20000000 ? over(20000000) : [] };
  },
};

// ───────────────────────────── India (FY 2026-27) ─────────────────────────────
const IN_NEW: Brackets = [[400000, 0], [800000, 0.05], [1200000, 0.1], [1600000, 0.15], [2000000, 0.2], [2400000, 0.25], [INF, 0.3]];
const IN_OLD: Brackets = [[250000, 0], [500000, 0.05], [1000000, 0.2], [INF, 0.3]];
function inTax(taxable: number, old: boolean, deduction: number) {
  const base = pos(taxable - (old ? deduction : 0));
  let tax = progressive(base, old ? IN_OLD : IN_NEW);
  if (old) tax = base <= 500000 ? 0 : tax;
  else tax = base <= 1200000 ? 0 : Math.min(tax, base - 1200000);
  const surchargeRate = base > 20000000 ? 0.25 : base > 10000000 ? 0.15 : base > 5000000 ? 0.05 : 0;
  const surcharge = tax * surchargeRate;
  return { tax, surcharge, cess: (tax + surcharge) * 0.04 };
}
const inParams = [select("inTaxRegime", 0, [[0, "inNew"], [1, "inOld"]]), amount("deductionAmount", 150000, 5000000, 10000), amount("localAmount", 2500, 100000, 100)];
const in44: Regime = {
  id: "in-44ada",
  name: "Section 44ADA presumptive",
  detail:
    "Resident professional under the presumptive scheme: 50% of receipts treated as profit (eligible up to ₹75 lakh). New-regime slabs with the 87A rebate up to ₹12 lakh taxable, or the old regime with your deductions (80C etc.). Surcharge above ₹50 lakh and 4% cess included. State professional tax is an estimate you can edit. Exported services are zero-rated for GST (file a Letter of Undertaking); GST registration is mandatory above ₹20 lakh.",
  params: inParams,
  compute(gross, p) {
    const r = inTax(0.5 * gross, !!p.inTaxRegime, p.deductionAmount);
    return {
      lines: [L("incomeTax", r.tax), L("surcharge", r.surcharge), L("other", r.cess, "Cess 4%"), L("localTax", p.localAmount, "Prof. tax")],
      warnings: gross > 7500000 ? over(7500000) : [],
    };
  },
};
const inActual: Regime = {
  id: "in-actual",
  name: "Actual profit (books of account)",
  detail:
    "Taxed on real profit (receipts minus documented expenses), with the same slabs, rebate, surcharge, cess and state professional tax as above. Needs maintained books; audit is required above ₹1 crore of receipts.",
  params: [expenses(20), ...inParams],
  compute(gross, p) {
    const spent = gross * (p.expenseRate / 100);
    const r = inTax(gross - spent, !!p.inTaxRegime, p.deductionAmount);
    return { lines: [L("incomeTax", r.tax), L("surcharge", r.surcharge), L("other", r.cess, "Cess 4%"), L("localTax", p.localAmount, "Prof. tax"), L("expenses", spent)] };
  },
};

// ───────────────────────────── France (2026) ─────────────────────────────
const FR_BRACKETS: Brackets = [[11600, 0], [29579, 0.11], [84577, 0.3], [181917, 0.41], [INF, 0.45]];
const FR_LIMIT = 83600;
const frCfe = amount("localAmount", 350, 10000, 50);
const frBarem: Regime = {
  id: "fr-micro",
  name: "Micro-entrepreneur BNC (barème)",
  detail:
    "Profession libérale non réglementée: social contributions 25.6% of revenue, training levy 0.2%. Income tax on 66% of revenue (34% allowance), one tax share, no décote. CFE (local business tax) is an estimate: exempt in year one and under €5,000. VAT: franchise up to €37,500 of services; EU B2B services are reverse-charged. Revenue ceiling €83,600.",
  params: [frCfe],
  compute(gross, p) {
    return {
      lines: [L("socialSecurity", 0.256 * gross, "URSSAF"), L("incomeTax", progressive(0.66 * gross, FR_BRACKETS)), L("other", 0.002 * gross, "CFP"), L("localTax", p.localAmount, "CFE")],
      warnings: gross > FR_LIMIT ? over(FR_LIMIT) : [],
    };
  },
};
const frVl: Regime = {
  id: "fr-micro-vl",
  name: "Micro-entrepreneur BNC (versement libératoire)",
  detail: "Same contributions, but income tax is a flat 2.2% of revenue paid with them (only if your household income is under the eligibility threshold). CFE as above.",
  params: [frCfe],
  compute(gross, p) {
    return {
      lines: [L("socialSecurity", 0.256 * gross, "URSSAF"), L("incomeTax", 0.022 * gross), L("other", 0.002 * gross, "CFP"), L("localTax", p.localAmount, "CFE")],
      warnings: gross > FR_LIMIT ? over(FR_LIMIT) : [],
    };
  },
};
const frReel: Regime = {
  id: "fr-reel",
  name: "Déclaration contrôlée (réel, BNC)",
  detail:
    "Real regime: social contributions are a share of net profit (about 45% on average for a profession libérale; edit it), income tax by the barème on profit minus deductible contributions, one tax share. No revenue ceiling. CFE as above. Needs an accountant (optional line).",
  params: [expenses(15), percent("socialRate", 45, 60), amount("accountantMonthly", 100, 2000, 10), frCfe],
  compute(gross, p) {
    const spent = gross * (p.expenseRate / 100);
    const profit = gross - spent - p.accountantMonthly * 12;
    const social = pos(profit) * (p.socialRate / 100);
    return {
      lines: [L("socialSecurity", social, "URSSAF"), L("incomeTax", progressive(pos(profit - 0.95 * social), FR_BRACKETS)), L("localTax", p.localAmount, "CFE"), L("accounting", p.accountantMonthly * 12), L("expenses", spent)],
    };
  },
};

// ───────────────────────────── Germany (2026) ─────────────────────────────
function deEst(zve: number) {
  const x = Math.floor(zve);
  if (x <= 12348) return 0;
  if (x <= 17799) {
    const y = (x - 12348) / 10000;
    return (914.51 * y + 1400) * y;
  }
  if (x <= 69878) {
    const z = (x - 17799) / 10000;
    return (173.1 * z + 2397) * z + 1034.87;
  }
  if (x <= 277825) return 0.42 * x - 11135.63;
  return 0.45 * x - 19470.38;
}
const deParams = [expenses(), percent("healthRate", 20, 30), percent("pensionRate", 0, 30), percent("churchRate", 0, 9)];
function deCalc(gross: number, p: Record<string, number>, trade: boolean): Line[] {
  const profit = gross * (1 - p.expenseRate / 100);
  const health = (p.healthRate / 100) * Math.min(profit, 69750);
  const pension = (p.pensionRate / 100) * profit;
  const est = deEst(pos(profit - health - Math.min(pension, 30000)));
  const messbetrag = 0.035 * pos(profit - 24500);
  const gewst = trade ? messbetrag * (p.hebesatz / 100) : 0;
  const credit = trade ? Math.min(est, 4 * messbetrag) : 0;
  const estNet = est - credit;
  const soli = estNet <= 20350 ? 0 : Math.min(0.055 * estNet, 0.119 * (estNet - 20350));
  const lines = [L("incomeTax", estNet), L("solidarity", soli, "Soli"), L("churchTax", estNet * (p.churchRate / 100)), L("healthInsurance", health), L("retirement", pension), L("expenses", gross - profit)];
  if (trade) lines.push(L("localTax", gewst, "Gewerbesteuer"));
  return lines;
}
const de: Regime = {
  id: "de-freiberufler",
  name: "Freiberufler (Einkommensteuer)",
  detail:
    "Single, Grundtabelle 2026, Solidaritätszuschlag with the 2026 allowance, optional church tax (8–9% of income tax). No trade tax for Freiberufler. Health and care insurance is an estimate on income up to the €69,750 ceiling (edit the rate, or use your private premium) and is deductible. Pension contributions are voluntary. VAT: Kleinunternehmer up to €25,000; EU B2B services are reverse-charged.",
  params: deParams,
  compute: (gross, p) => ({ lines: deCalc(gross, p, false) }),
};
const deGewerbe: Regime = {
  id: "de-gewerbe",
  name: "Gewerbetreibender (with Gewerbesteuer)",
  detail:
    "Same as above plus trade tax: 3.5% × your municipality's Hebesatz on profit above €24,500, with the credit against income tax (up to 4× the base amount) already applied. Hebesatz is typically 380–490%.",
  params: [...deParams, percent("hebesatz", 400, 600)],
  compute: (gross, p) => ({ lines: deCalc(gross, p, true) }),
};

// ───────────────────────────── Italy (2026) ─────────────────────────────
const itForf = (id: string, name: string, rate: number): Regime => ({
  id,
  name,
  detail:
    "Taxed on a share of revenue set by your ATECO code (78% professions, 67% IT and consulting, 40% commerce). INPS Gestione Separata 26.07% on that profit, contributions deducted, then a flat substitute tax (15%, or 5% for the first five years of a new activity). IRAP and regional surcharges do not apply. VAT is not charged. Revenue limit €85,000.",
  params: [select("itCoeff", 0.78, [[0.78, "it78"], [0.67, "it67"], [0.4, "it40"]])],
  compute(gross, p) {
    const profit = p.itCoeff * gross;
    const inps = 0.2607 * profit;
    return { lines: [L("simplifiedTax", pos(profit - inps) * rate, `${Math.round(rate * 100)}%`), L("socialSecurity", inps, "INPS")], warnings: gross > 85000 ? over(85000) : [] };
  },
});
const itOrd: Regime = {
  id: "it-ordinario",
  name: "Regime ordinario",
  detail:
    "Ordinary regime on real profit: INPS 26.07% on profit, IRPEF 23% / 33% / 43% on the rest, plus regional and municipal surcharges you can edit. IRAP (3.9%) applies only with an autonomous organisation. Work-income tax credits are not included. VAT is charged, with reverse charge for EU companies.",
  params: [expenses(), percent("surchargeRate", 2, 5)],
  compute(gross, p) {
    const profit = gross * (1 - p.expenseRate / 100);
    const inps = 0.2607 * profit;
    const taxable = pos(profit - inps);
    return {
      lines: [L("incomeTax", progressive(taxable, [[28000, 0.23], [50000, 0.33], [INF, 0.43]]), "IRPEF"), L("stateTax", taxable * (p.surchargeRate / 100)), L("socialSecurity", inps, "INPS"), L("expenses", gross - profit)],
    };
  },
};

// ───────────────────────────── Canada (2026) ─────────────────────────────
const CA_FED: Brackets = [[58523, 0.14], [117045, 0.205], [181440, 0.26], [258482, 0.29], [INF, 0.33]];
const CA_ON: Brackets = [[53891, 0.0505], [107785, 0.0915], [150000, 0.1116], [220000, 0.1216], [INF, 0.1316]];
function onHealthPremium(x: number) {
  if (x <= 20000) return 0;
  if (x <= 36000) return Math.min(300, 0.06 * (x - 20000));
  if (x <= 48000) return Math.min(450, 300 + 0.06 * (x - 36000));
  if (x <= 72000) return Math.min(600, 450 + 0.25 * (x - 48000));
  if (x <= 200000) return Math.min(750, 600 + 0.25 * (x - 72000));
  return Math.min(900, 750 + 0.25 * (x - 200000));
}
const ca: Regime = {
  id: "ca-self-employed",
  name: "Self-employed (federal + provincial)",
  detail:
    "Federal brackets 2026 (14% lowest rate) with the basic personal amount, CPP self-employed contributions (11.9% to $74,600, CPP2 8% to $85,000) with the employer half deducted. Ontario uses its 2026 brackets, surtax and health premium; for other provinces set a flat % of taxable income. RRSP contributions are deducted. GST/HST registration is needed above $30,000 but services exported are zero-rated.",
  params: [select("caProvince", 0, [[0, "ontario"], [1, "otherProvince"]]), percent("provincialRate", 8, 20), expenses(), percent("pensionRate", 0, 18)],
  compute(gross, p) {
    const profit = gross * (1 - p.expenseRate / 100);
    const cpp1 = 0.119 * pos(Math.min(profit, 74600) - 3500);
    const cpp2 = 0.08 * pos(Math.min(profit, 85000) - 74600);
    const rrsp = (p.pensionRate / 100) * profit;
    const taxable = pos(profit - (cpp1 + cpp2) / 2 - rrsp);
    const federal = pos(progressive(taxable, CA_FED) - 0.14 * 16452);
    let provincial: number;
    if (p.caProvince === 0) {
      const base = pos(progressive(taxable, CA_ON) - 0.0505 * 12989);
      provincial = base + 0.2 * pos(base - 5818) + 0.36 * pos(base - 7446) + onHealthPremium(taxable);
    } else provincial = taxable * (p.provincialRate / 100);
    return { lines: [L("incomeTax", federal, "Federal"), L("provincialTax", provincial), L("socialSecurity", cpp1 + cpp2, "CPP"), L("retirement", rrsp), L("expenses", gross - profit)] };
  },
};

// ───────────────────────────── Nigeria (2026, Nigeria Tax Act 2025) ─────────────────────────────
const NG_BRACKETS: Brackets = [[800000, 0], [3000000, 0.15], [12000000, 0.18], [25000000, 0.21], [50000000, 0.23], [INF, 0.25]];
const ng: Regime = {
  id: "ng-self-employed",
  name: "Self-employed / freelancer (personal income tax)",
  detail:
    "Personal income tax under the Nigeria Tax Act 2025 (in force from January 2026): 0% on the first ₦800,000, then 15%, 18%, 21%, 23% and 25% on the slices above. You are taxed on net profit (income minus business expenses); the old consolidated relief allowance no longer exists, and rent relief is 20% of the rent you pay, capped at ₦500,000. Figures come from secondary sources: confirm the bands with the Nigeria Revenue Service. Pension and state levies are not included.",
  params: [expenses(), amount("rentPaid", 0, 100000000, 10000)],
  compute(gross, p) {
    const spent = gross * (p.expenseRate / 100);
    const rentRelief = Math.min(0.2 * p.rentPaid, 500000);
    return { lines: [L("incomeTax", progressive(pos(gross - spent - rentRelief), NG_BRACKETS)), L("expenses", spent)] };
  },
};

const src = (label: string, url: string) => ({ label, url });
const c = (code: string, slug: string, currency: string, source: Country["source"], regimes: Regime[]): Country => ({ code, slug, currency, taxYear: 2026, verified: VERIFIED, source, regimes });

/** Order = default order in the country picker. */
export const COUNTRIES: Country[] = [
  c("US", "united-states", "USD", src("IRS", "https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026"), [us]),
  c("GB", "united-kingdom", "GBP", src("GOV.UK", "https://www.gov.uk/income-tax-rates"), [gb]),
  c("BR", "brazil", "BRL", src("Receita Federal", "https://www.gov.br/receitafederal/pt-br"), [brAutonomo, brPj, brMei]),
  c("PT", "portugal", "EUR", src("Portal das Finanças", "https://info.portaldasfinancas.gov.pt/"), [ptSimplified, ptOrganised]),
  c("ES", "spain", "EUR", src("Seguridad Social / AEAT", "https://www.seg-social.es/"), [es]),
  c("MX", "mexico", "MXN", src("SAT", "https://www.sat.gob.mx/"), [mxResico, mxProfesional]),
  c("AR", "argentina", "ARS", src("ARCA", "https://www.arca.gob.ar/monotributo/"), [ar]),
  c("CO", "colombia", "COP", src("DIAN", "https://www.dian.gov.co/"), [co, coSimple]),
  c("CL", "chile", "CLP", src("SII", "https://www.sii.cl/"), [cl]),
  c("PE", "peru", "PEN", src("SUNAT", "https://www.sunat.gob.pe/"), [pe]),
  c("EG", "egypt", "EGP", src("Egyptian Tax Authority", "https://www.eta.gov.eg/"), [egProgressive, egSimple]),
  c("NG", "nigeria", "NGN", src("Nigeria Revenue Service", "https://www.nrs.gov.ng/"), [ng]),
  c("IN", "india", "INR", src("Income Tax Department", "https://incometaxindia.gov.in/"), [in44, inActual]),
  c("FR", "france", "EUR", src("URSSAF / impots.gouv.fr", "https://www.autoentrepreneur.urssaf.fr/"), [frBarem, frVl, frReel]),
  c("DE", "germany", "EUR", src("BMF", "https://www.bundesfinanzministerium.de/"), [de, deGewerbe]),
  c("IT", "italy", "EUR", src("Agenzia delle Entrate / INPS", "https://www.agenziaentrate.gov.it/"), [itForf("it-forf15", "Regime forfettario (15%)", 0.15), itForf("it-forf5", "Regime forfettario (5%, first 5 years)", 0.05), itOrd]),
  c("CA", "canada", "CAD", src("CRA", "https://www.canada.ca/en/revenue-agency.html"), [ca]),
];

export const COUNTRY_BY_CODE = new Map(COUNTRIES.map((x) => [x.code, x]));
export const COUNTRY_BY_SLUG = new Map(COUNTRIES.map((x) => [x.slug, x]));

/** Default value of every parameter of a regime. */
export function defaultParams(regime: Regime): Record<string, number> {
  return Object.fromEntries((regime.params ?? []).map((d) => [d.id, d.default]));
}
