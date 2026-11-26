import type { CvPrefs } from "./prefs";
import { fill, type cvMessages } from "./i18n";
import type { MatchReason } from "./match";

type M = ReturnType<typeof cvMessages>;

/** Short name of the goal ("AI training & RLHF"), or the generic target when there is none to name. */
export function goalShort(m: M, prefs: CvPrefs | null) {
  const w = m.cv.wizard;
  if (prefs?.goal === "ai_training") return w.goals.ai_training.replace(/\s*\(.*\)\s*$/, "");
  if (prefs?.goal === "remote_general") return w.goals.remote_general;
  return m.cv.tiers.targetGeneric;
}

/** What the CV is tailored to, only from what the person chose: goal and first role. */
export function cvTarget(m: M, prefs: CvPrefs | null) {
  if (!prefs) return m.cv.tiers.targetGeneric;
  const role = prefs.roleTypes[0] as keyof typeof m.cv.wizard.roles | undefined;
  return [goalShort(m, prefs), role ? m.cv.wizard.roles[role] : null].filter(Boolean).join(" · ");
}

export function regionName(code: string, locale: string) {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** The factors that scored, one per item ("AI training", "RLHF: ranking & evaluation", "open to Portugal", "English"). */
export function matchReasonList(m: M, rs: MatchReason, locale: string): string[] {
  const w = m.cv.wizard;
  const mt = m.cv.matches;
  return [
    rs.goal ? mt.reason[rs.goal] : null,
    rs.role ? w.roles[rs.role as keyof typeof w.roles] : null,
    rs.country === "worldwide" ? mt.reason.worldwide : rs.country ? fill(mt.reason.country, { country: regionName(rs.country, locale) }) : null,
    rs.language ? (w.langs[rs.language as keyof typeof w.langs] ?? rs.language) : null,
    rs.type ? mt.reason.type : null,
    rs.pay ? mt.reason.pay : null,
  ].filter((x): x is string => !!x);
}

/** "AI training · RLHF: ranking & evaluation · open to Portugal · English": only the factors that scored. */
export function matchReasonText(m: M, rs: MatchReason, locale: string) {
  return matchReasonList(m, rs, locale).join(" · ");
}
