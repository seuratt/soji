import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cvAiBlock, cvDisplayLabel, nextCopyLabel, type AiState } from "./cv-rows";
import { CV_V2_COPY, removeConsequence } from "./copy-cv-v2";

const ai = (o: Partial<AiState> = {}): AiState => ({ visible: true, enabled: true, can: true, trialBlocked: false, quotaLeft: 3, quotaLimit: 10, consented: true, ...o });
const v = (o: { reviewable?: boolean; ai?: { status: "QUEUED" | "CLAIMED" | "FAILED"; kind: "REVIEW" | "LANGUAGE" } | null } = {}) => ({ reviewable: true, ai: null, ...o });

describe("cvAiBlock (APP-530: AI actions explain why instead of being greyed out)", () => {
  it("can run with a paid plan, the flag on, quota left and a reviewable version", () => {
    expect(cvAiBlock(ai(), v())).toBeNull();
    expect(cvAiBlock(ai(), v({ ai: { status: "FAILED", kind: "REVIEW" } }))).toBeNull();
  });
  it("gives the reason in the order the person can act on it", () => {
    expect(cvAiBlock(ai({ trialBlocked: true, can: false, quotaLeft: 0 }), v({ reviewable: false }))).toBe("trial");
    expect(cvAiBlock(ai({ can: false, enabled: false }), v())).toBe("free");
    expect(cvAiBlock(ai({ enabled: false, quotaLeft: 0 }), v())).toBe("soon");
    expect(cvAiBlock(ai(), v({ ai: { status: "QUEUED", kind: "REVIEW" }, reviewable: false }))).toBe("busy");
    expect(cvAiBlock(ai({ quotaLeft: 0 }), v({ reviewable: false }))).toBe("not_reviewable");
    expect(cvAiBlock(ai({ quotaLeft: 0 }), v())).toBe("quota");
  });
});

describe("removeConsequence (delete CV AlertDialog)", () => {
  it("says how many applications lose their CV, and that it can't be undone", () => {
    const pt = CV_V2_COPY.pt.remove;
    expect(removeConsequence(pt, 0)).toBe("Não dá para desfazer.");
    expect(removeConsequence(pt, 1)).toBe("Está ligado a 1 candidatura, que fica sem CV. Não dá para desfazer.");
    expect(removeConsequence(pt, 3)).toBe("Está ligado a 3 candidaturas, que ficam sem CV. Não dá para desfazer.");
    for (const l of ["en", "es"] as const) expect(removeConsequence(CV_V2_COPY[l].remove, 2)).toContain("2");
  });
});

describe("no “Market Match” in the v2 App (APP-530)", () => {
  it("renames the weekly service's “Market Match · {job}” labels for display", () => {
    expect(cvDisplayLabel("Market Match · Especialista em IA", "Preparado com IA")).toBe("Preparado com IA · Especialista em IA");
    expect(cvDisplayLabel("market match - QA", "Prepared with AI")).toBe("Prepared with AI · QA");
    expect(cvDisplayLabel("Market Match", "Preparado com IA")).toBe("Preparado com IA");
    expect(cvDisplayLabel("CV base · FR", "Preparado com IA")).toBe("CV base · FR");
    expect(cvDisplayLabel("O meu Market Match favorito", "x")).toBe("O meu Market Match favorito");
  });
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : /\.(tsx?|css)$/.test(f) && !/\.test\.tsx?$/.test(f) ? [p] : [];
    });
  it("neither the v2 screens nor the v2 CV copy show it", () => {
    const root = join(process.cwd(), "src");
    const hits = [...files(join(root, "components/app/v2")), join(root, "lib/app/copy-cv-v2.ts")].filter((p) => {
      const text = readFileSync(p, "utf8").split("\n").filter((line) => !/^\s*(\*|\/\/)/.test(line)); // comments may name the old feature
      return text.some((line) => /market\s*match/i.test(line));
    });
    expect(hits).toEqual([]);
  });
});

describe("nextCopyLabel (duplicate names, APP-530 QA M4)", () => {
  it("counts up instead of stacking suffixes", () => {
    expect(nextCopyLabel("CV base", ["CV base"])).toBe("CV base (2)");
    expect(nextCopyLabel("CV base", ["CV base", "CV base (2)"])).toBe("CV base (3)");
    expect(nextCopyLabel("CV base (2)", ["CV base", "CV base (2)"])).toBe("CV base (3)");
    expect(nextCopyLabel("CV base", ["CV base", "CV base (5)", "Outro"])).toBe("CV base (6)");
  });
  it("treats regex characters in names literally and keeps 80 characters", () => {
    expect(nextCopyLabel("QA (C++) · EN", ["QA (C++) · EN"])).toBe("QA (C++) · EN (2)");
    const long = "x".repeat(80);
    const out = nextCopyLabel(long, [long]);
    expect(out).toHaveLength(80);
    expect(out.endsWith(" (2)")).toBe(true);
  });
});
