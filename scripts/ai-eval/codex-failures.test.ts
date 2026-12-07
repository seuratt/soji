/**
 * Codex tuning (07/12) · replays the 8 answers the full Codex run (gpt-6.1-sol, 47 cases, --reask) rejected, through the
 * same path the worker uses (codexNormalize → toContract → the server validator in grade.ts). No model is called.
 * - false positives of the validator (fixed in fact-mentions.ts) and the Codex gaps overflow (codexNormalize) now pass;
 * - answers where the model really wrote an unsupported skill phrase stay rejected (the Codex prompt is the fix there).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { unknownNames } from "../../src/lib/app/job-prep/core";
import { stringsIn } from "../../src/lib/cv/pii";
import type { CvDoc } from "../../src/lib/cv/render";
import { codexNormalize, GAPS_MAX, toContract } from "../ai-worker/schemas";
import type { JobPrepItem, TaskKind } from "../ai-worker/types";
import { grade } from "./grade";

type Case = { caseId: string; kind: TaskKind; mode: "full" | "message" | "letter"; cv: CvDoc; jobText: string; rounds: Record<string, unknown>[] };
const here = path.dirname(fileURLToPath(import.meta.url));
const { cases } = JSON.parse(readFileSync(path.join(here, "codex-failures-2026-12-07.json"), "utf8")) as { cases: Case[] };
const byId = (prefix: string) => cases.find((c) => c.caseId.startsWith(prefix))!;

function replay(c: Case, round = 0) {
  const item = { cv: c.cv, job: { title: "", company: "", text: c.jobText } } as unknown as JobPrepItem;
  const contract = toContract(c.kind, codexNormalize(c.kind, c.rounds[round]!), item);
  return { contract, grade: grade(c.mode, contract, c.cv, c.jobText) };
}
/** The unsupported names/skill phrases of the message and change texts (what fired message_new_name). */
function flagged(c: Case, contract: Record<string, unknown>): string[] {
  const known = [...stringsIn({ ...c.cv, links: [] }), c.jobText].join("\n");
  const changes = (contract.changes as { why: string; after: string }[] | undefined) ?? [];
  const texts = [String(contract.message ?? ""), ...(c.mode === "full" ? changes.map((x) => `${x.why}\n${x.after}`) : [])];
  return texts.flatMap((t) => unknownNames(t, known));
}

describe("Codex run 2026-12-07 · the 8 rejected answers", () => {
  it("has the 8 saved cases", () => expect(cases).toHaveLength(8));

  describe("schema: gaps over the server's 8 (Codex path trims them)", () => {
    for (const id of ["cx-designer-pt__tech_senior-product-designer-ashby", "cx-support-pt__tech_customer-support-engineer", "cx-translator-pt__tech_data-annotation-specialist"]) {
      it(id, () => {
        const c = byId(id);
        expect((c.rounds[0]!.gaps as unknown[]).length).toBeGreaterThan(GAPS_MAX);
        const { contract, grade: g } = replay(c);
        expect((contract.gaps as unknown[]).length).toBe(GAPS_MAX);
        expect(g.issues).toEqual([]);
        expect(g.accepted).toBe(true);
      });
    }
    it("leaves 8 or fewer gaps and the CV kinds untouched", () => {
      const json = { gaps: [1, 2, 3] };
      expect(codexNormalize("JOB_PREP", json)).toBe(json);
      const many = { gaps: Array.from({ length: 12 }, (_, i) => i) };
      expect(codexNormalize("REVIEW", many)).toBe(many);
      expect((codexNormalize("LETTER", many).gaps as number[])).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    });
  });

  describe("message_new_name: validator false positives, now accepted", () => {
    it("shopify full · 'rewrote queries' (a past verb is never the skill's describing word)", () => {
      const { grade: g } = replay(byId("cx-developer-en__mercor-shopify-sql-expert__full"));
      expect(g.accepted).toBe(true);
    });
    it("elevenlabs letter round 0 · 'English-to-European' Portuguese is a language pair, not a name", () => {
      const { grade: g } = replay(byId("cx-translator-pt__tech_translator-linguist-freelance-elevenlabs"));
      expect(g.accepted).toBe(true);
    });
    it("ashby full · 'vosso design' (a possessive) and cohere full · 'Rever traduções' (= Revisão de traduções)", () => {
      const ashby = byId("cx-designer-pt__tech_senior-product-designer-ashby");
      const cohere = byId("cx-translator-pt__tech_data-annotation-specialist");
      expect(flagged(ashby, replay(ashby).contract)).toEqual([]);
      expect(flagged(cohere, replay(cohere).contract)).toEqual([]);
    });
    it("elevenlabs letter round 1 · 'artificial intelligence' when the ad says 'AI-assisted' (owner decision: same term)", () => {
      const c = byId("cx-translator-pt__tech_translator-linguist-freelance-elevenlabs");
      const { contract, grade: g } = replay(c, 1);
      expect(flagged(c, contract)).toEqual([]);
      expect(g.accepted).toBe(true);
    });
  });

  describe("message_new_name: the model wrote a skill phrase the CV and ad lack (stays rejected; Codex prompt fix)", () => {
    it("micro1 full · 'API' singular now matches 'REST APIs', but 'concrete development' still fires", () => {
      const c = byId("cx-developer-en__micro1-software-engineer__full");
      const { contract, grade: g } = replay(c);
      expect(g.issues).toEqual(["message_new_name"]);
      expect(flagged(c, contract)).toEqual(["concrete development"]);
    });
    it("micro1 letter · 'database queries' (the CV says 'queries' and 'SQL')", () => {
      const c = byId("cx-developer-en__micro1-software-engineer__letter");
      const { contract, grade: g } = replay(c);
      expect(g.issues).toEqual(["message_new_name"]);
      expect(flagged(c, contract)).toEqual(["database queries"]);
    });
    it("mercor designer letter · 'análise dos percursos' (an English ad paraphrased into a new PT skill phrase)", () => {
      const c = byId("cx-designer-pt__mercor-ux-ui-product-designer-uk__letter");
      const { contract, grade: g } = replay(c);
      expect(g.issues).toEqual(["message_new_name"]);
      expect(flagged(c, contract)).toEqual(["analise percursos"]);
    });
  });
});

describe("the fact-check fixes stay narrow", () => {
  const cv = "Backend developer. Built REST APIs in FastAPI. Revisão de traduções para agências.";
  it("still rejects invented tools, phrases and names", () => {
    expect(unknownNames("I built Kafka pipelines and APIs.", cv)).toContain("kafka");
    expect(unknownNames("Também fiz análise de mercados.", cv)).toEqual(["analise mercados"]);
    expect(unknownNames("I rewrote data pipelines.", cv)).toEqual(["data pipelines"]);
    expect(unknownNames("I did data engineering for the team.", cv)).toEqual(["data engineering"]);
  });
  it("accepts the plural/singular, review-verb, possessive and language-pair forms", () => {
    expect(unknownNames("I enjoy API work.", cv)).toEqual([]);
    expect(unknownNames("Rever traduções.", cv)).toEqual([]);
    expect(unknownNames("Gostava de ajudar no vosso design.", "Designer de produto. Design de interfaces.")).toEqual([]);
  });
});

describe("AI ↔ artificial intelligence (owner decision 07/12): one term, nothing more", () => {
  const ad = "Translator/Linguist · ElevenLabs\n\nYou will edit AI-assisted translations.";
  it("an 'AI' in the source allows the spelled-out term in EN/PT/ES, and the other way round", () => {
    expect(unknownNames("I have not edited translations produced with artificial intelligence.", ad)).toEqual([]);
    expect(unknownNames("Nunca revi traduções feitas com inteligência artificial.", ad)).toEqual([]);
    expect(unknownNames("Nunca revisé traducciones hechas con inteligencia artificial.", "Edición de textos con IA.")).toEqual([]);
    expect(unknownNames("I reviewed AI-assisted translations.", "Reviewed translations made with artificial intelligence.")).toEqual([]);
    expect(unknownNames("I know artificial intelligence tools.", "Experiência com inteligência artificial.")).toEqual([]);
  });
  it("is exact: lowercase Portuguese 'ia' (a verb) supports nothing, and related phrases are still rejected", () => {
    expect(unknownNames("I have artificial intelligence experience.", "Eu ia todos os dias ao escritório.")).toEqual(["artificial intelligence"]);
    expect(unknownNames("I worked on machine learning models.", ad)).toContain("machine learning");
    expect(unknownNames("I did data engineering for AI.", ad)).toEqual(["data engineering"]);
    expect(unknownNames("I have artificial intelligence experience.", "Translator. Trados and memoQ.")).toEqual(["artificial intelligence"]);
  });
});

describe("QA 530554e · repros that must stay rejected", () => {
  const flaggedIn = (answer: string, source: string) => unknownNames(answer, source).map((x) => x.toLowerCase());
  describe("1 · singular/plural only for an all-caps acronym with the same acronym + s in the source", () => {
    const source = "Join our team in a dynamic environment. Our product reacts fast…\nCustomer care at Loja Azul.";
    for (const tool of ["Teams", "Dynamics", "React"]) {
      it(`${tool} (source: team / dynamic / reacts)`, () => expect(flaggedIn(`In my work I used ${tool} every day.`, source)).toContain(tool.toLowerCase()));
    }
    const pairs: [string, string][] = [
      ["Word", "I count words for clients."], ["Segment", "I sorted customer segments."], ["Node", "I mapped network nodes."],
      ["Docker", "I managed the dockers at the port."], ["Spring", "I installed springs in mattresses."], ["Excel", "Excels at customer care."],
      ["Greenhouse", "I worked in greenhouses."], ["Office", "I cleaned offices."], ["Airflow", "I checked airflows in buildings."],
      ["Flask", "I washed lab flasks."], ["Pandas", "I fed the panda at the zoo."], ["Jenkins", "Reports for Mr Jenkin."], ["SASS", "I used SAS for reports."],
    ];
    for (const [tool, cv] of pairs) {
      it(`${tool} (CV: "${cv}")`, () => expect(flaggedIn(`In my work I used ${tool} every day.`, cv)).toContain(tool.toLowerCase()));
    }
    it("still accepts API ↔ APIs and LLM ↔ LLMs", () => {
      expect(unknownNames("I used an API and an LLM.", "Built REST APIs and evaluated LLMs.")).toEqual([]);
    });
  });
  describe("2 · a possessive after a PT/ES skill noun: the next word is checked", () => {
    const cv = "Assistente comercial. Atendimento a clientes e faturação.";
    it.each([
      ["No meu trabalho fiz a gestão das minhas campanhas de marketing.", "gestao campanhas"],
      ["En mi trabajo hice el desarrollo de mis aplicaciones móviles.", "desarrollo aplicaciones"],
      ["No trabalho fiz análise das minhas métricas de vendas.", "analise metricas"],
      ["No trabalho fiz análise dos seus dados financeiros.", "analise dados"],
    ])("%s", (answer, phrase) => expect(unknownNames(answer, cv)).toContain(phrase));
    it("'vosso design' still passes", () => {
      expect(unknownNames("Gostava de ajudar no vosso design.", "Designer de produto. Design de interfaces.")).toEqual([]);
    });
  });
  describe("3 · 'IA' counts as AI only in a Portuguese/Spanish/French line", () => {
    it.each(["Office · Des Moines, IA · Remote", "Member of the Internal Audit (IA) team."])("%s", (source) => {
      expect(unknownNames("I have artificial intelligence experience.", source)).toEqual(["artificial intelligence"]);
    });
    it("'Edición de textos con IA' still supports it", () => {
      expect(unknownNames("I have artificial intelligence experience.", "Edición de textos con IA.")).toEqual([]);
    });
  });
  describe("4 · reset/reread are not past verbs", () => {
    it("built reset automation", () => expect(unknownNames("I built reset automation for the team.", "Support agent. Password tickets.")).toContain("reset automation"));
    it("rewrote queries still passes", () => expect(unknownNames("I rewrote queries.", "Rewriting slow queries.")).toEqual([]));
  });
});
