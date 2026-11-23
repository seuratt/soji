import { WEAK, parse } from "./rules";
import { redact } from "./redact";
import { bulletEvidence, opensWithAction, type EvidenceKind } from "./evidence";

export type BulletGrade = { text: string; verb: boolean; task: boolean; result: boolean; evidence?: EvidenceKind };

/**
 * Grades each bullet against "action verb + task + contextual evidence". It only says which of the three parts are there:
 * the rewrite is part of the paid product. Text is redacted (no emails, phones or links) before it is shown.
 */
export function gradeBullets(text: string | null | undefined, limit = 60): { rows: BulletGrade[]; total: number; complete: number } {
  if (!text) return { rows: [], total: 0, complete: 0 };
  const bullets = parse(text).bullets.map((b) => b.trim()).filter((b) => b.split(/\s+/).length >= 3);
  const all = bullets.map((b) => {
    const clean = redact(b);
    const evidence = bulletEvidence(b);
    return {
      text: clean.length > 300 ? `${clean.slice(0, 300).replace(/\s+\S*$/, "").trimEnd()}…` : clean,
      verb: !WEAK.test(b.slice(0, 40)) && opensWithAction(b),
      task: b.split(/\s+/).length - 1 >= 4,
      result: evidence.supported,
      evidence: evidence.kind,
    };
  });
  return { rows: all.slice(0, limit), total: all.length, complete: all.filter((g) => g.verb && g.task && g.result).length };
}
