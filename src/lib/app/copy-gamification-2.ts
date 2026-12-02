import type { AppLocale } from "./copy";
import type { WeekSummary } from "./gamification/phase2";

/**
 * APP-554 phase 2 copy (PT-PT, en, es): leagues, anonymous comparison, the Monday summary (screen and e-mail block) and
 * invites. Same tone as phase 1: a warm coach, never guilt, never "vais perder".
 */
type Pair = [one: string, many: string];
export type Game2Copy = {
  league: {
    title: string; meta: string; intro: string; join: string; leave: string; joined: string; left: string; pending: string;
    caption: string; cols: { rank: string; who: string; xp: string }; me: string; paused: string; tier: string; tierNames: string[];
    rules: string; error: string; you: string; place: string;
  };
  peers: { title: string; line: string; interview: string; noInterview: string; base: Pair; note: string };
  summary: { title: string; done: string; met: string; notMet: string; days: Pair; next: Record<WeekSummary["next"], string>; cta: string };
  email: { title: string; done: string; met: string; notMet: string; next: Record<WeekSummary["next"], string> };
  invite: { title: string; intro: string; create: string; copy: string; copied: string; label: string; stats: string; rules: string; off: string; error: string };
};

const PT: Game2Copy = {
  league: {
    title: "Liga",
    meta: "Opcional e anónima",
    intro: "Compete à semana com até 30 pessoas, pela XP de qualidade (candidaturas com CV, follow-ups, entrevistas). Ninguém vê o teu nome: aparece um pseudónimo.",
    join: "Entrar na liga",
    leave: "Sair da liga",
    joined: "Entraste na liga desta semana.",
    left: "Saíste da liga. Podes voltar quando quiseres.",
    pending: "A tua liga desta semana começa em breve.",
    caption: "Liga desta semana, por XP de qualidade",
    cols: { rank: "Posição", who: "Pessoa", xp: "XP de qualidade" },
    me: "Tu",
    paused: "Em pausa",
    tier: "Divisão {tier}: {name}",
    tierNames: ["Bronze", "Prata", "Ouro", "Safira", "Diamante"],
    rules: "Segunda-feira os primeiros 20 % sobem de divisão e os últimos 20 % descem (só em ligas com 10 ou mais pessoas). Em pausa manténs o lugar, sem competir.",
    error: "Não foi possível. Tenta outra vez.",
    you: "Estás em {rank} com {xp} XP.",
    place: "{rank}.º",
  },
  peers: {
    title: "Pessoas com um perfil como o teu",
    line: "Candidatam-se a {n} vagas por semana",
    interview: "1 entrevista em cada {m} candidaturas",
    noInterview: "Ainda sem entrevistas suficientes para comparar",
    base: ["Baseado em {n} pessoa na SOJI, últimos 90 dias.", "Baseado em {n} pessoas na SOJI, últimos 90 dias."],
    note: "Números de grupo, sem nomes nem rankings.",
  },
  summary: {
    title: "A tua semana passada",
    done: "{done} de {goal} ações de qualidade",
    met: "Meta cumprida. Boa semana!",
    notMet: "Esta semana é uma nova oportunidade.",
    days: ["{n} dia com atividade", "{n} dias com atividade"],
    next: { keep: "Próximo passo: mantém a meta desta semana.", raise: "Próximo passo: estás em forma, que tal subir a meta em 1?", start: "Próximo passo: começa com 1 candidatura com CV hoje." },
    cta: "Ver Progresso",
  },
  email: {
    title: "A tua semana passada na SOJI",
    done: "Fizeste {done} de {goal} ações de qualidade e tiveste atividade em {days} dias.",
    met: "Meta cumprida. Boa semana!",
    notMet: "Esta semana é uma nova oportunidade, sem pressão.",
    next: { keep: "Próximo passo: mantém a meta desta semana.", raise: "Próximo passo: que tal subir a meta em 1?", start: "Próximo passo: começa com 1 candidatura com CV." },
  },
  invite: {
    title: "Convidar",
    intro: "Por cada pessoa que crie conta com o teu link e complete o perfil, ganhas 7 dias de Pro.",
    create: "Criar o meu link",
    copy: "Copiar link",
    copied: "Link copiado.",
    label: "O teu link de convite",
    stats: "{pending} à espera de completar o perfil · {rewarded} com dias de Pro",
    rules: "Até 3 convites com dias de Pro por mês. Contas da mesma pessoa, rede ou dispositivo não contam.",
    off: "Os convites ainda não estão disponíveis.",
    error: "Não foi possível. Tenta outra vez.",
  },
};

const EN: Game2Copy = {
  league: {
    title: "League",
    meta: "Optional and anonymous",
    intro: "Compete each week with up to 30 people, by quality XP (applications with a CV, follow-ups, interviews). Nobody sees your name: a pseudonym shows instead.",
    join: "Join the league",
    leave: "Leave the league",
    joined: "You joined this week's league.",
    left: "You left the league. Come back whenever you like.",
    pending: "Your league for this week starts soon.",
    caption: "This week's league, by quality XP",
    cols: { rank: "Place", who: "Person", xp: "Quality XP" },
    me: "You",
    paused: "On a break",
    tier: "Division {tier}: {name}",
    tierNames: ["Bronze", "Silver", "Gold", "Sapphire", "Diamond"],
    rules: "On Monday the top 20 % move up a division and the bottom 20 % move down (only in leagues of 10 or more). On a break you keep your place without competing.",
    error: "Couldn't do that. Please try again.",
    you: "You're {rank} with {xp} XP.",
    place: "#{rank}",
  },
  peers: {
    title: "People with a profile like yours",
    line: "Apply to {n} roles a week",
    interview: "1 interview for every {m} applications",
    noInterview: "Not enough interviews yet to compare",
    base: ["Based on {n} person on SOJI, last 90 days.", "Based on {n} people on SOJI, last 90 days."],
    note: "Group numbers, no names or rankings.",
  },
  summary: {
    title: "Your last week",
    done: "{done} of {goal} quality actions",
    met: "Goal met. Good week!",
    notMet: "This week is a fresh start.",
    days: ["{n} active day", "{n} active days"],
    next: { keep: "Next step: keep this week's goal.", raise: "Next step: you're on a roll, raise the goal by 1?", start: "Next step: start with 1 application with a CV today." },
    cta: "See Progress",
  },
  email: {
    title: "Your last week on SOJI",
    done: "You did {done} of {goal} quality actions and were active on {days} days.",
    met: "Goal met. Good week!",
    notMet: "This week is a fresh start, no pressure.",
    next: { keep: "Next step: keep this week's goal.", raise: "Next step: raise the goal by 1?", start: "Next step: start with 1 application with a CV." },
  },
  invite: {
    title: "Invite",
    intro: "For each person who signs up with your link and completes their profile, you get 7 days of Pro.",
    create: "Create my link",
    copy: "Copy link",
    copied: "Link copied.",
    label: "Your invite link",
    stats: "{pending} waiting to complete their profile · {rewarded} with Pro days",
    rules: "Up to 3 invites with Pro days per month. Accounts from the same person, network or device don't count.",
    off: "Invites aren't available yet.",
    error: "Couldn't do that. Please try again.",
  },
};

const ES: Game2Copy = {
  league: {
    title: "Liga",
    meta: "Opcional y anónima",
    intro: "Compite cada semana con hasta 30 personas, por XP de calidad (candidaturas con CV, seguimientos, entrevistas). Nadie ve tu nombre: aparece un seudónimo.",
    join: "Entrar en la liga",
    leave: "Salir de la liga",
    joined: "Has entrado en la liga de esta semana.",
    left: "Has salido de la liga. Puedes volver cuando quieras.",
    pending: "Tu liga de esta semana empieza pronto.",
    caption: "Liga de esta semana, por XP de calidad",
    cols: { rank: "Posición", who: "Persona", xp: "XP de calidad" },
    me: "Tú",
    paused: "En pausa",
    tier: "División {tier}: {name}",
    tierNames: ["Bronce", "Plata", "Oro", "Zafiro", "Diamante"],
    rules: "El lunes el 20 % de arriba sube de división y el 20 % de abajo baja (solo en ligas de 10 o más). En pausa mantienes tu puesto sin competir.",
    error: "No se ha podido. Inténtalo de nuevo.",
    you: "Vas {rank} con {xp} XP.",
    place: "{rank}.º",
  },
  peers: {
    title: "Personas con un perfil como el tuyo",
    line: "Se postulan a {n} ofertas por semana",
    interview: "1 entrevista por cada {m} candidaturas",
    noInterview: "Todavía no hay entrevistas suficientes para comparar",
    base: ["Basado en {n} persona en SOJI, últimos 90 días.", "Basado en {n} personas en SOJI, últimos 90 días."],
    note: "Números de grupo, sin nombres ni rankings.",
  },
  summary: {
    title: "Tu semana pasada",
    done: "{done} de {goal} acciones de calidad",
    met: "Meta cumplida. ¡Buena semana!",
    notMet: "Esta semana es una nueva oportunidad.",
    days: ["{n} día con actividad", "{n} días con actividad"],
    next: { keep: "Siguiente paso: mantén la meta de esta semana.", raise: "Siguiente paso: vas bien, ¿subes la meta en 1?", start: "Siguiente paso: empieza hoy con 1 candidatura con CV." },
    cta: "Ver Progreso",
  },
  email: {
    title: "Tu semana pasada en SOJI",
    done: "Hiciste {done} de {goal} acciones de calidad y tuviste actividad {days} días.",
    met: "Meta cumplida. ¡Buena semana!",
    notMet: "Esta semana es una nueva oportunidad, sin presión.",
    next: { keep: "Siguiente paso: mantén la meta de esta semana.", raise: "Siguiente paso: ¿subes la meta en 1?", start: "Siguiente paso: empieza con 1 candidatura con CV." },
  },
  invite: {
    title: "Invitar",
    intro: "Por cada persona que cree una cuenta con tu enlace y complete su perfil, ganas 7 días de Pro.",
    create: "Crear mi enlace",
    copy: "Copiar enlace",
    copied: "Enlace copiado.",
    label: "Tu enlace de invitación",
    stats: "{pending} pendientes de completar el perfil · {rewarded} con días de Pro",
    rules: "Hasta 3 invitaciones con días de Pro al mes. Las cuentas de la misma persona, red o dispositivo no cuentan.",
    off: "Las invitaciones todavía no están disponibles.",
    error: "No se ha podido. Inténtalo de nuevo.",
  },
};

export const GAME2_COPY: Record<AppLocale, Game2Copy> = { pt: PT, en: EN, es: ES };

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

/** The weekly e-mail block (plain paragraphs; `renderAppEmail` escapes and wraps them). Pure, tested. */
export function summaryEmailBlock(s: WeekSummary, locale: AppLocale): string {
  const c = GAME2_COPY[locale].email;
  return [c.title, fill(c.done, { done: s.done, goal: s.goal, days: s.activeDays }), s.met ? c.met : c.notMet, c.next[s.next]].join("\n\n");
}
