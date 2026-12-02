import type { CvDoc } from "@/lib/cv/render";

/**
 * APP-557/558 · what the AI changed in a CV, one item per field the person can accept or decline (A2, A6). Pure.
 * Items: the headline, the summary, the skills list, and the bullets of each role (a role's bullets are one item, because
 * the AI may reorder them: reverting one bullet out of a reordered list would mix two versions). The AI's own reasons
 * (REVIEW `changes[].why`) are attached when it gave them; a job preparation gives none, so the UI says what kind of
 * change it is instead of inventing a reason.
 */
export type AiChangeField = "headline" | "summary" | "skills" | "bullets";
export type AiChange = {
  /** "headline" | "summary" | "skills" | "bullets:<role index>" */
  id: string;
  field: AiChangeField;
  role?: number;
  /** "Title · Company" of the role (bullets only). */
  roleLabel?: string;
  before: string[];
  after: string[];
  /** The AI's reasons for this field, when it gave any (REVIEW); null otherwise. */
  why: string | null;
};
export type AiWhy = { field: "headline" | "summary" | "skills" | "bullet"; role?: number; why: string };

const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => norm(x) === norm(b[i] ?? ""));
const lines = (s: string | undefined | null) => (s && norm(s) ? [s.trim()] : []);
const joinWhy = (w: string[]) => (w.length ? [...new Set(w.map(norm))].join(" ") : null);

export function cvChanges(source: CvDoc, ai: CvDoc, whys: AiWhy[] = []): AiChange[] {
  const out: AiChange[] = [];
  const why = (f: AiWhy["field"], role?: number) => joinWhy(whys.filter((w) => w.field === f && (role === undefined || w.role === role)).map((w) => w.why));
  if (norm(source.headline ?? "") !== norm(ai.headline ?? "")) out.push({ id: "headline", field: "headline", before: lines(source.headline), after: lines(ai.headline), why: why("headline") });
  if (norm(source.summary ?? "") !== norm(ai.summary ?? "")) out.push({ id: "summary", field: "summary", before: lines(source.summary), after: lines(ai.summary), why: why("summary") });
  if (!sameList(source.skills ?? [], ai.skills ?? [])) out.push({ id: "skills", field: "skills", before: [...(source.skills ?? [])], after: [...(ai.skills ?? [])], why: why("skills") });
  source.experience.forEach((e, i) => {
    const a = ai.experience[i];
    if (!a || sameList(e.bullets ?? [], a.bullets ?? [])) return;
    out.push({ id: `bullets:${i}`, field: "bullets", role: i, roleLabel: [e.title, e.company].filter(Boolean).join(" · "), before: [...(e.bullets ?? [])], after: [...(a.bullets ?? [])], why: why("bullet", i) });
  });
  return out;
}

/** The AI version with every declined item put back as it was in the source. The source itself is never changed. */
export function applyDecisions(source: CvDoc, ai: CvDoc, declined: Iterable<string>): CvDoc {
  const no = new Set(declined);
  return {
    ...ai,
    headline: no.has("headline") ? source.headline : ai.headline,
    summary: no.has("summary") ? source.summary : ai.summary,
    skills: no.has("skills") ? [...source.skills] : ai.skills,
    experience: ai.experience.map((e, i) => (no.has(`bullets:${i}`) && source.experience[i] ? { ...e, bullets: [...source.experience[i]!.bullets] } : e)),
  };
}

/** Only ids that are real items of this pair (a stale or forged id is ignored). */
export const cleanDeclined = (changes: AiChange[], ids: unknown): string[] => {
  const known = new Set(changes.map((c) => c.id));
  return Array.isArray(ids) ? [...new Set(ids.filter((x): x is string => typeof x === "string" && known.has(x)))] : [];
};

/**
 * A6 · 3–5 questions that help the person add real numbers ("Quantos clientes atendias por dia?"). Built from the CV with
 * plain rules, never by the AI: bullets with no number, newest roles first, one question per bullet, worded by what the
 * bullet is about (clients, team, sales, tickets, projects…) or a general "what number fits here".
 */
export type ReinforceQuestion = { id: string; role: number; bullet: string; question: string };
type QLocale = "en" | "pt" | "es";
const TOPICS: { re: RegExp; q: Record<QLocale, string> }[] = [
  { re: /\b(client|customer|cliente|guest|h[óo]spede|patient|paciente|caller|chamada|llamada)/i, q: { en: "How many customers did you help a day (or a week)?", pt: "Quantos clientes atendias por dia (ou por semana)?", es: "¿A cuántos clientes atendías al día (o a la semana)?" } },
  { re: /\b(team|equipa|equipo|staff|colleague|colega|people|pessoas|personas|trained|formei|form[ée])/i, q: { en: "How many people were in the team (or did you train)?", pt: "Quantas pessoas tinha a equipa (ou formaste)?", es: "¿Cuántas personas había en el equipo (o formaste)?" } },
  { re: /\b(sales|sold|revenue|vendas|vend[ie]|ventas|factura|fatura|budget|or[çc]amento|presupuesto)/i, q: { en: "What amount or percentage (sales, revenue, budget) do you know for this?", pt: "Que valor ou percentagem (vendas, faturação, orçamento) sabes para isto?", es: "¿Qué importe o porcentaje (ventas, facturación, presupuesto) conoces para esto?" } },
  { re: /\b(ticket|request|pedido|solicitud|order|encomenda|email|e-mail|case|caso)/i, q: { en: "How many tickets, orders or requests did you handle a day?", pt: "Quantos pedidos, encomendas ou tickets tratavas por dia?", es: "¿Cuántos pedidos, tickets o solicitudes gestionabas al día?" } },
  { re: /\b(project|projeto|proyecto|campaign|campanha|campaña|event|evento|launch|lan[çc])/i, q: { en: "How many projects, campaigns or events was this?", pt: "Quantos projetos, campanhas ou eventos foram?", es: "¿Cuántos proyectos, campañas o eventos fueron?" } },
  { re: /\b(time|tempo|tiempo|faster|mais r[áa]pido|reduc|reduz|sav|poup|ahorr)/i, q: { en: "How much time did it save (hours a week, days)?", pt: "Quanto tempo poupou (horas por semana, dias)?", es: "¿Cuánto tiempo ahorró (horas a la semana, días)?" } },
];
const GENERAL: Record<QLocale, string> = {
  en: "Is there a real number for this (how many, how much, how often)?",
  pt: "Há um número real para isto (quantos, quanto, com que frequência)?",
  es: "¿Hay un número real para esto (cuántos, cuánto, con qué frecuencia)?",
};
export function reinforceQuestions(doc: CvDoc, locale: string, max = 5): ReinforceQuestion[] {
  const l: QLocale = locale === "pt" || locale === "es" ? locale : "en";
  const out: ReinforceQuestion[] = [];
  const asked = new Set<string>();
  doc.experience.forEach((e, role) => {
    (e.bullets ?? []).forEach((b, i) => {
      if (out.length >= max || /\d/.test(b) || norm(b).length < 12) return;
      const topic = TOPICS.find((t) => t.re.test(b));
      const q = topic ? topic.q[l] : GENERAL[l];
      // The same topic question once per role, so five questions are five different things.
      const key = `${role}:${q}`;
      if (asked.has(key)) return;
      asked.add(key);
      out.push({ id: `q:${role}:${i}`, role, bullet: b, question: q });
    });
  });
  return out;
}

/** Answers the person gave, as the facts the next AI run may use (A3/A6): "question → answer" lines, plain text, bounded. */
export function answersText(rows: { question: string; answer: string }[]): string {
  return rows
    .map((r) => ({ q: norm(r.question).slice(0, 300), a: norm(r.answer).slice(0, 500) }))
    .filter((r) => r.a)
    .map((r) => `${r.q} → ${r.a}`)
    .join("\n");
}

/** The AI's reasons from a stored report (REVIEW request or job preparation): field, role index for bullets, why. */
export function whysFrom(report: unknown): AiWhy[] {
  const ch = (report as { changes?: unknown } | null)?.changes;
  if (!Array.isArray(ch)) return [];
  return ch.filter((c): c is AiWhy => !!c && typeof (c as AiWhy).why === "string" && ["headline", "summary", "skills", "bullet"].includes((c as AiWhy).field));
}

/**
 * Lead decision 1 · changes the person edited by hand after the AI: the current text differs from what the decisions alone
 * give. Deciding again on one of them would discard those edits, so the UI asks first.
 */
export function editedChanges(changes: AiChange[], source: CvDoc, ai: CvDoc, declined: string[], current: CvDoc): string[] {
  const expected = applyDecisions(source, ai, declined);
  return changes
    .filter((c) => {
      if (c.field === "headline") return norm(expected.headline ?? "") !== norm(current.headline ?? "");
      if (c.field === "summary") return norm(expected.summary ?? "") !== norm(current.summary ?? "");
      if (c.field === "skills") return !sameList(expected.skills ?? [], current.skills ?? []);
      const i = c.role ?? -1;
      return !sameList(expected.experience[i]?.bullets ?? [], current.experience[i]?.bullets ?? []);
    })
    .map((c) => c.id);
}
