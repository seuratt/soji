/**
 * APP-560 · writes, for every case (fixture × real role × mode), the EXACT request the worker would send: model, effort,
 * the frozen system prompt, the user turn and the output JSON schema. Owner rule (02/12): the Anthropic API is never used
 * for testing — the Lead runs these prompts in chat and saves each answer as scripts/ai-eval/answers/<case id>.json.
 * No network, no key.
 *   npx tsx scripts/ai-eval/export-prompts.ts [--kinds JOB_PREP,REVIEW,CREATE] [--limit 10]   → scripts/ai-eval/prompts/
 * Round 9 · `--verify` also writes <case id>.verify.md for every case with a saved answer: the Haiku 5.5 verifier prompt
 * (frozen system + the same input the server builds), so the Lead can run the second pass in chat too.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildParams, buildVerifierParams, requestSettings } from "../ai-worker/params";
import { cvVerifierInput, jobPrepVerifierInput } from "../../src/lib/app/ai/verifier-input";
import type { CvDoc } from "../../src/lib/cv/render";
import { systemPrompt, userPayload } from "../ai-worker/prompts";
import type { TaskKind } from "../ai-worker/types";
import { allCases, loadSnapshot, type AnyCase, type EvalCase } from "./cases";

const here = path.dirname(fileURLToPath(import.meta.url));
export const kindOfMode = (m: EvalCase["mode"]): TaskKind => (m === "full" ? "JOB_PREP" : m === "message" ? "MESSAGE" : "LETTER");
export const kindOfCase = (c: AnyCase): TaskKind => (c.queue === "JOB_PREP" ? kindOfMode(c.mode) : c.kind);

/**
 * M6 · the request for one case, EXACTLY as the worker builds it: buildParams with the same settings (models per Pedro A1,
 * AI_EFFORT_* / AI_MAX_TOKENS_* from the environment, adaptive thinking, cache_control, structured output schema, refusal
 * fallbacks). Nothing here can send it: params.ts has no SDK import.
 */
export function caseRequest(c: AnyCase, env: Record<string, string | undefined> = process.env) {
  const kind = kindOfCase(c);
  const params = buildParams(requestSettings(env), { kind, system: systemPrompt(kind, c.item.instructions.rules), messages: [{ role: "user", content: [{ type: "text", text: userPayload(kind, c.item) }] }] });
  return {
    caseId: c.id,
    model: params.model,
    effort: params.output_config?.effort ?? "medium",
    system: systemPrompt(kind, c.item.instructions.rules),
    user: userPayload(kind, c.item),
    outputSchema: (params.output_config?.format as { schema?: unknown } | undefined)?.schema,
    params,
  };
}

/** A chat-ready text: what to paste, and how to save the answer. */
export function chatText(c: AnyCase): string {
  const r = caseRequest(c);
  return [
    `# ${r.caseId}`,
    `Model: ${r.model} · effort: ${r.effort} · max_tokens: ${r.params.max_tokens} · thinking: adaptive`,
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

/**
 * Round 9 · the verifier request for one case and one answer, EXACTLY as the worker builds it (buildVerifierParams) from the
 * input the server builds (verifier-input.ts, shared with the precheck routes). Without an answer the output is a slot.
 */
export function verifierRequest(c: AnyCase, answer?: unknown, env: Record<string, string | undefined> = process.env) {
  const input =
    c.queue === "JOB_PREP"
      ? jobPrepVerifierInput(c.item.cv as CvDoc, c.item.job.text, answer, c.mode !== "full", c.item.note)
      : cvVerifierInput(c.kind, c.item.doc as CvDoc, c.answers ?? null, answer);
  if (answer === undefined) input.output = "<paste the output to check here>";
  const params = buildVerifierParams(requestSettings(env), input);
  const system = (params.system as { text: string }[])[0]!.text;
  return { caseId: c.id, model: params.model, effort: params.output_config?.effort ?? "low", system, user: JSON.stringify(input), outputSchema: (params.output_config?.format as { schema?: unknown } | undefined)?.schema, params };
}

export function verifierChatText(c: AnyCase, answer?: unknown): string {
  const r = verifierRequest(c, answer);
  return [
    `# ${r.caseId} · verifier`,
    `Model: ${r.model} · effort: ${r.effort} · max_tokens: ${r.params.max_tokens}`,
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
    `Save the JSON answer as scripts/ai-eval/answers/${r.caseId}.verify.json`,
  ].join("\n");
}

if (process.argv[1]?.endsWith("export-prompts.ts")) {
  const args = process.argv.slice(2);
  const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  // --kinds JOB_PREP,MESSAGE,LETTER,REVIEW,LANGUAGE,CREATE (default: all)
  const kinds = (opt("--kinds") ?? "JOB_PREP,MESSAGE,LETTER,REVIEW,LANGUAGE,CREATE").split(",");
  let cases = allCases(loadSnapshot()).filter((c) => kinds.includes(kindOfCase(c)));
  const limit = Number(opt("--limit"));
  if (Number.isInteger(limit) && limit > 0) cases = cases.slice(0, limit);
  const dir = path.join(here, "prompts");
  mkdirSync(dir, { recursive: true });
  for (const c of cases) {
    writeFileSync(path.join(dir, `${c.id}.json`), JSON.stringify(caseRequest(c), null, 1));
    writeFileSync(path.join(dir, `${c.id}.md`), chatText(c));
    if (args.includes("--verify")) {
      const answerFile = path.join(here, "answers", `${c.id}.json`);
      const answer = existsSync(answerFile) ? JSON.parse(readFileSync(answerFile, "utf8")) : undefined;
      writeFileSync(path.join(dir, `${c.id}.verify.md`), verifierChatText(c, answer));
    }
  }
  console.log(`${cases.length} prompts written to scripts/ai-eval/prompts/ (run them in the Lead's chat; save answers in scripts/ai-eval/answers/)`);
}
