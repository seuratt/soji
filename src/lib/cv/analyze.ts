import type { ExtractResult } from "./extract";
import { detectLanguage } from "./lang";
import { parse, runRules } from "./rules";
import { scoreFindings, type CvScore } from "./score";
import type { TargetField } from "./constants";

export type CvAnalysis = CvScore & { cvLanguage: string; stats: Record<string, number> };

export function analyzeCv(extract: ExtractResult, opts: { field: TargetField; country: string; fileType: "pdf" | "docx" | "text"; fileName?: string | null; fileSize?: number | null; goal?: "ai_training" | "remote_general" | "both" | "unsure" | null; typos?: { words: string[]; count: number } | null }): CvAnalysis {
  const cvLanguage = detectLanguage(extract.text);
  const out = runRules({ extract, field: opts.field, cvLanguage, fileType: opts.fileType, fileName: opts.fileName, fileSize: opts.fileSize, goal: opts.goal, typos: opts.typos });
  const supportedLanguage = ["en", "pt", "es"].includes(cvLanguage);
  return {
    ...scoreFindings(out, opts.country), cvLanguage, stats: out.stats,
    assessment: {
      extraction: !extract.hasTextLayer || extract.flags.includes("truncated") ? "limited" : opts.fileType === "text" ? "text_only" : "parsed",
      impact: !supportedLanguage ? "unsupported" : parse(extract.text).bullets.length < 3 ? "insufficient" : "basic",
      language: supportedLanguage ? "basic" : "unsupported",
      fileType: opts.fileType,
    },
  };
}
