/**
 * Kinds of work and sectors of a job, for the adaptive wizard's answers (APP-546 part A).
 *
 * `jobWorkTypes` is an interface: today it reads what the rows already carry (SOJI jobs are hourly projects; Tech &
 * Startups roles are employment unless the title says part-time or contract). APP-547 replaces the inside with the
 * structured fields extracted from the postings (employmentTypes), without changing callers. `null` = unknown (kept).
 */
import type { Sector, WorkType } from "./profile-wizard";

export type WorkTypeJob = { source: "soji" | "tech" | "world"; title: string; employmentTypes?: WorkType[] | null };

export function jobWorkTypes(j: WorkTypeJob): WorkType[] | null {
  if (j.employmentTypes?.length) return j.employmentTypes;
  if (j.source === "soji") return ["hourly"];
  const t = j.title.toLowerCase();
  if (/\b(part[- ]?time|tempo parcial|media jornada)\b/.test(t)) return ["parttime"];
  if (/\b(contract(or)?|freelance(r)?|fixed[- ]term|contrato|aut[oó]nomo)\b/.test(t)) return ["contract"];
  return ["fulltime"];
}

/**
 * Where a job sits for the person's kinds of work: 0 = the principal kind, 1 = another kind they asked for,
 * 2 = a kind they did not ask for, null = no preference given (or the job's kind is unknown).
 */
export function workTypeRank(j: WorkTypeJob, wanted: WorkType[], main: WorkType | null): 0 | 1 | 2 | null {
  if (!wanted.length) return null;
  const kinds = jobWorkTypes(j);
  if (!kinds) return null;
  if (main && kinds.includes(main)) return 0;
  return kinds.some((k) => wanted.includes(k)) ? (main ? 1 : 0) : 2;
}

/** Words that place a role in a sector (title + company; whole words, pt/en/es). Ordering only, so a miss costs little. */
const SECTOR_WORDS: Record<Sector, RegExp> = {
  ai: /\b(ai|a\.i\.|artificial intelligence|machine learning|ml|llm|genai|rlhf|intelig[eê]ncia artificial|inteligencia artificial)\b/i,
  tech: /\b(software|saas|developer|engineer(ing)?|devops|cloud|platform|tecnologia|tecnolog[ií]a)\b/i,
  fintech: /\b(fintech|bank(ing)?|payments?|finance|financial|insurance|banco|pagamentos|pagos|seguros)\b/i,
  health: /\b(health(care)?|medical|clinic(al)?|hospital|pharma|biotech|sa[uú]de|salud|m[eé]dic[oa])\b/i,
  education: /\b(education|edtech|learning|school|university|tutor(ing)?|educa[cç][aã]o|educaci[oó]n|ensino)\b/i,
  ecommerce: /\b(e-?commerce|retail|marketplace|shop(ping)?|loja|tienda|comercio)\b/i,
  media: /\b(media|content|publishing|news|marketing|advertising|m[ií]dia|publicidade|publicidad)\b/i,
  gaming: /\b(gam(e|es|ing)|esports?|jogos?|videojuegos?)\b/i,
  travel: /\b(travel|tourism|hospitality|hotel|airline|viagens?|turismo|viajes?)\b/i,
  public: /\b(government|public sector|municipal|ministry|governo|gobierno|setor p[uú]blico|sector p[uú]blico)\b/i,
  nonprofit: /\b(non-?profit|ngo|charity|foundation|ong|sem fins lucrativos|sin [aá]nimo de lucro)\b/i,
  crypto: /\b(crypto|blockchain|web3|defi|nft|bitcoin|cripto)\b/i,
  gambling: /\b(casino|betting|gambling|sportsbook|poker|apostas|apuestas)\b/i,
};

export const sectorHit = (j: { title: string; company: string }, sectors: Sector[]): boolean => {
  const text = `${j.title} ${j.company}`;
  return sectors.some((s) => SECTOR_WORDS[s].test(text));
};

/** Profile text added for ordering: free-text titles and the sectors' names (the engine scores closeness to this text). */
export const wizardScoringText = (titles: string[], seek: Sector[]): string => [...titles, ...seek].join("\n");
