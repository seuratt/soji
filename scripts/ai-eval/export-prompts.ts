/**
 * APP-560 · writes, for every case (fixture × real role × mode), the EXACT request the worker would send: model, effort,
 * the frozen system prompt, the user turn and the output JSON schema. Owner rule (02/12): the Anthropic API is never used
 * for testing — the Lead runs these prompts in chat and saves each answer as scripts/ai-eval/answers/<case id>.json.
 * No network, no key.
 *   npx tsx scripts/ai-eval/export-prompts.ts [--modes full,message] [--limit 10]   → scripts/ai-eval/prompts/
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { systemPrompt, userPayload } from "../ai-worker/prompts";
import { schemaFor } from "../ai-worker/schemas";
import type { JobPrepItem, TaskKind } from "../ai-worker/types";
import { buildCases, loadSnapshot, type EvalCase } from "./cases";

const here = path.dirname(fileURLToPath(import.meta.url));
export const kindOfMode = (m: EvalCase["mode"]): TaskKind => (m === "full" ? "JOB_PREP" : m === "message" ? "MESSAGE" : "LETTER");

/** The request for one case, exactly as the worker builds it (models per Pedro A1, effort medium). */
export function caseRequest(c: EvalCase) {
  const kind = kindOfMode(c.mode);
  return {
    caseId: c.id,
    model: kind === "JOB_PREP" ? "claude-opus-5-5" : "claude-sonnet-5-5",
    effort: "medium",
    system: systemPrompt(kind, c.item.instructions.rules),
    user: userPayload(kind, c.item),
    outputSchema: schemaFor(kind),
  };
}

/** A chat-ready text: what to paste, and how to save the answer. */
export function chatText(c: EvalCase): string {
  const r = caseRequest(c);
  return [
    `# ${r.caseId}`,
    `Model: ${r.model} · effort: ${r.effort}`,
    "",
    "## System",
    r.system,
    "",
    "## User",
    r.user,
    "",
    "## Answer format (JSON only, matching this schema)",
    JSON.stringify(r.outputSchema),
    "",
    `Save the JSON answer as scripts/ai-eval/answers/${r.caseId}.json`,
  ].join("\n");
}

if (process.argv[1]?.endsWith("export-prompts.ts")) {
  const args = process.argv.slice(2);
  const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const modes = (opt("--modes") ?? "full,message,letter").split(",").filter((m): m is JobPrepItem["mode"] => ["full", "message", "letter"].includes(m));
  let cases = buildCases(loadSnapshot(), modes);
  const limit = Number(opt("--limit"));
  if (Number.isInteger(limit) && limit > 0) cases = cases.slice(0, limit);
  const dir = path.join(here, "prompts");
  mkdirSync(dir, { recursive: true });
  for (const c of cases) {
    writeFileSync(path.join(dir, `${c.id}.json`), JSON.stringify(caseRequest(c), null, 1));
    writeFileSync(path.join(dir, `${c.id}.md`), chatText(c));
  }
  console.log(`${cases.length} prompts written to scripts/ai-eval/prompts/ (run them in the Lead's chat; save answers in scripts/ai-eval/answers/)`);
}
