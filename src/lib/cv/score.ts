import type { Category, Finding, FitMode, RuleOutput, Severity, Signals } from "./rules";
import { ENGLISH_MARKETS } from "./constants";

/** Checklist v3: the five quality categories add up to 100; E is the separate fit-to-goal score, also out of 100. */
export const CATEGORY_MAX: Record<Category, number> = { A: 20, B: 20, C: 10, D: 35, E: 100, F: 15 };
export const QUALITY_CATEGORIES: Category[] = ["A", "B", "C", "D", "F"];
const LEGACY_MAX: Record<Category, number> = { A: 20, B: 15, C: 10, D: 20, E: 20, F: 15 };
export const CATEGORY_KEY: Record<Category, string> = { A: "format", B: "structure", C: "contact", D: "impact", E: "remote_fit", F: "language" };
/** Share of a rule's penalty that applies, by severity. Documented on the methodology page. */
const WEIGHT = { critical: 1, warning: 0.5, info: 0.25 } as const;
/** v3 weights: a suggestion still costs something visible, and the whole checklist is a little stricter than v2. */
const WEIGHT3 = { critical: 1, warning: 0.75, info: 0.5 } as const;
const SCALE3 = 1.25;
/** Nominal fit penalties that apply for each mode (the denominator that turns them into points out of 100). */
const FIT_TOTAL: Record<Exclude<FitMode, "none">, number> = { general: 13, ai: 17 };
const RANK = { critical: 3, warning: 2, info: 1 } as const;

export type CvScore = {
  score: number;
  categories: Record<Category, { score: number; max: number }>;
  findings: Finding[];
  top3: string[];
  regional: string[];
  signals: Signals;
  flags: string[];
  version: 1 | 2 | 3;
  /** v3: one entry per scored finding. The quality score is 100 minus the sum of `effective`, exactly. */
  ledger?: LedgerEntry[];
  /** v3: how well the CV fits what the person is looking for, separate from the quality score. Null score = not evaluated. */
  fit?: { mode: FitMode; score: number | null };
  assessment?: {
    extraction: "parsed" | "text_only" | "limited";
    impact: "basic" | "insufficient" | "unsupported";
    language: "basic" | "unsupported";
    fileType: "pdf" | "docx" | "text";
  };
};

export type LedgerEntry = { id: string; category: Category; severity: Severity; /** Points before the category limit. */ points: number; /** Points that really leave the score. */ effective: number };

/** v3 scoring: every scored finding costs a whole number of points, a category cannot lose more than its maximum, and the ledger explains the score exactly. */
export function scoreFindings(out: RuleOutput, country: string): CvScore {
  const fitMode: FitMode = out.fit ?? "none";
  const scored = out.findings.filter((f) => !f.advisory && f.penalty > 0);
  const points = (f: Finding) =>
    f.category === "E"
      ? Math.max(1, Math.round((f.penalty * (f.severity === "warning" ? 1.5 : 1) * 100) / FIT_TOTAL[fitMode === "none" ? "general" : fitMode]))
      : Math.max(1, Math.round(f.penalty * WEIGHT3[f.severity] * SCALE3));
  const left: Record<Category, number> = { ...CATEGORY_MAX };
  const ledger: LedgerEntry[] = [...scored]
    .sort((a, b) => points(b) - points(a) || RANK[b.severity] - RANK[a.severity])
    .map((f) => {
      const p = points(f);
      const effective = Math.min(p, left[f.category]);
      left[f.category] -= effective;
      return { id: f.id, category: f.category, severity: f.severity, points: p, effective };
    });
  const categories = {} as CvScore["categories"];
  for (const c of Object.keys(CATEGORY_MAX) as Category[]) categories[c] = { score: left[c], max: CATEGORY_MAX[c] };
  const quality = QUALITY_CATEGORIES.reduce((n, c) => n + categories[c].score, 0);

  // Top 3 quality fixes: severity, then points, at most two per category. One slot goes to a regional warning for visitors outside English-language markets.
  const pts = (id: string) => ledger.find((l) => l.id === id)?.effective ?? 0;
  const order = out.findings.filter((f) => !f.advisory && f.category !== "E").sort((a, b) => RANK[b.severity] - RANK[a.severity] || pts(b.id) - pts(a.id));
  const picked: Finding[] = [];
  const perCat: Partial<Record<Category, number>> = {};
  const take = (f: Finding) => {
    picked.push(f);
    perCat[f.category] = (perCat[f.category] ?? 0) + 1;
  };
  const regionalFirst = !(ENGLISH_MARKETS as readonly string[]).includes(country) ? order.find((f) => f.regional && f.severity !== "info") : undefined;
  if (regionalFirst) take(regionalFirst);
  for (const f of order) {
    if (picked.length >= 3) break;
    if (picked.includes(f) || (perCat[f.category] ?? 0) >= 2) continue;
    take(f);
  }
  const top3 = picked.sort((a, b) => RANK[b.severity] - RANK[a.severity] || pts(b.id) - pts(a.id)).map((f) => f.id);

  return {
    score: quality,
    categories,
    findings: out.findings,
    top3,
    regional: out.findings.filter((f) => f.regional).map((f) => f.id),
    signals: out.signals,
    flags: out.flags,
    version: 3,
    ledger,
    fit: { mode: fitMode, score: fitMode === "none" ? null : categories.E.score },
  };
}

/** The checklist v2 scoring, kept to read results stored before v3 (never used for a new analysis). */
export function scoreFindingsV2(out: RuleOutput, country: string): CvScore {
  const lost: Record<Category, number> = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
  for (const f of out.findings.filter((f) => !f.advisory)) lost[f.category] += f.penalty * WEIGHT[f.severity];
  const categories = {} as CvScore["categories"];
  let total = 0;
  for (const c of Object.keys(LEGACY_MAX) as Category[]) {
    const s = Math.max(0, Math.round(LEGACY_MAX[c] - lost[c]));
    categories[c] = { score: s, max: LEGACY_MAX[c] };
    total += s;
  }

  // Top 3: severity, then penalty, at most two per category. One slot goes to a regional warning for visitors outside English-language markets.
  const order = out.findings.filter((f) => !f.advisory).sort((a, b) => RANK[b.severity] - RANK[a.severity] || b.penalty - a.penalty);
  const picked: Finding[] = [];
  const perCat: Partial<Record<Category, number>> = {};
  const take = (f: Finding) => {
    picked.push(f);
    perCat[f.category] = (perCat[f.category] ?? 0) + 1;
  };
  const regionalFirst = !(ENGLISH_MARKETS as readonly string[]).includes(country) ? order.find((f) => f.regional && f.severity !== "info") : undefined;
  if (regionalFirst) take(regionalFirst);
  for (const f of order) {
    if (picked.length >= 3) break;
    if (picked.includes(f) || (perCat[f.category] ?? 0) >= 2) continue;
    take(f);
  }
  const top3 = picked.sort((a, b) => RANK[b.severity] - RANK[a.severity] || b.penalty - a.penalty).map((f) => f.id);

  return {
    score: total,
    categories,
    findings: out.findings,
    top3,
    regional: out.findings.filter((f) => f.regional).map((f) => f.id),
    signals: out.signals,
    flags: out.flags,
    version: 2,
  };
}

/** Points a set of findings costs. v3: read straight from the ledger. Older results: the marginal gain, caps and rounding included. */
export function recoveredPoints(score: CvScore, ids: readonly string[]): number {
  if (score.version >= 3 && score.ledger) return score.ledger.filter((l) => ids.includes(l.id) && l.category !== "E").reduce((n, l) => n + l.effective, 0);
  const remove = new Set(ids);
  const rescored = scoreFindingsV2({ findings: score.findings.filter((f) => !remove.has(f.id)), signals: score.signals, flags: score.flags, stats: {} }, "");
  return Math.max(0, rescored.score - score.score);
}

/** A missing warning is not a pass for checks the input format cannot support. */
export function isFormatCheckEvaluated(key: string, score: CvScore): boolean {
  if (score.findings.some((f) => f.id === "R-A01") || score.assessment?.extraction === "limited") return key === "text";
  const type = score.assessment?.fileType;
  if (!type || type === "text") return !["text", "columns", "graphics", "header", "length"].includes(key);
  if (type === "docx") return !["columns", "graphics", "header", "length"].includes(key);
  return true;
}
