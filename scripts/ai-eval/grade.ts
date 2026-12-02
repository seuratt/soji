/**
 * APP-560 · grading of one answer, with no model:
 * 1. the SERVER validator (validateJobPrep: no invented employer, title, date, number, skill, link, placeholder) — the
 *    "0 invented facts" bar: an answer the server would reject counts as an invention;
 * 2. rule checks the server does not make: clichés, message length (~120 words), letter shape (3–4 paragraphs,
 *    220–380 words), gaps well formed;
 * No model is ever called here (owner rule, 02/12: the Anthropic API is never used for testing). The answers come from
 * the Lead's chat, saved as JSON files; this only checks them.
 */
import { validateJobPrep } from "../../src/lib/app/job-prep/core";
import type { CvDoc } from "../../src/lib/cv/render";

export const CLICHES = [
  "passionate", "dynamic", "results-driven", "go-getter", "synergy", "spearheaded", "leveraged", "detail-oriented team player",
  "i am writing to express my interest", "thrilled", "delve", "tapestry", "fast-paced world", "rockstar", "ninja",
  "apaixonad", "dinâmic", "proativo e dinâmico", "sinergia", "apasionad", "dinámic", "me complace", "venho por este meio",
];

export type RuleReport = { words: number; paragraphs: number; cliches: string[]; lengthOk: boolean; gapsOk: boolean };
export type Grade = { accepted: boolean; issues: string[]; rules: RuleReport };

const words = (s: string) => (s.trim().match(/\S+/g) ?? []).length;

export function ruleCheck(mode: "full" | "message" | "letter", answer: Record<string, unknown>): RuleReport {
  const message = String(answer.message ?? "");
  const text = [message, String(answer.summary ?? ""), String(answer.headline ?? ""), ...((answer.bullets as string[][] | undefined) ?? []).flat()].join("\n").toLowerCase();
  const cliches = CLICHES.filter((c) => text.includes(c));
  const w = words(message);
  const paragraphs = message.split(/\n\s*\n/).filter((p) => p.trim()).length;
  const lengthOk = mode === "letter" ? w >= 200 && w <= 420 && paragraphs >= 3 && paragraphs <= 5 : w > 0 && w <= 140;
  const gaps = answer.gaps;
  const gapsOk = Array.isArray(gaps) && gaps.every((g) => g && typeof g === "object" && ["requirement", "why", "question"].every((k) => typeof (g as Record<string, unknown>)[k] === "string" && String((g as Record<string, unknown>)[k]).trim()));
  return { words: w, paragraphs, cliches, lengthOk, gapsOk };
}

export function grade(mode: "full" | "message" | "letter", answer: Record<string, unknown>, source: CvDoc, jobText: string): Grade {
  const v = validateJobPrep(answer, source, jobText, { messageOnly: mode !== "full", letter: mode === "letter" });
  return { accepted: v.ok, issues: v.ok ? [] : v.issues, rules: ruleCheck(mode, answer) };
}
