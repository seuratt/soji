import type { CvAnalysisResultT, TailoredCvT } from "./schema";
import { fold } from "./rules";

type Doc = CvAnalysisResultT["improvedCv"];

/** The positions 0..n-1, each exactly once. Anything else is not a reordering. */
export const isPermutation = (order: number[], n: number) => order.length === n && new Set(order).size === n && order.every((i) => Number.isInteger(i) && i >= 0 && i < n);

const same = (a: string, b: string) => fold(a).replace(/[^a-z0-9]+/g, "") === fold(b).replace(/[^a-z0-9]+/g, "");

/**
 * The CV for one role: the main CV with the version's headline, summary and skills, its reworded bullets in their places, and its bullet order.
 * Everything else (roles, dates, employers, education, languages, links) is the main CV's. A rewrite or order that does not fit the main CV is ignored,
 * so applying a version never throws and never moves text to a place it does not belong. A bullet the customer has edited since is theirs: the
 * rewrite is only applied where the bullet still reads as the one the version was written for.
 */
export function applyVariant(base: Doc, v: Pick<TailoredCvT, "headline" | "summary" | "skills" | "bulletRewrites" | "bulletOrder">): Doc {
  const experience = base.experience.map((role, ri) => {
    const bullets = role.bullets.map((b, bi) => v.bulletRewrites.find((r) => r.role === ri && r.bullet === bi && same(r.before, b))?.text ?? b);
    const order = v.bulletOrder.find((o) => o.role === ri)?.order;
    return { ...role, bullets: order && isPermutation(order, bullets.length) ? order.map((i) => bullets[i]) : bullets };
  });
  return { ...base, headline: v.headline || base.headline, summary: v.summary || base.summary, skills: v.skills.length ? v.skills : base.skills, experience };
}
