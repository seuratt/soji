import type { AppLocale } from "./copy";
import type { WeekSummary } from "./gamification/phase2";
import { pluralGame } from "./copy-gamification";

/**
 * APP-554 phase 2 copy (PT-PT, en, es): leagues, anonymous comparison, the Monday summary (screen and e-mail block) and
 * invites. Same tone as phase 1: a warm coach, never guilt, never "vais perder".
 */
type Pair = [one: string, many: string];
export type Game2Copy = {
  league: {
    title: string; meta: string; intro: string; join: string; leave: string; joined: string; left: string; pending: string;
    caption: string; cols: { rank: string; who: string; xp: string }; me: string; paused: string; tier: string; tierNames: string[];
    rules: string; error: string; you: string; place: string; howLabel: string; how: string; hint: string;
  };
  peers: { title: string; line: string; interview: string; rare: string; base: Pair; note: string };
  summary: { title: string; done: string; met: string; notMet: string; paused: string; days: Pair; next: Record<WeekSummary["next"], string>; cta: string };
  email: { title: string; done: string; days: Pair; met: string; notMet: string; paused: string; next: Record<WeekSummary["next"], string> };
  invite: { title: string; intro: string; create: string; copy: string; copied: string; label: string; stats: string; rules: string; off: string; error: string; subscriber: string; billingOff: string };
};

const PT: Game2Copy = {
  league: {
    title: "Liga",
    meta: "Opcional e anónima",
    intro: "Compete à semana com até 30 pessoas, pela XP da liga (candidaturas pelo anúncio, follow-ups, entrevistas). Ninguém vê o teu nome: aparece um pseudónimo.",
    join: "Entrar na liga",
    leave: "Sair da liga",
    joined: "Entraste. A tua liga começa na próxima segunda-feira.",
    left: "Saíste da liga. Esta semana contas com a XP que já tinhas; podes voltar quando quiseres.",
    pending: "A tua liga começa na próxima segunda-feira. As ligas formam-se no início de cada semana.",
    caption: "Liga desta semana, por XP da liga",
    cols: { rank: "Posição", who: "Pessoa", xp: "XP da liga" },
    me: "Tu",
    paused: "Em pausa",
    tier: "Divisão {tier}: {name}",
    tierNames: ["Bronze", "Prata", "Ouro", "Safira", "Diamante"],
    howLabel: "Como funciona",
    how: "Na liga contam candidaturas abertas pelo anúncio na SOJI («Abrir anúncio»), follow-ups, entrevistas e rejeições registadas. Candidaturas manuais contam para a tua meta (até 3 por dia), não para a liga. Na liga contam até 5 candidaturas por dia.",
    hint: "Abre o anúncio a partir da SOJI para a candidatura contar na liga.",
    rules: "Cada semana vai de segunda a domingo no teu fuso; a liga fecha segunda às 12:00 UTC. Os primeiros 20 % sobem e os últimos 20 % descem (só em ligas com 10 ou mais pessoas; empates a 0 XP não descem; um empate que não cabe nos lugares de subida não sobe). Com uma pausa que já vinha da semana anterior manténs a divisão, sem competir; sair ou esconder o progresso a meio conta com a XP desse momento.",
    error: "Não foi possível. Tenta outra vez.",
    you: "Estás em {rank} com {xp} XP.",
    place: "{rank}.º",
  },
  peers: {
    title: "Pessoas com um perfil como o teu",
    line: "Candidatam-se a {n} vagas por semana",
    interview: "1 entrevista em cada {lo}–{hi} candidaturas",
    rare: "Menos de 1 entrevista em cada 20 candidaturas",
    base: ["Baseado em {n} pessoa na SOJI, últimos 90 dias.", "Baseado em {n} pessoas na SOJI, últimos 90 dias."],
    note: "Números de grupo, sem nomes nem rankings.",
  },
  summary: {
    title: "A tua semana passada",
    done: "{done} de {goal} ações de qualidade",
    met: "Meta cumprida. Boa semana!",
    notMet: "Esta semana é uma nova oportunidade.",
    paused: "Estiveste em pausa. Que bom ver-te de volta!",
    days: ["{n} dia com atividade", "{n} dias com atividade"],
    next: { keep: "Próximo passo: mantém a meta desta semana.", raise: "Próximo passo: estás em forma, que tal subir a meta em 1?", start: "Próximo passo: começa com 1 candidatura com CV hoje." },
    cta: "Ver Progresso",
  },
  email: {
    title: "A tua semana passada na SOJI",
    done: "Fizeste {done} de {goal} ações de qualidade e tiveste atividade em {days}.",
    days: ["{n} dia", "{n} dias"],
    met: "Meta cumprida. Boa semana!",
    notMet: "Esta semana é uma nova oportunidade, sem pressão.",
    paused: "Estiveste em pausa na semana passada. Que bom ver-te de volta!",
    next: { keep: "Próximo passo: mantém a meta desta semana.", raise: "Próximo passo: que tal subir a meta em 1?", start: "Próximo passo: começa com 1 candidatura com CV." },
  },
  invite: {
    title: "Convidar",
    intro: "Por cada pessoa que crie conta com o teu link e comece a usar a App, ganhas 7 dias de Pro.",
    create: "Criar o meu link",
    copy: "Copiar link",
    copied: "Link copiado.",
    label: "O teu link de convite",
    stats: "{pending} ainda a começar · {rewarded} com dias de Pro",
    rules: "Conta quando a pessoa confirma o email, completa o perfil e usa a App em 3 dias nas primeiras 2 semanas. Até 3 convites com dias de Pro por mês; contas da mesma pessoa, rede ou dispositivo não contam.",
    off: "Os convites ainda não estão disponíveis.",
    error: "Não foi possível. Tenta outra vez.",
    subscriber: "Tens uma subscrição ativa: os 7 dias são somados à tua próxima renovação.",
    billingOff: "Os dias de Pro só são dados quando os pagamentos estiverem ligados.",
  },
};

const EN: Game2Copy = {
  league: {
    title: "League",
    meta: "Optional and anonymous",
    intro: "Compete each week with up to 30 people, by league XP (applications from the listing, follow-ups, interviews). Nobody sees your name: a pseudonym shows instead.",
    join: "Join the league",
    leave: "Leave the league",
    joined: "You're in. Your league starts next Monday.",
    left: "You left the league. This week you count with the XP you had; come back whenever you like.",
    pending: "Your league starts next Monday. Leagues form at the start of each week.",
    caption: "This week's league, by league XP",
    cols: { rank: "Place", who: "Person", xp: "League XP" },
    me: "You",
    paused: "On a break",
    tier: "Division {tier}: {name}",
    tierNames: ["Bronze", "Silver", "Gold", "Sapphire", "Diamond"],
    howLabel: "How it works",
    how: "The league counts applications opened from the listing in SOJI (“Open the listing”), follow-ups, interviews and logged rejections. Manual applications count towards your goal (up to 3 a day), not the league. Up to 5 applications a day count in the league.",
    hint: "Open the listing from SOJI so the application counts in the league.",
    rules: "Each week runs Monday to Sunday in your time zone; the league closes on Monday at 12:00 UTC. The top 20 % move up and the bottom 20 % move down (only in leagues of 10 or more; ties at 0 XP never move down; a tie that doesn't fit in the promotion places doesn't move up). With a break that started before the week you keep your division without competing; leaving or hiding your progress mid-week counts with the XP you had then.",
    error: "Couldn't do that. Please try again.",
    you: "You're {rank} with {xp} XP.",
    place: "#{rank}",
  },
  peers: {
    title: "People with a profile like yours",
    line: "Apply to {n} roles a week",
    interview: "1 interview for every {lo}–{hi} applications",
    rare: "Fewer than 1 interview for every 20 applications",
    base: ["Based on {n} person on SOJI, last 90 days.", "Based on {n} people on SOJI, last 90 days."],
    note: "Group numbers, no names or rankings.",
  },
  summary: {
    title: "Your last week",
    done: "{done} of {goal} quality actions",
    met: "Goal met. Good week!",
    notMet: "This week is a fresh start.",
    paused: "You were on a break. Good to see you back!",
    days: ["{n} active day", "{n} active days"],
    next: { keep: "Next step: keep this week's goal.", raise: "Next step: you're on a roll, raise the goal by 1?", start: "Next step: start with 1 application with a CV today." },
    cta: "See Progress",
  },
  email: {
    title: "Your last week on SOJI",
    done: "You did {done} of {goal} quality actions and were active on {days}.",
    days: ["{n} day", "{n} days"],
    met: "Goal met. Good week!",
    notMet: "This week is a fresh start, no pressure.",
    paused: "You were on a break last week. Good to see you back!",
    next: { keep: "Next step: keep this week's goal.", raise: "Next step: raise the goal by 1?", start: "Next step: start with 1 application with a CV." },
  },
  invite: {
    title: "Invite",
    intro: "For each person who signs up with your link and starts using the App, you get 7 days of Pro.",
    create: "Create my link",
    copy: "Copy link",
    copied: "Link copied.",
    label: "Your invite link",
    stats: "{pending} still getting started · {rewarded} with Pro days",
    rules: "It counts when the person confirms their e-mail, completes their profile and uses the App on 3 days in their first 2 weeks. Up to 3 invites with Pro days per month; accounts from the same person, network or device don't count.",
    off: "Invites aren't available yet.",
    error: "Couldn't do that. Please try again.",
    subscriber: "You have an active subscription: the 7 days are added to your next renewal.",
    billingOff: "Pro days are only given once payments are on.",
  },
};

const ES: Game2Copy = {
  league: {
    title: "Liga",
    meta: "Opcional y anónima",
    intro: "Compite cada semana con hasta 30 personas, por XP de liga (candidaturas desde el anuncio, seguimientos, entrevistas). Nadie ve tu nombre: aparece un seudónimo.",
    join: "Entrar en la liga",
    leave: "Salir de la liga",
    joined: "Ya estás. Tu liga empieza el próximo lunes.",
    left: "Has salido de la liga. Esta semana cuentas con la XP que ya tenías; puedes volver cuando quieras.",
    pending: "Tu liga empieza el próximo lunes. Las ligas se forman al inicio de cada semana.",
    caption: "Liga de esta semana, por XP de liga",
    cols: { rank: "Posición", who: "Persona", xp: "XP de liga" },
    me: "Tú",
    paused: "En pausa",
    tier: "División {tier}: {name}",
    tierNames: ["Bronce", "Plata", "Oro", "Zafiro", "Diamante"],
    howLabel: "Cómo funciona",
    how: "En la liga cuentan las candidaturas abiertas desde el anuncio en SOJI («Abrir el anuncio»), los seguimientos, las entrevistas y los rechazos registrados. Las candidaturas manuales cuentan para tu meta (hasta 3 al día), no para la liga. En la liga cuentan hasta 5 candidaturas al día.",
    hint: "Abre el anuncio desde SOJI para que la candidatura cuente en la liga.",
    rules: "Cada semana va de lunes a domingo en tu zona horaria; la liga cierra el lunes a las 12:00 UTC. El 20 % de arriba sube y el 20 % de abajo baja (solo en ligas de 10 o más; los empates a 0 XP no bajan; un empate que no cabe en los puestos de subida no sube). Con una pausa que empezó antes de la semana mantienes tu división sin competir; salir u ocultar el progreso a mitad de semana cuenta con la XP de ese momento.",
    error: "No se ha podido. Inténtalo de nuevo.",
    you: "Vas {rank} con {xp} XP.",
    place: "{rank}.º",
  },
  peers: {
    title: "Personas con un perfil como el tuyo",
    line: "Se postulan a {n} ofertas por semana",
    interview: "1 entrevista por cada {lo}–{hi} candidaturas",
    rare: "Menos de 1 entrevista por cada 20 candidaturas",
    base: ["Basado en {n} persona en SOJI, últimos 90 días.", "Basado en {n} personas en SOJI, últimos 90 días."],
    note: "Números de grupo, sin nombres ni rankings.",
  },
  summary: {
    title: "Tu semana pasada",
    done: "{done} de {goal} acciones de calidad",
    met: "Meta cumplida. ¡Buena semana!",
    notMet: "Esta semana es una nueva oportunidad.",
    paused: "Estuviste en pausa. ¡Qué bien verte de vuelta!",
    days: ["{n} día con actividad", "{n} días con actividad"],
    next: { keep: "Siguiente paso: mantén la meta de esta semana.", raise: "Siguiente paso: vas bien, ¿subes la meta en 1?", start: "Siguiente paso: empieza hoy con 1 candidatura con CV." },
    cta: "Ver Progreso",
  },
  email: {
    title: "Tu semana pasada en SOJI",
    done: "Hiciste {done} de {goal} acciones de calidad y tuviste actividad {days}.",
    days: ["{n} día", "{n} días"],
    met: "Meta cumplida. ¡Buena semana!",
    notMet: "Esta semana es una nueva oportunidad, sin presión.",
    paused: "Estuviste en pausa la semana pasada. ¡Qué bien verte de vuelta!",
    next: { keep: "Siguiente paso: mantén la meta de esta semana.", raise: "Siguiente paso: ¿subes la meta en 1?", start: "Siguiente paso: empieza con 1 candidatura con CV." },
  },
  invite: {
    title: "Invitar",
    intro: "Por cada persona que cree una cuenta con tu enlace y empiece a usar la App, ganas 7 días de Pro.",
    create: "Crear mi enlace",
    copy: "Copiar enlace",
    copied: "Enlace copiado.",
    label: "Tu enlace de invitación",
    stats: "{pending} aún empezando · {rewarded} con días de Pro",
    rules: "Cuenta cuando la persona confirma su e-mail, completa su perfil y usa la App 3 días en sus 2 primeras semanas. Hasta 3 invitaciones con días de Pro al mes; las cuentas de la misma persona, red o dispositivo no cuentan.",
    off: "Las invitaciones todavía no están disponibles.",
    error: "No se ha podido. Inténtalo de nuevo.",
    subscriber: "Tienes una suscripción activa: los 7 días se suman a tu próxima renovación.",
    billingOff: "Los días de Pro solo se dan cuando los pagos estén activados.",
  },
};

export const GAME2_COPY: Record<AppLocale, Game2Copy> = { pt: PT, en: EN, es: ES };

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

/** The weekly e-mail block (plain paragraphs; `renderAppEmail` escapes and wraps them). Pure, tested. */
export function summaryEmailBlock(s: WeekSummary, locale: AppLocale): string {
  const c = GAME2_COPY[locale].email;
  const days = pluralGame(s.activeDays, c.days, locale);
  if (s.paused) return [c.title, c.paused].join("\n\n");
  return [c.title, fill(c.done, { done: s.done, goal: s.goal, days }), s.met ? c.met : c.notMet, c.next[s.next]].join("\n\n");
}
