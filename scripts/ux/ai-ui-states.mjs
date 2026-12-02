#!/usr/bin/env node
/**
 * APP-557/558 capture helper: fake AI results in the LOCAL queue for the test accounts (app.test = "pro", qa-f1-percurso =
 * "trial"), so the screenshot bank can show every state of the AI UI. The AI is never called. Refuses any non-local database.
 *
 *   node scripts/ux/ai-ui-states.mjs up <state...>
 *   node scripts/ux/ai-ui-states.mjs down        # restores everything, then compares with the snapshot taken before `up`
 *
 * States:
 *   base        cv_ai_enabled = true; the trial account's free week open 5 more days
 *   trialfresh  the trial account's READY preparation marked FAILED (its one preparation unused)
 *   trialused   puts that preparation back to READY (the free week used)
 *   review      READY CV + message preparation (gaps, worker reasons, 2 contacts removed) on mercor-management-consulting-expert
 *   letter      READY cover letter on the same role
 *   fr          READY preparation in French (CV decided as a whole) on mercor-accounting-expert
 *   improve     AI_REVIEW version (+ READY request with reasons) from the seeded Portuguese CV; prints its id
 *   hidecv      app.test's CV versions and uploaded file moved to a placeholder account (CV page without a CV)
 *   expbullets  app.test's profile experiences get two bullets (so "Criar o meu CV" can reach the review step)
 *   notverified the review's preparation also says the verifier could not check it (after `review`)
 *
 * Safety: the first `up` takes a snapshot of everything these states can touch (both accounts' plan/trial/consent fields,
 * CV versions, uploaded file, profile experiences, preparations, CV AI requests, applications, notifications, and the
 * `cv_ai_enabled` setting). `down` undoes each change it recorded, then takes the snapshot again and exits with code 1,
 * listing every difference, if the account is not exactly as it was. The state lives in scripts/ux/.ai-ui-state.json
 * (git-ignored); after a failed check it is kept as .ai-ui-state.failed.json.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import prismaPkg from "@prisma/client";

const { PrismaClient, Prisma } = prismaPkg;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
dotenv.config({ path: path.join(ROOT, ".env"), quiet: true });
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) {
  console.error("Refusing: DATABASE_URL is not a local database.");
  process.exit(1);
}
const STATE = process.env.AI_UI_STATE ?? path.join(HERE, ".ai-ui-state.json");
const db = new PrismaClient();
const st = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : { snapshot: null, created: {}, moved: null, setting: undefined, trial: null, trialPrep: null, exp: null };
const save = () => writeFileSync(STATE, JSON.stringify(st, null, 2));
const pro = await db.academyLearner.findUniqueOrThrow({ where: { email: "app.test@example.test" } });
const trial = await db.academyLearner.findUniqueOrThrow({ where: { email: "qa-f1-percurso@example.test" } });
const ACCOUNTS = [pro.id, trial.id];
const JOB = "mercor-management-consulting-expert";
const JOB_FR = "mercor-accounting-expert";
const add = (k, id) => {
  (st.created[k] ??= []).push(id);
  save();
};
const monday = () => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
};
const hash = (v) => createHash("sha256").update(JSON.stringify(v ?? null)).digest("hex").slice(0, 16);
const iso = (d) => (d ? new Date(d).toISOString() : null);

/** Everything the states can touch, in a stable, comparable shape (no updatedAt: moving rows back bumps it). */
async function snapshot() {
  const by = { accountId: { in: ACCOUNTS } };
  const [learners, versions, files, exps, preps, reqs, apps, notes, setting] = await Promise.all([
    db.academyLearner.findMany({ where: { id: { in: ACCOUNTS } }, orderBy: { id: "asc" } }),
    db.cvVersion.findMany({ where: by, orderBy: { id: "asc" } }),
    db.proCvFile.findMany({ where: by, orderBy: { accountId: "asc" } }),
    db.proExperience.findMany({ where: by, orderBy: { id: "asc" } }),
    db.jobPrep.findMany({ where: by, orderBy: { id: "asc" } }),
    db.aiCvRequest.findMany({ where: by, orderBy: { id: "asc" } }),
    db.proApplication.findMany({ where: by, orderBy: { id: "asc" } }),
    db.appNotification.count({ where: { accountId: { in: ACCOUNTS } } }),
    db.appSetting.findUnique({ where: { key: "cv_ai_enabled" } }),
  ]);
  return {
    learners: learners.map((l) => ({ id: l.id, plan: l.plan, trialEndsAt: iso(l.trialEndsAt), currentPeriodEnd: iso(l.currentPeriodEnd), trialUsedAt: iso(l.trialUsedAt), jobPrepConsentAt: iso(l.jobPrepConsentAt), cvAiConsentAt: iso(l.cvAiConsentAt) })),
    versions: versions.map((v) => ({ id: v.id, accountId: v.accountId, source: v.source, label: v.label, locale: v.locale, doc: hash(v.doc), aiDoc: hash(v.aiDoc), aiDeclined: hash(v.aiDeclined), parentId: v.parentId, score: v.score })),
    files: files.map((f) => ({ accountId: f.accountId, id: f.id })),
    experiences: exps.map((e) => ({ id: e.id, bullets: hash(e.bullets) })),
    preps: preps.map((p) => ({ id: p.id, status: p.status, kind: p.kind, message: hash(p.message), gapAnswers: hash(p.gapAnswers) })),
    requests: reqs.map((r) => ({ id: r.id, status: r.status, kind: r.kind })),
    applications: apps.map((a) => ({ id: a.id, status: a.status, cvVersionId: a.cvVersionId, preparedMessage: hash(a.preparedMessage) })),
    notifications: notes,
    setting: setting?.value ?? null,
  };
}
function diff(a, b, at = "") {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (a && b && typeof a === "object" && typeof b === "object") {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].flatMap((k) => diff(a[k], b[k], at ? `${at}.${k}` : k));
  }
  return [`${at || "(root)"}: ${JSON.stringify(a)} → ${JSON.stringify(b)}`];
}

const src = {
  headline: "Consultor de gestão",
  summary: "Consultor com experiência em análise de processos e apoio a equipas de operações.",
  skills: ["Excel", "Análise de processos", "Apresentações", "Gestão de stakeholders"],
  experience: [
    { title: "Consultor júnior", company: "Acme Consulting", location: "Lisboa", start: "2021", end: "Atual", bullets: ["Analisei processos de compras de clientes", "Preparei apresentações para a direção", "Apoiei a equipa de operações no dia a dia"] },
    { title: "Assistente de operações", company: "Loja Norte", location: "Porto", start: "2019", end: "2021", bullets: ["Atendia clientes na loja", "Organizava o inventário semanal"] },
  ],
  education: [{ institution: "Universidade do Porto", degree: "Licenciatura em Gestão", year: "2019" }],
  languages: [{ language: "Português", level: "Nativo" }, { language: "Inglês", level: "C1" }],
  certifications: [],
  links: [],
};
const tailored = {
  ...src,
  headline: "Consultor de gestão com foco em processos e operações",
  summary: "Consultor de gestão que analisa processos de compras e operações e transforma o que encontra em apresentações claras para a direção.",
  skills: ["Análise de processos", "Gestão de stakeholders", "Apresentações", "Excel"],
  experience: [{ ...src.experience[0], bullets: ["Analisei processos de compras de clientes e propus melhorias", "Preparei apresentações para a direção com as conclusões", "Apoiei a equipa de operações no dia a dia"] }, src.experience[1]],
};
async function baseVersion() {
  let id = (st.created.version ?? [])[0];
  if (!id) {
    id = (await db.cvVersion.create({ data: { accountId: pro.id, label: "CV · Consultoria", source: "MANUAL", locale: "pt", doc: src, score: 61, scoreAt: new Date() } })).id;
    add("version", id);
  }
  return id;
}

const cmd = process.argv[2];
const want = process.argv.slice(3);
if (cmd === "up") {
  if (!st.snapshot) {
    st.snapshot = await snapshot();
    save();
  }
  if (want.includes("base")) {
    if (st.setting === undefined) st.setting = (await db.appSetting.findUnique({ where: { key: "cv_ai_enabled" } }))?.value ?? null;
    if (!st.trial) st.trial = { trialEndsAt: iso(trial.trialEndsAt) };
    save();
    await db.appSetting.upsert({ where: { key: "cv_ai_enabled" }, create: { key: "cv_ai_enabled", value: "true" }, update: { value: "true" } });
    await db.academyLearner.update({ where: { id: trial.id }, data: { trialEndsAt: new Date(Date.now() + 5 * 86_400_000) } });
  }
  if (want.includes("trialfresh")) {
    const p = await db.jobPrep.findFirst({ where: { accountId: trial.id, status: "READY" } });
    if (p && !st.trialPrep) {
      st.trialPrep = { id: p.id, status: p.status };
      save();
      await db.jobPrep.update({ where: { id: p.id }, data: { status: "FAILED" } });
    }
  }
  if (want.includes("trialused") && st.trialPrep) await db.jobPrep.update({ where: { id: st.trialPrep.id }, data: { status: st.trialPrep.status } });
  if (want.includes("review") && !(st.created.prep ?? []).length) {
    const base = await baseVersion();
    const ai = await db.cvVersion.create({ data: { accountId: pro.id, label: "Management Consulting Expert · Mercor", source: "AI_JOB", jobId: JOB, locale: "pt", doc: tailored, aiDoc: tailored, parentId: base, score: 74, scoreAt: new Date() } });
    add("version", ai.id);
    const prep = await db.jobPrep.create({
      data: {
        accountId: pro.id, jobRef: JOB, jobTitle: "Management Consulting Expert", company: "Mercor", versionId: base, status: "READY", weekOf: monday(), resultVersionId: ai.id, language: "pt", finishedAt: new Date(), redactions: 2,
        message: "Olá, sou consultor de gestão na Acme Consulting, onde analiso processos de compras de clientes e preparo apresentações para a direção. Antes, na Loja Norte, organizava o inventário semanal e atendia clientes. Trabalhei num projeto com a Deloitte e a Joana Silva recomendou-me. Gostava de pôr esta experiência em processos e operações ao serviço da Mercor como Management Consulting Expert.",
        report: {
          notes: ["Se usaste modelos financeiros, junta-os às competências."],
          gaps: [
            { requirement: "Modelação financeira", why: "O anúncio pede modelos financeiros; o CV fala de análise de processos, não de modelos.", question: "A vaga pede modelação financeira e o teu CV não mostra. Tens?" },
            { requirement: "SQL", why: "O anúncio refere consultas a bases de dados; o CV não fala de SQL.", question: "A vaga pede SQL e o teu CV não mostra. Tens?" },
          ],
          changes: [
            { field: "headline", before: "Consultor de gestão", after: tailored.headline, why: "A vaga pede consultoria de processos e operações, como no projeto com a Deloitte." },
            { field: "summary", before: src.summary, after: tailored.summary, why: "Mostra logo a análise de processos e as apresentações à direção, que o anúncio pede." },
            { field: "skills", before: "Excel", after: "Análise de processos", why: "Pus primeiro as competências que a vaga nomeia." },
            { field: "bullet", role: 0, bullet: 0, before: "Analisei processos de compras de clientes", after: "Analisei processos de compras de clientes e propus melhorias", why: "O anúncio fala de propor melhorias." },
          ],
          flags: [
            { text: "Deloitte", reason: "unknown_org" },
            { text: "Joana Silva", reason: "unknown_name" },
          ],
        },
        gapAnswers: [{ requirement: "Modelação financeira", has: true, where: "Na Acme, modelos de custos em Excel para dois clientes" }],
      },
    });
    add("prep", prep.id);
  }
  if (want.includes("letter") && !(st.created.letter ?? []).length) {
    const base = await baseVersion();
    const l = await db.jobPrep.create({
      data: {
        accountId: pro.id, jobRef: JOB, jobTitle: "Management Consulting Expert", company: "Mercor", versionId: base, status: "READY", kind: "LETTER", weekOf: monday(), language: "pt", finishedAt: new Date(),
        report: { notes: [], gaps: [], changes: [], flags: [{ text: "Joana Silva", reason: "unknown_name" }] },
        message:
          "Escrevo para me candidatar à função de Management Consulting Expert na Mercor, por sugestão da Joana Silva.\n\nNa Acme Consulting analiso processos de compras de clientes e preparo apresentações para a direção, o que me obriga a transformar dados dispersos em conclusões claras e acionáveis.\n\nNo dia a dia apoio a equipa de operações, e antes, na Loja Norte, organizava o inventário semanal e atendia clientes. Essa base prática ajuda-me a perceber como as decisões chegam ao terreno.\n\nTerei todo o gosto em conversar sobre como esta experiência pode ser útil à Mercor.",
      },
    });
    add("letter", l.id);
    console.log("letter", l.id);
  }
  if (want.includes("fr") && !(st.created.frprep ?? []).length) {
    const base = await baseVersion();
    const fr = { ...src, headline: "Consultant en gestion · processus et opérations", summary: "Consultant en gestion qui analyse les processus d'achat et présente ses conclusions à la direction.", skills: ["Analyse des processus", "Gestion des parties prenantes", "Présentations", "Excel"], experience: [{ ...src.experience[0], bullets: ["J'ai analysé les processus d'achat des clients", "J'ai préparé des présentations pour la direction", "J'ai soutenu l'équipe des opérations au quotidien"] }, { ...src.experience[1], bullets: ["Je servais les clients en magasin", "J'organisais l'inventaire hebdomadaire"] }] };
    const ai = await db.cvVersion.create({ data: { accountId: pro.id, label: "Accounting Expert · Mercor", source: "AI_JOB", jobId: JOB_FR, locale: "fr", doc: fr, aiDoc: fr, parentId: base } });
    add("version", ai.id);
    const prep = await db.jobPrep.create({ data: { accountId: pro.id, jobRef: JOB_FR, jobTitle: "Accounting Expert", company: "Mercor", versionId: base, status: "READY", weekOf: monday(), resultVersionId: ai.id, language: "fr", finishedAt: new Date(), message: "Bonjour, je suis consultant en gestion chez Acme Consulting, où j'analyse les processus d'achat des clients et prépare des présentations pour la direction.", report: { notes: [], gaps: [], changes: [] } } });
    add("frprep", prep.id);
  }
  if (want.includes("notverified")) {
    // The verifier could not check the review's text (Haiku error): the review shows the gentle "revê-o" line.
    for (const id of st.created.prep ?? []) {
      const p = await db.jobPrep.findUnique({ where: { id }, select: { report: true } });
      const flags = [...(p?.report?.flags ?? []).filter((f) => f.reason !== "not_verified"), { text: "not verified", reason: "not_verified" }];
      await db.jobPrep.update({ where: { id }, data: { report: { ...(p?.report ?? {}), flags } } });
    }
  }
  if (want.includes("improve") && !(st.created.request ?? []).length) {
    const parentId = await baseVersion();
    const parent = await db.cvVersion.findUniqueOrThrow({ where: { id: parentId } });
    const pdoc = parent.doc;
    const better = { ...pdoc, headline: `${pdoc.headline || "Profissional"} · apoio ao cliente remoto`.slice(0, 150), summary: `${(pdoc.summary || "").trim()} Comunicação clara por escrito e foco na resolução à primeira.`.trim(), experience: pdoc.experience.map((e, i) => (i === 0 ? { ...e, bullets: [...e.bullets].reverse() } : e)) };
    const req = await db.aiCvRequest.create({
      data: { accountId: pro.id, versionId: parent.id, kind: "REVIEW", status: "READY", weekOf: monday(), finishedAt: new Date(), report: { changes: [{ field: "headline", before: pdoc.headline || "", after: better.headline, why: "Diz o tipo de trabalho que procuras logo no título." }, { field: "summary", before: pdoc.summary || "", after: better.summary, why: "Junta o que mostras melhor no CV a uma frase concreta." }], notes: ["Junta números reais aos pontos, se os souberes."] } },
    });
    add("request", req.id);
    const v = await db.cvVersion.create({ data: { accountId: pro.id, label: `${parent.label} · Revisto com IA`, source: "AI_REVIEW", locale: parent.locale, doc: better, aiDoc: better, parentId: parent.id, aiRequestId: req.id, score: Math.min(100, (parent.score ?? 60) + 6), scoreAt: new Date() } });
    add("version", v.id);
    await db.aiCvRequest.update({ where: { id: req.id }, data: { resultVersionId: v.id } });
    console.log("improve version", v.id);
  }
  if (want.includes("hidecv") && !st.moved) {
    const ids = (await db.cvVersion.findMany({ where: { accountId: pro.id }, select: { id: true } })).map((x) => x.id);
    const file = await db.proCvFile.findUnique({ where: { accountId: pro.id }, select: { accountId: true } });
    st.moved = { ids, file: !!file, aside: `aside-${pro.id}` };
    save();
    await db.cvVersion.updateMany({ where: { id: { in: ids } }, data: { accountId: st.moved.aside } });
    if (file) await db.proCvFile.update({ where: { accountId: pro.id }, data: { accountId: st.moved.aside } });
  }
  if (want.includes("expbullets") && !st.exp) {
    const rows = await db.proExperience.findMany({ where: { accountId: pro.id } });
    // Recorded before the change: `null` (SQL NULL) and [] are restored as they were.
    st.exp = rows.map((r) => ({ id: r.id, bullets: r.bullets ?? null, wasNull: r.bullets === null }));
    save();
    for (const r of rows) if (!Array.isArray(r.bullets) || !r.bullets.length) await db.proExperience.update({ where: { id: r.id }, data: { bullets: ["Anotei imagens médicas para treino de modelos", "Revi o trabalho de outros anotadores"] } });
  }
  console.log("up", want.join(","));
} else if (cmd === "down") {
  if (!st.snapshot) {
    console.log("Nothing to undo (no state).");
    process.exit(0);
  }
  if (st.moved) {
    await db.cvVersion.updateMany({ where: { id: { in: st.moved.ids } }, data: { accountId: pro.id } });
    if (st.moved.file) await db.proCvFile.update({ where: { accountId: st.moved.aside }, data: { accountId: pro.id } });
  }
  for (const e of st.exp ?? []) await db.proExperience.update({ where: { id: e.id }, data: { bullets: e.wasNull ? Prisma.DbNull : e.bullets } });
  const preps = [...(st.created.prep ?? []), ...(st.created.letter ?? []), ...(st.created.frprep ?? [])];
  await db.jobPrep.deleteMany({ where: { id: { in: preps } } });
  await db.aiCvRequest.deleteMany({ where: { id: { in: st.created.request ?? [] } } });
  const vs = st.created.version ?? [];
  await db.proApplication.updateMany({ where: { cvVersionId: { in: vs } }, data: { cvVersionId: null } });
  await db.cvVersion.deleteMany({ where: { id: { in: vs } } });
  if (st.trialPrep) await db.jobPrep.update({ where: { id: st.trialPrep.id }, data: { status: st.trialPrep.status } });
  if (st.trial) await db.academyLearner.update({ where: { id: trial.id }, data: { trialEndsAt: st.trial.trialEndsAt ? new Date(st.trial.trialEndsAt) : null } });
  if (st.setting !== undefined) {
    if (st.setting === null) await db.appSetting.deleteMany({ where: { key: "cv_ai_enabled" } });
    else await db.appSetting.update({ where: { key: "cv_ai_enabled" }, data: { value: st.setting } });
  }
  // Self-check: the accounts must be exactly as they were before the first `up`.
  const differences = diff(st.snapshot, await snapshot());
  if (differences.length) {
    console.error(`RESTORE CHECK FAILED: ${differences.length} difference(s) against the snapshot taken before \`up\`:`);
    for (const d of differences) console.error(`  - ${d}`);
    renameSync(STATE, STATE.replace(/\.json$/, ".failed.json"));
    await db.$disconnect();
    process.exit(1);
  }
  unlinkSync(STATE);
  console.log("down · restore check OK (snapshot identical)");
} else {
  console.error("Usage: node scripts/ux/ai-ui-states.mjs up <state...> | down");
  process.exitCode = 1;
}
await db.$disconnect();
