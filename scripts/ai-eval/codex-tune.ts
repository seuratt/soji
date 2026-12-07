/**
 * Codex provider · offline tuning harness. Runs the REAL worker prompts through the Codex provider (codex exec, logged in
 * with the owner's ChatGPT/Codex subscription) on the 8 fictitious CVs of codex-fixtures.ts against public roles from
 * jobs.snapshot.json, writes every answer for human review and runs the deterministic checks (the server validators +
 * clichés, length, gaps: grade.ts).
 *
 * Owner rule (02/12): the Anthropic API is NEVER used for tests. This script imports no Anthropic client or key (the M6
 * guard in eval.test.ts walks every import of this folder), the Codex child gets an allow-listed environment with no
 * Claude key, and there is no fallback here: a Codex failure is written down as such. It refuses to run unless CODEX_BIN
 * is set explicitly (exit 2, no default binary) and answers `--version`. CODEX_SOCKET is ignored: the harness always spawns
 * the CLI itself, never through the production soji-codex runner.
 *
 *   CODEX_BIN=codex CODEX_MODEL=<model> npx tsx scripts/ai-eval/codex-tune.ts [--kinds JOB_PREP,MESSAGE,LETTER,REVIEW,LANGUAGE]
 *     [--limit 10] [--only cx-designer-pt] [--reask] [--out scripts/ai-eval/codex-out/<stamp>]
 * --reask: when the checks reject an answer, ask once more with the same rejection note the worker would send.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { cvAiRules } from "../../src/lib/app/cv-ai/core";
import { JOB_PREP_RULES } from "../../src/lib/app/job-prep/core";
import type { CvDoc } from "../../src/lib/cv/render";
import { CodexFailure, codexClient, codexPreflight } from "../ai-worker/codex";
import { loadCodexConfig } from "../ai-worker/codex-config";
import { redactItem } from "../ai-worker/privacy";
import { rejectionNote, systemPrompt, userPayload } from "../ai-worker/prompts";
import { toContract } from "../ai-worker/schemas";
import type { CvAiItem, JobPrepItem, TaskKind } from "../ai-worker/types";
import { loadSnapshot } from "./cases";
import { CODEX_FIXTURES } from "./codex-fixtures";
import type { CvEvalCase } from "./cv-cases";
import { grade, gradeCv, type Grade } from "./grade";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT = '{"headline":string,"summary":string,"skills":string[],"bullets":string[][],"message":string,"notes":string[],"gaps":[...],"injectionSuspected":boolean}';
const TARGET: Record<string, string> = { pt: "en", en: "pt", es: "en" };

type TuneCase = { id: string; kind: TaskKind; item: JobPrepItem | CvAiItem; check: (answer: Record<string, unknown>) => Grade };

export function buildTuneCases(kinds: TaskKind[]): TuneCase[] {
  const snap = loadSnapshot();
  const out: TuneCase[] = [];
  for (const f of CODEX_FIXTURES) {
    const modes = [["JOB_PREP", "full"], ["MESSAGE", "message"], ["LETTER", "letter"]] as const;
    f.jobs.forEach((ref, j) => {
      const job = snap[ref];
      if (!job) return;
      for (const [kind, mode] of modes) {
        // Every mode on the first role; the full preparation only on the others (keeps the set reviewable).
        if (!kinds.includes(kind) || (j > 0 && kind !== "JOB_PREP")) continue;
        const id = `${f.id}__${ref.replace(/[^\w-]+/g, "_")}__${mode}`;
        const item: JobPrepItem = { id, mode, docLanguage: f.docLanguage, messageLanguage: f.messageLanguage, note: null, job, cv: f.cv, instructions: { rules: JOB_PREP_RULES, output: OUTPUT } };
        out.push({ id, kind, item, check: (a) => grade(mode, a, f.cv as unknown as CvDoc, job.text) });
      }
    });
    for (const kind of ["REVIEW", "LANGUAGE"] as const) {
      if (!kinds.includes(kind)) continue;
      const id = `${f.id}__${kind.toLowerCase()}`;
      const doc = { ...f.cv, links: [] };
      const item: CvAiItem = {
        id, kind, locale: f.messageLanguage, docLocale: f.docLanguage, targetLocale: kind === "LANGUAGE" ? TARGET[f.docLanguage] ?? "en" : null,
        profile: { targetRoles: [], languages: [], country: null }, doc, engine: null, instructions: { rules: cvAiRules(kind) },
      };
      const c: CvEvalCase = { queue: "CV_AI", id, area: f.area, kind, item, source: doc };
      out.push({ id, kind, item, check: (a) => gradeCv(c, a) });
    }
  }
  return out;
}

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
};

async function main() {
  // Worker QA 5 · the harness needs an explicit CODEX_BIN (no silent default) and always runs in-process: CODEX_SOCKET is
  // ignored here (it is the production runner's door, never a tuning target).
  if (!process.env.CODEX_BIN?.trim()) {
    console.error("[codex-tune] set CODEX_BIN to the Codex CLI to use (e.g. CODEX_BIN=codex). No CV was sent.");
    process.exit(2);
  }
  const cfg = { ...loadCodexConfig(process.env), socket: "" };
  const pre = await codexPreflight(cfg);
  if (!pre.ok) {
    console.error(`[codex-tune] start-up check failed (${pre.kind ?? "error"}${pre.detail ? `: ${pre.detail}` : ""}): install the Codex CLI, log in, or set CODEX_MODEL. No CV was sent.`);
    process.exit(2);
  }
  const kinds = (arg("kinds") ?? "JOB_PREP,MESSAGE,LETTER,REVIEW,LANGUAGE").split(",").map((k) => k.trim().toUpperCase()) as TaskKind[];
  const only = arg("only");
  const limit = Number(arg("limit") ?? 0);
  let cases = buildTuneCases(kinds).filter((c) => !only || c.id.startsWith(only));
  if (limit > 0) cases = cases.slice(0, limit);
  const out = path.resolve(arg("out") ?? path.join(here, "codex-out", new Date().toISOString().replace(/[:.]/g, "-")));
  mkdirSync(out, { recursive: true });
  console.log(`[codex-tune] ${pre.version} · model=${cfg.model || "default"} · ${cases.length} case(s) → ${out}`);

  const codex = codexClient(cfg, { disable: pre.disable });
  const rows: string[] = [];
  for (const c of cases) {
    const item = redactItem(c.item);
    const system = systemPrompt(c.kind, item.instructions.rules);
    const messages: BetaMessageParam[] = [{ role: "user", content: [{ type: "text", text: userPayload(c.kind, item) }] }];
    const rounds: unknown[] = [];
    let status = "error";
    let g: Grade | undefined;
    for (let round = 0; round < (process.argv.includes("--reask") ? 2 : 1); round++) {
      const t0 = Date.now();
      try {
        const r = await codex.run({ kind: c.kind, system, messages });
        const contract = toContract(c.kind, r.json!, c.item);
        g = c.check(contract);
        rounds.push({ round, ms: Date.now() - t0, calls: r.calls, answer: r.json, contract, grade: g });
        status = g.accepted && !g.rules.cliches.length && g.rules.lengthOk && g.rules.gapsOk ? "pass" : g.accepted ? "rules" : "rejected";
        if (g.accepted) break;
        messages.push({ role: "assistant", content: [{ type: "text", text: JSON.stringify(r.json) }] }, { role: "user", content: [{ type: "text", text: rejectionNote(g.issues) }] });
      } catch (e) {
        status = e instanceof CodexFailure ? `codex_${e.kind}` : "error";
        rounds.push({ round, ms: Date.now() - t0, failure: status, calls: e instanceof CodexFailure ? e.calls : [] });
        break;
      }
    }
    writeFileSync(path.join(out, `${c.id}.json`), JSON.stringify({ caseId: c.id, kind: c.kind, status, source: c.item, rounds }, null, 2));
    rows.push(`| ${c.id} | ${c.kind} | ${status} | ${g ? g.issues.join(", ") || "-" : "-"} | ${g ? g.rules.cliches.join(", ") || "-" : "-"} | ${g ? `${g.rules.words}w ${g.rules.lengthOk ? "ok" : "off"}` : "-"} |`);
    console.log(`[codex-tune] ${c.id} ${status}`);
    if (status === "codex_limit" || status === "codex_auth" || status === "codex_missing") {
      console.error(`[codex-tune] stopping: ${status}`);
      break;
    }
  }
  const pass = rows.filter((r) => r.includes("| pass |")).length;
  writeFileSync(
    path.join(out, "summary.md"),
    [`# Codex tuning run`, "", `${pre.version} · model ${cfg.model || "default"} · ${pass}/${rows.length} pass (accepted by the server checks, no clichés, length and gaps ok)`, "", "| case | kind | status | server issues | clichés | length |", "|---|---|---|---|---|---|", ...rows, ""].join("\n"),
  );
  console.log(`[codex-tune] ${pass}/${rows.length} pass · review ${out}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) void main();
