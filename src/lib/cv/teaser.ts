import { WEAK, parse } from "./rules";
import { redact } from "./redact";
import { bulletEvidence } from "./evidence";

export type Teaser = { before: string; noNumber: boolean; weakOpening: boolean };

/** The person's own weakest bullet (no number, weak opening, long). Null when the text has nothing eligible: no teaser is better than an invented one. */
export function weakestBullet(text: string | null | undefined): Teaser | null {
  if (!text) return null;
  const { bullets } = parse(text);
  let best: { b: string; score: number; noNumber: boolean; weak: boolean } | null = null;
  for (const raw of bullets) {
    const b = raw.trim();
    const words = b.split(/\s+/).length;
    if (words < 6 || words > 60) continue;
    const noNumber = !bulletEvidence(b).supported;
    const weak = WEAK.test(b);
    const score = (noNumber ? 2 : 0) + (weak ? 2 : 0) + Math.min(words, 30) / 30;
    if (!noNumber && !weak) continue;
    if (!best || score > best.score) best = { b, score, noNumber, weak };
  }
  if (!best) return null;
  const clean = redact(best.b);
  return { before: clean.length > 240 ? `${clean.slice(0, 240).replace(/\s+\S*$/, "").trimEnd()}…` : clean, noNumber: best.noNumber, weakOpening: best.weak };
}

/** Small, reversible edits only. Never add an outcome, a metric or stronger ownership than the source. */
export function rewriteBullet(before: string, cvLanguage: string): string | null {
  if (cvLanguage !== "en" || /…$/.test(before.trim())) return null;
  const original = before.replace(/[.;,\s]+$/, "").trim();
  if (!original) return null;
  const past: Record<string, string> = {
    reviewing: "reviewed", writing: "wrote", leading: "led", running: "ran", building: "built",
    designing: "designed", managing: "managed", creating: "created", testing: "tested", evaluating: "evaluated",
  };
  const direct = original.replace(/^(responsible for|duties included)\s+/i, "");
  const words = direct.split(/\s+/);
  let out = original;
  if (direct !== original && past[words[0].toLowerCase()]) {
    out = [past[words[0].toLowerCase()], ...words.slice(1)].join(" ");
    out = out.replace(/\band helping with\b/g, "and helped with");
  }
  // Keep the assisting role; "helped write" is not "owned" or "wrote".
  out = out.replace(/^helped with writing\b/i, "helped write");
  out = out.charAt(0).toUpperCase() + out.slice(1);
  return out === original ? null : `${out}.`;
}
