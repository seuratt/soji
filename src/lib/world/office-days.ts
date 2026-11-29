import { sentencesOf } from "./sentences";

/**
 * Days a week at the office for a hybrid role (ticket SEO-23): "3 days in office", "hybrid (2 days on-site)", "in the office at
 * least 3 days per week", "3 dias presenciais", "drei Tage pro Woche im Office", "2 jours par semaine au bureau". A number
 * counts only next to an office word (office, on-site, in person, HQ, escritório, Büro, bureau…) or in a sentence that says
 * "hybrid"; days a month, remote days and perks ("free lunch 2 days per week") do not. A range ("2–3 days") gives its upper end,
 * the most the employer may ask. Stored for hybrid roles, and for roles the crawl labelled on-site whose text says "hybrid"
 * with fewer than 5 days (lead decision 2026-11-29; their work mode is not changed) — see `officeDaysFor`.
 */
const WORD: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  um: 1, uma: 1, dois: 2, duas: 2, "três": 3, tres: 3, quatro: 4, cinco: 5,
  un: 1, uno: 1, una: 1, dos: 2, cuatro: 4,
  ein: 1, einen: 1, zwei: 2, drei: 3, vier: 4, "fünf": 5,
  une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5,
  due: 2, tre: 3, quattro: 4, cinque: 5,
};
const N = String.raw`(\d|${Object.keys(WORD).join("|")})`;
const NUMBER = String.raw`${N}(?:\s?(?:-|–|—|to|or|a|ou|o|bis|à|e|y)\s?${N})?\+?`;
const DAY = String.raw`(?:days?|x|dias?|días?|Tagen?|Tage|jours?|giorni|giorno)`;
const OFFICE = String.raw`(?:office|offices|in[- ]office|on[- ]?site|in[- ]person|HQ|headquarters|hub|campus|escrit[oó]rio|oficina|oficinas|presenciais|presencial|presenciales|B[üu]ro|vor Ort|bureau|sur site|en présentiel|présentiel|in sede|in ufficio)`;
const AWAY = /\b(month|months|mois|mes|meses|Monat|year|remote|remotely|from home|WFH|home office|teletrabajo|teletrabalho|t[ée]l[ée]travail|lunch|breakfast|meals?|on-call|shifts?|travel)\b/i;

const NUMBER_THEN_OFFICE = new RegExp(String.raw`\b${NUMBER}\s*-?\s*${DAY}\b([^.;]{0,55}?)\b${OFFICE}\b`, "giu");
const OFFICE_THEN_NUMBER = new RegExp(String.raw`\b${OFFICE}\b([^.;]{0,45}?)\b${NUMBER}\s*-?\s*${DAY}\b([^.;]{0,20})`, "giu");
const HYBRID_NUMBER = new RegExp(String.raw`\b${NUMBER}\s*${DAY}\s*(?:a|per|each|every|/|por|pro|par|a la|alla)?\s*(?:week|wk|semana|Woche|semaine|settimana)\b([^.;]{0,20})`, "giu");

const value = (w: string | undefined) => (w === undefined ? undefined : /^\d$/.test(w) ? Number(w) : WORD[w.toLowerCase()]);
const upper = (a?: string, b?: string) => {
  const n = Math.max(value(a) ?? 0, value(b) ?? 0);
  return n >= 1 && n <= 5 ? n : null;
};

export function officeDaysInSentence(sentence: string): number | null {
  const s = sentence.trim();
  for (const m of s.matchAll(NUMBER_THEN_OFFICE)) {
    if (AWAY.test(m[3])) continue;
    const n = upper(m[1], m[2]);
    if (n) return n;
  }
  for (const m of s.matchAll(OFFICE_THEN_NUMBER)) {
    if (AWAY.test(m[1]) || AWAY.test(m[4])) continue;
    const n = upper(m[2], m[3]);
    if (n) return n;
  }
  if (/\b(hybrid|híbrido|híbrida|hybride|ibrido)\b/i.test(s)) {
    for (const m of s.matchAll(HYBRID_NUMBER)) {
      if (AWAY.test(m[3])) continue;
      const n = upper(m[1], m[2]);
      if (n) return n;
    }
  }
  return null;
}

const HYBRID_WORD = /\b(hybrid|híbrido|híbrida|hybride|ibrido)\b/i;

/**
 * Office days to store for a role: any stated number for a hybrid role; for a role labelled on-site, only when the posting
 * calls itself hybrid and asks for 1–4 days (a 5-day office role is simply on-site). Remote roles get none.
 */
export function officeDaysFor(text: string | null | undefined, workMode: string): number | null {
  if (workMode === "hybrid") return officeDays(text);
  if (workMode !== "onsite" || !text || !HYBRID_WORD.test(text)) return null;
  const n = officeDays(text);
  return n !== null && n < 5 ? n : null;
}

export function officeDays(text: string | null | undefined): number | null {
  if (!text) return null;
  for (const s of sentencesOf(text)) {
    const n = officeDaysInSentence(s);
    if (n) return n;
  }
  return null;
}
