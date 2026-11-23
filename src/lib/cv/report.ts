import { ASSIST_VERB, LEAD_VERB, bulletEvidence } from "./evidence";
import { fold, parse, WEAK, type Category, type Finding } from "./rules";
import { isFormatCheckEvaluated, QUALITY_CATEGORIES, CATEGORY_MAX, type CvScore } from "./score";

/** What a check can say. "ok" only when it ran on what the input supports and found nothing; the other states never read as a pass. */
export type CheckState = "ok" | "issue" | "advisory" | "notEvaluated" | "notApplicable";
export type GroupId = "format" | "structure" | "contact" | "impact" | "language" | "fit";
export type FindingView = {
  finding: Finding;
  /** Points that really leave the score (0 for advice that is never scored). */
  points: number;
  /** Bullets or items affected, when the rule counts them: one finding, many occurrences. */
  affected?: { n: number; total: number };
  excerpts: string[];
};
export type ReportCheck = { id: string; state: CheckState; severity?: Finding["severity"]; findings: FindingView[] };
export type ReportGroup = {
  id: GroupId;
  checks: ReportCheck[];
  /** Score of this category out of its maximum, from the same ledger that makes the total. Null when not evaluated. */
  score: { score: number; max: number } | null;
  /** Points lost in this category and how many different problems caused it. */
  deducted: number;
  problems: number;
};
export type IncludedCheck = { id: string; metric?: Record<string, string | number> };
export type Report = { groups: ReportGroup[]; included: IncludedCheck[]; total: { score: number; deducted: number } };

/** Every rule appears in exactly one check, so no deduction is hidden and none is counted twice. */
export const CHECKS: { group: GroupId; id: string; rules: string[] }[] = [
  { group: "format", id: "parse", rules: ["R-A01", "R-A06"] },
  { group: "format", id: "design", rules: ["R-A02", "R-A03", "R-A05"] },
  { group: "format", id: "length", rules: ["R-A04"] },
  { group: "format", id: "size", rules: ["R-A08"] },
  { group: "format", id: "filename", rules: ["R-A07"] },
  { group: "structure", id: "essential", rules: ["R-B01", "R-B04"] },
  { group: "structure", id: "order", rules: ["R-B02"] },
  { group: "structure", id: "dates", rules: ["R-B03", "R-B05"] },
  { group: "structure", id: "oldDates", rules: ["R-B06"] },
  { group: "structure", id: "gaps", rules: ["R-B07"] },
  { group: "contact", id: "contact", rules: ["R-C01"] },
  { group: "contact", id: "personal", rules: ["R-C02", "R-C03", "R-C04", "R-C05"] },
  { group: "contact", id: "links", rules: ["R-C06"] },
  { group: "contact", id: "declaration", rules: ["R-C07"] },
  { group: "impact", id: "impact", rules: ["R-D01"] },
  { group: "impact", id: "weak", rules: ["R-D02"] },
  { group: "impact", id: "long", rules: ["R-D03"] },
  { group: "impact", id: "repetition", rules: ["R-D04", "R-D06"] },
  { group: "impact", id: "verbs", rules: ["R-D05"] },
  { group: "impact", id: "consistency", rules: ["R-D07", "R-D08"] },
  { group: "language", id: "language", rules: ["R-F01"] },
  { group: "language", id: "spelling", rules: ["R-F02", "R-F06"] },
  { group: "language", id: "style", rules: ["R-F03", "R-F04", "R-F05"] },
  { group: "fit", id: "remote", rules: ["R-E01"] },
  { group: "fit", id: "expert", rules: ["R-E02"] },
  { group: "fit", id: "ai", rules: ["R-E03"] },
  { group: "fit", id: "english", rules: ["R-E04"] },
  { group: "fit", id: "availability", rules: ["R-E05"] },
  { group: "fit", id: "samples", rules: ["R-E06"] },
];
export const GROUP_CATEGORY: Record<GroupId, Category> = { format: "A", structure: "B", contact: "C", impact: "D", language: "F", fit: "E" };

const STOP = new Set("about after also been being between both during each from have into more most other over such than that their them then there these they this those through under very were what when where which while with within would your across using used based support team work works working including".split(" "));

/** Content words repeated across the bullets (six times or more), shown next to the repetition check. Counts only; says nothing about quality. */
export function repeatedWords(text: string | null, top = 3): { word: string; n: number }[] {
  if (!text) return [];
  const counts = new Map<string, number>();
  for (const b of parse(text).bullets) for (const w of fold(b).match(/[a-z]{5,}/g) ?? []) if (!STOP.has(w)) counts.set(w, (counts.get(w) ?? 0) + 1);
  return [...counts.entries()].filter(([, n]) => n >= 6).sort((a, b) => b[1] - a[1]).slice(0, top).map(([word, n]) => ({ word, n }));
}

type Input = {
  analysis: CvScore & { cvLanguage: string; stats?: Record<string, number> };
  text: string | null;
  fileType: "pdf" | "docx" | "text";
  fileName: string | null;
};

const short = (s: string, n = 150) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, "")}…` : s);

/**
 * The one list the page shows: every check with its state, severity, points and affected items. The points come from the score's ledger,
 * so the sum of what is shown is exactly what was taken off the total. A check that did not run is "not evaluated", never "ok".
 */
export function buildReport(i: Input): Report {
  const a = i.analysis;
  const ledger = a.ledger ?? [];
  const bullets = i.text ? parse(i.text).bullets : [];
  const supported = ["en", "pt", "es"].includes(a.cvLanguage);
  const impactEvaluated = supported && a.assessment?.impact === "basic";
  const fitMode = a.fit?.mode ?? "none";
  const spellRan = (a.stats?.spellChecked ?? 0) === 1;
  const fmt = (key: string) => !isFormatCheckEvaluated(key, a);

  const excerpts = (id: string): string[] => {
    if (id === "R-D01") return bullets.filter((b) => !bulletEvidence(b).supported).slice(0, 3).map((b) => short(b));
    if (id === "R-D02") return bullets.filter((b) => WEAK.test(b)).slice(0, 3).map((b) => short(b));
    if (id === "R-D03") return bullets.filter((b) => b.split(/\s+/).length > 40).slice(0, 3).map((b) => short(b));
    return [];
  };
  const view = (f: Finding): FindingView => {
    const p = (f.params ?? {}) as Record<string, number | string>;
    const total = Number(p.total);
    const n = Number(p.without ?? p.n);
    const countable = ["R-D01", "R-D02", "R-D03"].includes(f.id) && Number.isFinite(n) && n > 0;
    return { finding: f, points: ledger.find((l) => l.id === f.id)?.effective ?? 0, affected: countable ? { n, total: Number.isFinite(total) ? total : n } : undefined, excerpts: excerpts(f.id) };
  };

  // Why a check did not run: the input cannot support it, or it does not apply to this goal.
  const skip = (group: GroupId, id: string): CheckState | null => {
    if (group === "fit") {
      if (fitMode === "none") return "notEvaluated";
      if (id === "ai" && fitMode !== "ai") return "notApplicable";
    }
    if (group === "format" && id === "design" && fmt("columns")) return "notEvaluated";
    if (group === "format" && id === "filename" && (!i.fileName || i.fileType === "text")) return "notEvaluated";
    if (group === "format" && id === "size" && i.fileType === "text") return "notEvaluated";
    if (group === "format" && id === "length" && fmt("length")) return "notEvaluated";
    if (group === "impact" && ["impact", "weak", "long", "verbs", "consistency"].includes(id) && !impactEvaluated) return "notEvaluated";
    if (group === "impact" && id === "repetition" && !supported) return "notEvaluated";
    if (group === "language" && id === "spelling" && !spellRan) return "notEvaluated";
    if (group === "language" && ["style"].includes(id) && !supported) return "notEvaluated";
    return null;
  };

  const groupIds: GroupId[] = ["format", "structure", "contact", "impact", "language", "fit"];
  const groups: ReportGroup[] = groupIds.map((g) => {
    const checks: ReportCheck[] = CHECKS.filter((c) => c.group === g).map((c) => {
      const findings = a.findings.filter((f) => c.rules.includes(f.id)).map(view);
      // A check the input cannot support says "not evaluated", unless a rule already fired on it: a finding is always shown, never hidden behind a skip.
      const s = findings.length === 0 ? skip(g, c.id) : null;
      if (s) return { id: c.id, state: s, findings: [] };
      const scored = findings.filter((v) => !v.finding.advisory && v.points > 0);
      const sev = (["critical", "warning", "info"] as const).find((x) => scored.some((v) => v.finding.severity === x));
      return { id: c.id, state: scored.length ? "issue" : findings.length ? "advisory" : "ok", severity: sev, findings };
    });
    const cat = GROUP_CATEGORY[g];
    const evaluated = g === "fit" ? fitMode !== "none" : true;
    const deducted = ledger.filter((l) => l.category === cat).reduce((n, l) => n + l.effective, 0);
    return {
      id: g,
      checks,
      score: evaluated ? { score: a.categories[cat].score, max: CATEGORY_MAX[cat] } : null,
      deducted,
      problems: checks.filter((c) => c.state === "issue").length,
    };
  });

  const lead = bullets.filter((b) => LEAD_VERB.test(b)).length;
  const support = bullets.filter((b) => ASSIST_VERB.test(b) && !LEAD_VERB.test(b)).length;
  const withNumber = bullets.filter((b) => bulletEvidence(b).quantified).length;
  const included: IncludedCheck[] = [
    { id: "credibility", metric: { n: withNumber, total: bullets.length } },
    { id: "interview" },
    { id: "ownership", metric: { lead, support } },
    { id: "skillgap" },
    { id: "hardskills" },
    { id: "softskills" },
    { id: "title" },
  ];
  const deducted = QUALITY_CATEGORIES.reduce((n, c) => n + ledger.filter((l) => l.category === c).reduce((m, l) => m + l.effective, 0), 0);
  return { groups, included, total: { score: a.score, deducted } };
}
