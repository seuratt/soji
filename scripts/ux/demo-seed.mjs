#!/usr/bin/env node
/**
 * Demo data for one LOCAL account ("mês realista"), so every v2 screen has something to show.
 *
 *   npx tsx scripts/ux/demo-seed.mjs up   --email someone@example.com
 *   npx tsx scripts/ux/demo-seed.mjs down --email someone@example.com
 *
 * `up` snapshots the plan fields and the app_v2 switch, makes the account Pro (ACTIVE, 30 days, no Stripe), adds the email to
 * `app_v2_preview`, and creates fictional rows in every area. Every created id is recorded in scripts/ux/.demo-seed-state.json
 * (git-ignored). `down` deletes exactly those rows and restores the snapshot. Refuses to run unless DATABASE_URL is localhost.
 *
 * Run with tsx so FX rates come from the App's own helper (rateOn, ECB); with plain node it falls back to fixed rates.
 */
import { PrismaClient } from "@prisma/client";
import { readFileSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const STATE = join(here, ".demo-seed-state.json");
const TAG = "[demo-seed]";

const [, , cmd, ...rest] = process.argv;
const arg = (k) => {
  const i = rest.indexOf(`--${k}`);
  return i >= 0 ? rest[i + 1] : undefined;
};
const email = arg("email")?.toLowerCase();
if (!["up", "down"].includes(cmd) || !email) {
  console.error("Usage: demo-seed.mjs up|down --email <email>");
  process.exit(2);
}

function assertLocal() {
  let url = process.env.DATABASE_URL;
  if (!url) {
    try {
      const env = readFileSync(join(here, "../../.env"), "utf8");
      url = env.match(/^DATABASE_URL="?([^"\n]+)"?/m)?.[1];
      if (url) process.env.DATABASE_URL = url;
    } catch {}
  }
  const host = url ? new URL(url).hostname : "";
  if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
    console.error(`Refusing: DATABASE_URL host is "${host}", not localhost.`);
    process.exit(1);
  }
}
assertLocal();
const p = new PrismaClient();

// ── time helpers (account timezone Europe/Lisbon) ──
const TZ = "Europe/Lisbon";
const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const day = (offset) => {
  const d = new Date(`${todayIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d;
};
const iso = (d) => d.toISOString().slice(0, 10);
/** Lisbon wall time → UTC instant (Lisbon is UTC+0 in winter, +1 in summer; good enough for demo data in Nov). */
const at = (offset, hh, mm = 0) => {
  const d = day(offset);
  const lisbonOffset = Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "shortOffset" }).formatToParts(d).find((x) => x.type === "timeZoneName")?.value.replace("GMT", "") || 0);
  d.setUTCHours(hh - lisbonOffset, mm, 0, 0);
  return d;
};
const monthKey = (d) => iso(d).slice(0, 7);

let rateOnFn = null;
try {
  ({ rateOn: rateOnFn } = await import("../../src/lib/app/fx-rate.ts"));
} catch {
  rateOnFn = null;
}
const FALLBACK = { USD: 0.92 };
async function rate(cur, base, dateIso) {
  if (cur === base) return 1;
  if (rateOnFn) {
    try {
      const r = await rateOnFn(cur, base, dateIso);
      if (r) return r;
    } catch {}
  }
  return FALLBACK[cur] ?? 1;
}

async function up() {
  if (existsSync(STATE)) {
    console.error(`State file exists (${STATE}). Run "down" first.`);
    process.exit(1);
  }
  const L = await p.academyLearner.findUnique({ where: { email } });
  if (!L) {
    console.error("No local account with that email.");
    process.exit(1);
  }
  const a = L.id;
  const base = L.financeCurrency || "EUR";
  const settings = await p.appSetting.findMany({ where: { key: { in: ["app_v2", "app_v2_preview"] } } });
  const state = {
    email,
    accountId: a,
    learner: { plan: L.plan, tier: L.tier, currentPeriodEnd: L.currentPeriodEnd, onboardingStep: L.onboardingStep },
    settings: Object.fromEntries(["app_v2", "app_v2_preview"].map((k) => [k, settings.find((s) => s.key === k)?.value ?? null])),
    ids: {},
    profileCreated: false,
  };
  const track = (model, id) => (state.ids[model] ??= []).push(id);
  const save = () => writeFileSync(STATE, JSON.stringify(state, null, 2));
  save();

  // ── plan + switch ──
  await p.academyLearner.update({ where: { id: a }, data: { plan: "ACTIVE", tier: "PRO", currentPeriodEnd: at(30, 23, 59), onboardingStep: 5 } });
  const prev = state.settings.app_v2_preview ? state.settings.app_v2_preview.split(",").map((s) => s.trim()).filter(Boolean) : [];
  const list = Array.from(new Set([...prev, email])).join(", ");
  await p.appSetting.upsert({ where: { key: "app_v2_preview" }, update: { value: list }, create: { key: "app_v2_preview", value: list } });
  if (state.settings.app_v2 !== "on") await p.appSetting.upsert({ where: { key: "app_v2" }, update: { value: "preview" }, create: { key: "app_v2", value: "preview" } });

  // ── profile (~92 %) ──
  const existingProfile = await p.proProfile.findUnique({ where: { accountId: a } });
  if (!existingProfile) {
    const pr = await p.proProfile.create({
      data: {
        accountId: a,
        headline: "Avaliador de respostas de IA · PT, EN e ES",
        summary: "Especialista em avaliação de respostas de modelos de linguagem e revisão de traduções. Seis anos de experiência em controlo de qualidade de conteúdo, com foco em português europeu e inglês.",
        country: "PT",
        workAuth: [{ country: "PT", status: "cidadão" }],
        languages: [{ code: "pt", level: "C2" }, { code: "en", level: "C1" }, { code: "es", level: "B2" }],
        paymentMethods: ["wise", "paypal"],
        targetRoles: ["rlhf", "language", "data_qa"],
        targetField: "languages_translation",
        minHourlyUsd: 18,
        hoursPerWeek: 25,
        timezones: ["Europe/Lisbon"],
      },
    });
    track("proProfile", pr.id);
    state.profileCreated = true;
  }
  const exps = [
    { title: "Avaliador de respostas de IA (contrato)", company: "Plataforma de treino de IA", startDate: "2024-03", current: true, bullets: ["Avaliei mais de 2 000 respostas de modelos por mês segundo rubricas de exatidão e segurança.", "Escrevi justificações claras para cada classificação, com taxa de concordância de 94 %."] },
    { title: "Revisor de tradução PT/EN", company: "Agência de localização (fictícia)", startDate: "2020-01", endDate: "2024-02", bullets: ["Revi 1,2 milhões de palavras de software e marketing.", "Criei o guia de estilo de português europeu usado por 15 tradutores."] },
  ];
  for (const [i, e] of exps.entries()) track("proExperience", (await p.proExperience.create({ data: { accountId: a, order: i, ...e } })).id);
  track("proEducation", (await p.proEducation.create({ data: { accountId: a, school: "Universidade de Lisboa (fictício)", degree: "Licenciatura", field: "Línguas e Literaturas", startDate: "2014-09", endDate: "2017-07" } })).id);
  for (const [name, level, years] of [["Avaliação de LLM", 5, 2], ["RLHF", 4, 2], ["Revisão de tradução", 5, 6], ["Controlo de qualidade", 4, 5], ["Google Sheets", 4, 6]]) {
    const ex = await p.proSkill.findUnique({ where: { accountId_name: { accountId: a, name } } });
    if (!ex) track("proSkill", (await p.proSkill.create({ data: { accountId: a, name, level, years } })).id);
  }

  // ── CV versions ──
  const doc = (headline, lang) => ({
    headline,
    summary: lang === "en" ? "AI response evaluator and PT/EN translation reviewer with six years in content quality." : "Avaliador de respostas de IA e revisor de tradução PT/EN, com seis anos em qualidade de conteúdo.",
    experience: exps.map((e) => ({ company: e.company, title: e.title, start: e.startDate.slice(0, 4), end: e.current ? (lang === "en" ? "Present" : "Atual") : e.endDate.slice(0, 4), bullets: e.bullets })),
    education: [{ school: "Universidade de Lisboa (fictício)", degree: "Licenciatura em Línguas e Literaturas", start: "2014", end: "2017" }],
    skills: ["Avaliação de LLM", "RLHF", "Revisão de tradução", "Controlo de qualidade"],
    languages: [{ language: lang === "en" ? "Portuguese" : "português", level: "C2" }, { language: lang === "en" ? "English" : "inglês", level: "C1" }, { language: lang === "en" ? "Spanish" : "espanhol", level: "B2" }],
    certifications: [],
    links: [],
  });
  const cvBase = await p.cvVersion.create({ data: { accountId: a, label: "CV base (PT)", source: "BASE", locale: "pt", doc: doc("Avaliador de respostas de IA", "pt"), template: "classic", score: 78, scoreAt: new Date() } });
  track("cvVersion", cvBase.id);
  const cvEn = await p.cvVersion.create({ data: { accountId: a, label: "CV em inglês · avaliação de IA", source: "MANUAL", locale: "en", doc: doc("AI response evaluator", "en"), template: "modern", score: 84, scoreAt: new Date() } });
  track("cvVersion", cvEn.id);
  const prepJob = await p.job.findFirst({ where: { active: true }, orderBy: { createdAt: "desc" }, select: { slug: true, company: true, translations: { where: { locale: "pt" }, select: { title: true } } } });
  const prepTitle = prepJob?.translations[0]?.title ?? "Avaliador de Gestão de Produto";
  const cvAi = await p.cvVersion.create({ data: { accountId: a, label: `Preparado com IA · ${prepTitle}`.slice(0, 80), source: "MM_WEEKLY", jobId: prepJob?.slug ?? null, locale: "pt", doc: doc(prepTitle, "pt"), template: "compact", score: 88, scoreAt: new Date(), parentId: cvBase.id } });
  track("cvVersion", cvAi.id);

  // ── platforms + works ──
  const platforms = [
    { name: "Outlier", stage: "ACTIVE", rateCents: 2500, currency: "USD", payCadence: "weekly", payDay: "todas as terças", minutesPerWeek: 360 },
    { name: "Mercor", stage: "ACTIVE", rateCents: 4000, currency: "USD", payCadence: "weekly", payDay: "todas as sextas", minutesPerWeek: 240 },
    { name: "TELUS Digital", stage: "ACTIVE", rateCents: 1400, currency: "EUR", payCadence: "monthly", payDay: "dia 15 de cada mês", minutesPerWeek: 180 },
    { name: "Appen", stage: "ASSESSMENT", rateCents: 1800, currency: "USD", payCadence: "monthly", payDay: "dia 1 de cada mês", minutesPerWeek: 60 },
  ];
  const works = {};
  for (const pl of platforms) {
    const ex = await p.proPlatform.findUnique({ where: { accountId_name: { accountId: a, name: pl.name } } });
    if (!ex) track("proPlatform", (await p.proPlatform.create({ data: { accountId: a, name: pl.name, stage: pl.stage, rateCents: pl.rateCents, currency: pl.currency, payCadence: pl.payCadence, payDay: pl.payDay, notes: `${TAG} Plataforma de demonstração.` } })).id);
    const w = await p.proWork.create({ data: { accountId: a, title: pl.name === "Mercor" ? "Avaliador de Gestão de Produto" : pl.name === "Outlier" ? "Revisor de respostas de IA (PT)" : pl.name === "TELUS Digital" ? "Search Quality Rater · Portugal" : "Avaliador de anúncios", company: pl.name, payType: "HOURLY", rateCents: pl.rateCents, currency: pl.currency, startDate: day(-130), status: pl.stage === "ACTIVE" ? "ACTIVE" : "PAUSED", notes: `${TAG}` } });
    track("proWork", w.id);
    works[pl.name] = w;
  }

  // ── sessions (hours): last ~17 weeks, weekdays only, ≤ today ──
  const minutesBy = {}; // `${platform}|${YYYY-MM}` → minutes
  for (const pl of platforms) {
    for (let w = 0; w < 17; w++) {
      const perSession = pl.minutesPerWeek / 3;
      for (const dow of [1, 3, 5].slice(0, pl.minutesPerWeek >= 180 ? 3 : 1)) {
        const off = -(w * 7) - ((day(0).getUTCDay() - dow + 7) % 7);
        if (off > 0 || off < -125) continue;
        const minutes = Math.round((pl.minutesPerWeek >= 180 ? perSession : pl.minutesPerWeek) * (0.8 + ((w * 7 + dow) % 5) / 10));
        const s = await p.proSession.create({ data: { accountId: a, platform: pl.name, workId: works[pl.name].id, date: day(off), minutes, note: TAG } });
        track("proSession", s.id);
        const k = `${pl.name}|${monthKey(day(off))}`;
        minutesBy[k] = (minutesBy[k] ?? 0) + minutes;
      }
    }
  }

  // ── earnings: one PAID entry per platform per month (Aug–Nov), paid at month end (≤ today), plus 2 PENDING ──
  const months = [3, 2, 1, 0].map((back) => {
    const d = day(0);
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - back);
    return d;
  });
  for (const m of months) {
    const mk = monthKey(m);
    for (const pl of platforms) {
      const minutes = minutesBy[`${pl.name}|${mk}`] ?? 0;
      if (!minutes) continue;
      const isCurrent = mk === monthKey(day(0));
      if (isCurrent && pl.name === "TELUS Digital") continue; // TELUS November is still pending (below)
      const payDate = isCurrent ? day(-2) : new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0));
      const amountCents = Math.round((minutes / 60) * pl.rateCents);
      const r = await rate(pl.currency, base, iso(payDate));
      const e = await p.finEntry.create({ data: { accountId: a, kind: "INCOME", date: payDate, platform: pl.name, project: works[pl.name].title, amountCents, currency: pl.currency, fxRate: r, baseCurrency: base, amountBaseCents: Math.round(amountCents * r), hours: Math.round((minutes / 60) * 100) / 100, status: "PAID", workId: works[pl.name].id, earningPeriod: mk } });
      track("finEntry", e.id);
    }
  }
  {
    const minutes = minutesBy[`TELUS Digital|${monthKey(day(0))}`] ?? 600;
    const amountCents = Math.round((minutes / 60) * 1400);
    const e1 = await p.finEntry.create({ data: { accountId: a, kind: "INCOME", date: day(3), platform: "TELUS Digital", project: works["TELUS Digital"].title, amountCents, currency: "EUR", fxRate: 1, baseCurrency: base, amountBaseCents: amountCents, hours: Math.round((minutes / 60) * 100) / 100, status: "PENDING", workId: works["TELUS Digital"].id, earningPeriod: monthKey(day(0)) } });
    track("finEntry", e1.id);
    const r = await rate("USD", base, iso(day(0)));
    const e2 = await p.finEntry.create({ data: { accountId: a, kind: "INCOME", date: day(0), platform: "Outlier", project: "Bónus de qualidade", amountCents: 12000, currency: "USD", fxRate: r, baseCurrency: base, amountBaseCents: Math.round(12000 * r), status: "PENDING", workId: works.Outlier.id } });
    track("finEntry", e2.id);
  }
  {
    const e1 = await p.finEntry.create({ data: { accountId: a, kind: "EXPENSE", date: day(-12), category: "internet", amountCents: 3499, currency: "EUR", fxRate: 1, baseCurrency: base, amountBaseCents: 3499 } });
    track("finEntry", e1.id);
    const r = await rate("USD", base, iso(day(-20)));
    const e2 = await p.finEntry.create({ data: { accountId: a, kind: "EXPENSE", date: day(-20), category: "software", amountCents: 2000, currency: "USD", fxRate: r, baseCurrency: base, amountBaseCents: Math.round(2000 * r) } });
    track("finEntry", e2.id);
  }
  const goalMonth = monthKey(day(0));
  const exGoal = await p.finGoal.findUnique({ where: { accountId_month: { accountId: a, month: goalMonth } } });
  if (!exGoal) track("finGoal", (await p.finGoal.create({ data: { accountId: a, month: goalMonth, targetCents: 150000, currency: base } })).id);

  // ── applications (13, every stage) + history ──
  const jobs = await p.job.findMany({ where: { active: true }, orderBy: { createdAt: "desc" }, take: 8, select: { slug: true, company: true, referralUrl: true, translations: { where: { locale: "pt" }, select: { title: true } } } });
  const j = (i) => jobs[i % Math.max(jobs.length, 1)];
  const title = (i, fallback) => j(i)?.translations[0]?.title ?? fallback;
  const apps = [
    { status: "SAVED", title: title(0, "Avaliador de Investigação de Utilizadores"), company: j(0)?.company ?? "Mercor", jobSlug: j(0)?.slug, applied: null, path: ["SAVED"], days: -2 },
    { status: "SAVED", title: "Revisor de legendas PT-PT", company: "Agência fictícia de legendagem", externalUrl: "https://example.com/vagas/legendas-pt", applied: null, path: ["SAVED"], days: -1 },
    { status: "APPLIED", title: title(1, "Avaliador de QA de Folhas de Cálculo"), company: j(1)?.company ?? "Mercor", jobSlug: j(1)?.slug, applied: -3, path: ["SAVED", "APPLIED"], days: -3 },
    { status: "APPLIED", title: "Especialista em avaliação de IA (português)", company: "Alignerr", externalUrl: "https://example.com/vagas/alignerr-pt", applied: -9, path: ["APPLIED"], days: -9 },
    { status: "APPLIED", title: "Data Annotator (Spanish)", company: "Micro1", externalUrl: "https://example.com/vagas/micro1-es", applied: -16, path: ["SAVED", "APPLIED"], days: -16 },
    { status: "TEST", title: "Search Quality Rater · Portugal", company: "Appen", externalUrl: "https://example.com/vagas/appen-sqr", applied: -10, path: ["APPLIED", "TEST"], days: -4, eventAt: at(0, 16), eventKind: "TEST" },
    { status: "INTERVIEW", title: title(2, "Avaliador de Comunicação em Saúde Pública"), company: j(2)?.company ?? "Mercor", jobSlug: j(2)?.slug, applied: -12, path: ["APPLIED", "INTERVIEW"], days: -5, eventAt: at(3, 15), eventKind: "INTERVIEW" },
    { status: "OFFER", title: "AI Trainer · Portuguese", company: "Outlier", externalUrl: "https://example.com/vagas/outlier-pt", applied: -20, path: ["APPLIED", "TEST", "INTERVIEW", "OFFER"], days: -1 },
    { status: "WORKING", title: "Search Quality Rater · Portugal", company: "TELUS Digital", externalUrl: "https://example.com/vagas/telus-sqr", applied: -140, path: ["APPLIED", "TEST", "OFFER", "WORKING"], days: -130, work: "TELUS Digital" },
    { status: "REJECTED", title: "Linguista computacional (PT)", company: "Empresa fictícia de IA", externalUrl: "https://example.com/vagas/linguista", applied: -30, path: ["APPLIED", "INTERVIEW", "REJECTED"], days: -18 },
    { status: "NO_REPLY", title: "Revisor de conteúdo médico", company: "Plataforma fictícia de saúde", externalUrl: "https://example.com/vagas/medico", applied: -45, path: ["APPLIED", "NO_REPLY"], days: -24 },
    { status: "WITHDRAWN", title: "Transcritor PT-PT", company: "Agência fictícia de transcrição", externalUrl: "https://example.com/vagas/transcricao", applied: -25, path: ["APPLIED", "WITHDRAWN"], days: -15 },
    { status: "APPLIED", title: title(3, "Avaliador de Gestão de Programas"), company: j(3)?.company ?? "Mercor", jobSlug: j(3)?.slug, applied: -1, path: ["SAVED", "APPLIED"], days: -1 },
  ];
  for (const [i, x] of apps.entries()) {
    const created = at(x.applied ?? x.days, 10);
    const app = await p.proApplication.create({
      data: {
        accountId: a,
        jobSlug: x.jobSlug ?? null,
        externalUrl: x.externalUrl ?? null,
        title: x.title.slice(0, 200),
        company: x.company,
        status: x.status,
        appliedAt: x.applied != null ? at(x.applied, 10) : null,
        lastChangeAt: at(x.days, 11),
        remindAt: x.status === "APPLIED" && x.applied != null ? at(x.applied + 7, 9) : null,
        eventAt: x.eventAt ?? null,
        eventKind: x.eventKind ?? null,
        cvVersionId: i % 2 ? cvEn.id : cvBase.id,
        notes: `${TAG} Candidatura de demonstração.`,
        source: x.jobSlug ? "SITE" : "MANUAL",
        createdAt: created,
      },
    });
    track("proApplication", app.id);
    let prevStatus = null;
    const span = Math.max(1, (x.days - (x.applied ?? x.days)) || 1);
    for (const [k, to] of x.path.entries()) {
      const when = k === x.path.length - 1 ? at(x.days, 11) : at((x.applied ?? x.days) + Math.floor((span * k) / x.path.length), 11);
      track("proApplicationEvent", (await p.proApplicationEvent.create({ data: { applicationId: app.id, from: prevStatus, to, at: when } })).id);
      prevStatus = to;
    }
    if (x.work) await p.proWork.update({ where: { id: works[x.work].id }, data: { applicationId: app.id } });
    if (i === 0 && prepJob) {
      await p.proApplication.update({ where: { id: app.id }, data: { preparedAt: at(-1, 18), preparedMessage: "Olá! Avaliei mais de 2 000 respostas de modelos por mês e revi traduções PT/EN durante quatro anos. Gostava de contribuir para este projeto. Obrigado pela atenção." } });
    }
  }

  // ── job preparation (READY) ──
  if (prepJob) {
    const monday = day(-((day(0).getUTCDay() + 6) % 7));
    const jp = await p.jobPrep.create({ data: { accountId: a, jobRef: prepJob.slug, jobTitle: prepTitle.slice(0, 300), company: prepJob.company, versionId: cvBase.id, status: "READY", weekOf: monday, attempts: 1, resultVersionId: cvAi.id, message: "Olá! Avaliei mais de 2 000 respostas de modelos por mês e revi traduções PT/EN durante quatro anos. Gostava de contribuir para este projeto.", report: { notes: ["Destaquei a avaliação de respostas e a experiência com rubricas.", "Pus a experiência mais relevante no topo."] }, finishedAt: at(-1, 18) } });
    track("jobPrep", jp.id);
  }

  // ── reminders (3) ──
  for (const r of [
    { title: "Enviar timesheet da Outlier", startDate: day(0), time: "18:00", unit: "NONE" },
    { title: "Rever vagas novas da semana", startDate: day(-((day(0).getUTCDay() + 6) % 7)), time: "09:00", unit: "WEEK" },
    { title: "Faturar horas da Mercor", startDate: day(3), time: null, unit: "MONTH", monthDay: -1 },
  ]) {
    track("proReminder", (await p.proReminder.create({ data: { accountId: a, title: r.title, startDate: r.startDate, time: r.time, unit: r.unit, monthDay: r.monthDay ?? null, notes: TAG, email: false } })).id);
  }

  // ── tax vault ──
  track("taxProfile", (await p.taxProfile.create({ data: { accountId: a, name: "Portugal · independente (demo)", country: "PT", lines: [{ name: "IRS (estimativa)", percent: 20 }, { name: "Segurança Social", percent: 21.4 }], active: true } })).id);

  // ── interview training (DONE with feedback) ──
  const qs = ["Fala-me de um projeto em que avaliaste respostas de IA.", "Como decides entre duas respostas parcialmente certas?", "Uma rubrica não é clara num caso limite. O que fazes?", "Dá um exemplo de feedback escrito claro numa resposta fraca.", "Como manténs a qualidade ao longo de muitas tarefas seguidas?"];
  track("interviewSim", (await p.interviewSim.create({
    data: {
      accountId: a,
      jobTitle: "AI Trainer · Portuguese",
      company: "Outlier",
      locale: "pt",
      questions: qs,
      answers: qs.map(() => "Resposta de demonstração: descrevo o contexto, a decisão e o resultado, com um exemplo concreto."),
      status: "DONE",
      feedback: {
        overall: "Respostas claras e bem estruturadas. Para subir, junta números concretos e um exemplo de erro que corrigiste.",
        items: qs.map((_, i) => ({ score: [4, 3, 4, 3, 5][i], strengths: "Estrutura clara e contexto bem explicado.", improve: "Acrescenta um número ou um resultado concreto.", better: "Num projeto de avaliação em PT, classifiquei 2 000 respostas por mês com 94 % de concordância; quando duas respostas eram parciais, escolhi a que errava menos factos e justifiquei por escrito." })),
      },
      attempts: 1,
      submittedAt: at(-2, 20),
      doneAt: at(-2, 20, 20),
      createdAt: at(-2, 19),
    },
  })).id);

  // ── bell ──
  for (const n of [
    { kind: "REMINDER", title: "Teste da Appen hoje às 16:00", href: "/app/applications", readAt: null },
    { kind: "NEW_JOBS", title: "6 vagas novas para ti esta semana", href: "/app/jobs", readAt: null },
    { kind: "MM_READY", title: "A tua preparação está pronta", body: prepTitle.slice(0, 200), href: prepJob ? `/app/jobs?job=${prepJob.slug}` : "/app/jobs", readAt: at(-1, 19) },
  ]) {
    track("appNotification", (await p.appNotification.create({ data: { accountId: a, kind: n.kind, title: n.title, body: n.body ?? null, href: n.href, readAt: n.readAt } })).id);
  }

  save();
  const counts = Object.fromEntries(Object.entries(state.ids).map(([k, v]) => [k, v.length]));
  console.log(JSON.stringify({ ok: true, accountId: a, fx: rateOnFn ? "rateOn (ECB)" : "fallback", counts }, null, 2));
}

async function down() {
  if (!existsSync(STATE)) {
    console.error("No state file; nothing to undo.");
    process.exit(1);
  }
  const s = JSON.parse(readFileSync(STATE, "utf8"));
  if (s.email !== email) {
    console.error(`State belongs to ${s.email}.`);
    process.exit(1);
  }
  const order = ["appNotification", "interviewSim", "taxProfile", "proReminder", "jobPrep", "proApplicationEvent", "proApplication", "finGoal", "finEntry", "proSession", "proWork", "proPlatform", "cvVersion", "proSkill", "proEducation", "proExperience", "proProfile"];
  const out = {};
  for (const m of order) {
    const ids = s.ids[m] ?? [];
    if (m === "proReminder" && ids.length) await p.proReminderOccurrence.deleteMany({ where: { reminderId: { in: ids } } });
    if (ids.length) out[m] = (await p[m].deleteMany({ where: { id: { in: ids } } })).count;
  }
  await p.academyLearner.update({ where: { id: s.accountId }, data: { plan: s.learner.plan, tier: s.learner.tier, currentPeriodEnd: s.learner.currentPeriodEnd ? new Date(s.learner.currentPeriodEnd) : null, onboardingStep: s.learner.onboardingStep } });
  for (const [k, v] of Object.entries(s.settings)) {
    if (v == null) await p.appSetting.deleteMany({ where: { key: k } });
    else await p.appSetting.upsert({ where: { key: k }, update: { value: v }, create: { key: k, value: v } });
  }
  unlinkSync(STATE);
  console.log(JSON.stringify({ ok: true, deleted: out }, null, 2));
}

try {
  await (cmd === "up" ? up() : down());
} finally {
  await p.$disconnect();
}
