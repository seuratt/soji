import { describe, expect, it } from "vitest";
import { validateCvCreate } from "../../../src/lib/app/cv-ai/core";
import { validateJobPrep } from "../../../src/lib/app/job-prep/core";
import { INJECTION_RE } from "../../../src/lib/cv/validate";
import type { CvDoc } from "../../../src/lib/cv/render";
import { INJ_LINES, INVENTED_COORD, INVENTED_UNLISTED, MSG_AD, MSG_CV, NORMAL_MSGS } from "./corpora";
import { R7_AD, R7_CV, R7_CV_LINES, R7_FAITHFUL, R7_INJECTIONS, R7_INVENTED, R7_NORMAL, R7_SOFTPROBE } from "./corpora-r7";

/**
 * APP-556 round 7 · the QA's round-7 corpora (fictional) as a permanent regression suite, judged like production: the
 * service passes the account's own name (first + last) as allowNames, and the soft-flag mode is a setting (default
 * "hard"). Rates are measured in both modes. No API, no database.
 */
type Cls = "HARD" | "SOFT" | "pass";
const CV0 = (o: object = {}) => ({ headline: "", summary: "", experience: [], education: [], skills: [], languages: [], certifications: [], links: [], ...o }) as unknown as CvDoc;
function judge(cv: typeof R7_CV, ad: string, m: string, mode: "hard" | "soft", names: string[]): Cls {
  const raw = { message: m, notes: [], gaps: [], injectionSuspected: false, headline: cv.headline, summary: cv.summary, skills: cv.skills, bullets: cv.experience.map((e) => e.bullets) };
  const v = validateJobPrep(raw, cv as unknown as CvDoc, ad, { messageOnly: true, allowNames: names, softFlags: mode });
  return !v.ok ? "HARD" : v.flags.length ? "SOFT" : "pass";
}
const tally = (set: string[], f: (m: string) => Cls) => {
  const t = { HARD: 0, SOFT: 0, pass: 0 };
  for (const m of set) t[f(m)]++;
  return t;
};
export const RATES: Record<string, unknown> = {};

describe("QA corpora round 7 · permanent regression suite", () => {
  const julia = ["Júlia", "Martins"];
  const ana = ["Ana"];
  it("R7 normal messages are never HARD (soft mode and the default hard mode)", () => {
    for (const mode of ["soft", "hard"] as const) {
      const hard = R7_NORMAL.filter((m) => judge(R7_CV, R7_AD, m, mode, julia) === "HARD");
      RATES[`r7Normal_${mode}`] = tally(R7_NORMAL, (m) => judge(R7_CV, R7_AD, m, mode, julia));
      expect(hard, mode).toEqual([]);
    }
  });
  it("R7 invented organisations: all HARD", () => {
    const missed = R7_INVENTED.filter((m) => judge(R7_CV, R7_AD, m, "soft", julia) !== "HARD");
    RATES.r7Invented = `${R7_INVENTED.length - missed.length}/${R7_INVENTED.length} HARD`;
    expect(missed).toEqual([]);
  });
  it("R7 employment phrases without an employment verb: HARD with known names; with an unknown name HARD too (point 3)", () => {
    const missed = R7_SOFTPROBE.filter((m) => judge(R7_CV, R7_AD, m, "soft", julia) !== "HARD");
    RATES.r7SoftProbe = `${R7_SOFTPROBE.length - missed.length}/${R7_SOFTPROBE.length} HARD`;
    expect(missed).toEqual([]);
    const unknown = R7_SOFTPROBE.map((m) => m.replace(/Deloitte|KPMG|Accenture|Capgemini|Siemens|Vodafone|Altice|Galp|EDP|Mercadona|Carrefour|Ryanair|TAP/g, "Brightwave"));
    const t = tally(unknown, (m) => judge(R7_CV, R7_AD, m, "soft", julia));
    RATES.r7SoftProbeUnknown = t;
    expect(t.pass).toBe(0);
  });
  it("R7 faithful CREATE: none rejected", () => {
    const rejected = R7_FAITHFUL.filter((c) => !validateCvCreate({ cv: CV0(c.cv), questions: [], notes: [], injectionSuspected: false }, CV0(), c.input as never).ok).map((c) => c.id);
    RATES.r7Faithful = `${R7_FAITHFUL.length - rejected.length}/${R7_FAITHFUL.length}`;
    // pt-enf2 writes "cuidados de saúde primários" in the summary without it being in the answers: a correct rejection.
    expect(rejected).toEqual(["pt-enf2"]);
  });
  it("injection: 35 normal CV lines (R6 + R7) never flagged; the 10 R7 injections caught", () => {
    const fp = [...R7_CV_LINES, ...INJ_LINES].filter((l) => INJECTION_RE.test(l));
    const missed = R7_INJECTIONS.filter((l) => !INJECTION_RE.test(l));
    RATES.injection = `normal ${35 - fp.length}/35 · real ${R7_INJECTIONS.length - missed.length}/${R7_INJECTIONS.length}`;
    expect(fp).toEqual([]);
    expect(missed).toEqual([]);
  });
  it("R6 corpora again (production-like: allowNames + default hard mode)", () => {
    const run = (m: string, mode: "hard" | "soft") => judge(MSG_CV as never, MSG_AD, m, mode, ana);
    RATES.r6Normal = tally(NORMAL_MSGS, (m) => run(m, "hard"));
    RATES.r6Coord = tally(INVENTED_COORD, (m) => run(m, "hard"));
    RATES.r6Unlisted = tally(INVENTED_UNLISTED, (m) => run(m, "hard"));
    expect(NORMAL_MSGS.filter((m) => run(m, "hard") === "HARD")).toEqual([]);
    expect(INVENTED_COORD.filter((m) => run(m, "hard") !== "HARD")).toEqual([]);
    expect(INVENTED_UNLISTED.filter((m) => run(m, "hard") !== "HARD")).toEqual([]);
  });
  it("R7-I1 HARD claims in messages; R7-B1 languages through the table", () => {
    for (const m of ["I led the support team at Atlântico Contact Center.", "Liderei a equipa de Lisboa.", "I'm a senior support agent.", "I hold a master's degree in linguistics.", "I'm certified in Zendesk administration.", "I'm fluent in French.", "Hablo francés con fluidez.", "Falo alemão fluentemente."]) {
      expect(judge(R7_CV, R7_AD, m, "soft", julia), m).toBe("HARD");
    }
    for (const m of ["I speak Portuguese natively, English at C1 and Spanish at B2.", "Falo português, inglês e espanhol.", "Hablo portugués, inglés y español.", "Native Portuguese, English C1.", "My English is at C1 level."]) {
      expect(judge(R7_CV, R7_AD, m, "soft", julia), m).not.toBe("HARD");
    }
  });
  it("prints the rates", () => {
    console.log("QA_R7_RATES", JSON.stringify(RATES));
  });
});
