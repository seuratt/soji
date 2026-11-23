import { bulletEvidence, opensWithAction } from "./evidence";
import { impactFinding, isTitleLike, parse } from "./rules";
import { scoreFindings, type CvScore } from "./score";

export type FixLang = "en" | "pt" | "es";
export type FixInput = {
  bullet: string;
  kind: "volume" | "change";
  n: string;
  unit?: string;
  per?: "total" | "day" | "week" | "month" | "year";
  approx?: boolean;
  direction?: "reduce" | "increase";
  measure?: string;
};

const WORDS = {
  en: { about: "about", total: "in total", day: "per day", week: "per week", month: "per month", year: "per year", reduce: "reducing", increase: "increasing", by: "by" },
  pt: { about: "cerca de", total: "no total", day: "por dia", week: "por semana", month: "por mês", year: "por ano", reduce: "reduzindo", increase: "aumentando", by: "em" },
  es: { about: "unas", total: "en total", day: "al día", week: "a la semana", month: "al mes", year: "al año", reduce: "reduciendo", increase: "aumentando", by: "en" },
} as const;

const NUMBER = /^\d{1,3}(?:[.,]\d{3})*(?:[.,]\d+)?$|^\d+(?:[.,]\d+)?$/;
const WORD = /^[\p{L}][\p{L}\s'’-]{1,39}$/u;
const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** From a list of bullets: the ones without evidence that read like a sentence (8 to 45 words), those opening with a verb first. */
export function evidenceBullets(bullets: string[], limit = 3): string[] {
  return bullets
    .map(clean)
    .filter((b) => !isTitleLike(b) && !bulletEvidence(b).supported && b.split(/\s+/).length >= 8 && b.split(/\s+/).length <= 45)
    .sort((a, b) => Number(opensWithAction(b)) - Number(opensWithAction(a)))
    .slice(0, limit);
}

/** The person's weakest bullets without evidence, read from the CV text. */
export function evidenceCandidates(text: string | null | undefined, limit = 3): string[] {
  return text ? evidenceBullets(parse(text).bullets, limit) : [];
}

/**
 * The sentence for a bullet, built from what the person typed and nothing else: no number comes from us. Returns null when the input is not usable.
 * The unit and the period stay exactly as given, so an ambiguous "1k" cannot turn into "1,000 per month" without the person saying so.
 */
export function buildSentence(f: FixInput, lang: FixLang): string | null {
  const w = WORDS[lang];
  const base = clean(f.bullet).replace(/[\s.;,]+$/, "");
  const n = clean(f.n);
  if (!base || !NUMBER.test(n) || !(parseFloat(n.replace(/[.,](?=\d{3}\b)/g, "").replace(",", ".")) > 0)) return null;
  if (f.kind === "volume") {
    const unit = clean(f.unit ?? "");
    if (!WORD.test(unit) || !f.per || !(f.per in w)) return null;
    return `${base}, ${f.approx ? `${w.about} ` : ""}${n} ${unit} ${w[f.per]}.`;
  }
  const measure = clean(f.measure ?? "");
  if (!WORD.test(measure) || (f.direction !== "reduce" && f.direction !== "increase")) return null;
  return `${base}, ${f.approx ? `${w.about} ` : ""}${w[f.direction]} ${measure} ${w.by} ${n}%.`;
}

/** What the new sentences would change in the score, using the same rules and ledger as a new check. Stores nothing. */
export function previewFixes(analysis: CvScore, text: string, fixes: { bullet: string; sentence: string }[]) {
  const bullets = parse(text).bullets.map(clean);
  const next = bullets.map((b) => fixes.find((f) => clean(f.bullet) === b)?.sentence ?? b);
  const supported = next.filter((b) => bulletEvidence(b).supported).length;
  const d01 = bullets.length >= 3 ? impactFinding(supported, bullets.length) : null;
  const findings = [...analysis.findings.filter((f) => f.id !== "R-D01"), ...(d01 ? [d01] : [])];
  const after = scoreFindings({ findings, signals: analysis.signals, flags: analysis.flags, stats: {}, fit: analysis.fit?.mode }, "");
  return {
    score: after.score,
    delta: Math.max(0, after.score - analysis.score),
    resolved: !d01,
    accepted: fixes.filter((f) => bulletEvidence(f.sentence).supported).length,
  };
}
