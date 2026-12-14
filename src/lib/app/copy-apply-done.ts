import type { AppLocale } from "./copy";

/** "Candidatura registada" + the 4-tap wizard (Pedro 2026-12-13). */
type C = {
  title: string;
  inApps: string;
  intro: string;
  step: string;
  skip: string;
  later: string;
  detected: string;
  detectedFix: string;
  langLevel: string;
  q: {
    where: { title: string; home: string; homeUnknown: string; eu: string; visa: string };
    work: { title: string; fulltime: string; parttime: string; contract: string; hourly: string };
    pay: { title: string; from: string; month: string; hour: string; undisclosed: string };
    tz: { title: string; same: string; h3: string; h6: string; any: string };
  };
  count: string;
  countOne: string;
  countNone: string;
  doneTitle: string;
  doneNoMatch: string;
  doneNoMatchCta: string;
  similar: string;
  seeAll: string;
  alerts: string;
  alertsBody: string;
  pro: string;
  proLink: string;
  close: string;
  saveError: string;
};

export const APPLY_DONE_COPY: Record<AppLocale, C> = {
  en: {
    title: "Application recorded",
    inApps: "It's in Applications",
    intro: "4 quick taps and we show you more roles like this one.",
    step: "{n} of {total}",
    skip: "Skip",
    later: "Later",
    detected: "From your CV: {facts}. Right?",
    detectedFix: "Fix",
    langLevel: "{lang} {level}",
    q: {
      where: { title: "Where can you legally work?", home: "Only in {country}", homeUnknown: "Only in my country", eu: "Anywhere in the EU", visa: "Abroad, with a visa" },
      work: { title: "What kind of work?", fulltime: "Full-time", parttime: "Part-time", contract: "Freelance", hourly: "By the hour" },
      pay: { title: "Minimum pay?", from: "From {amount}", month: "/month", hour: "/hour", undisclosed: "Rather not say" },
      tz: { title: "Hours and time zone", same: "My time zone only", h3: "Up to ±3 h", h6: "Up to ±6 h", any: "Any time zone" },
    },
    count: "{n} roles fit you",
    countOne: "1 role fits you",
    countNone: "No roles fit yet. New ones arrive every day.",
    doneTitle: "Done. Here's what fits you",
    doneNoMatch: "Add your CV and we show the roles that fit you.",
    doneNoMatchCta: "Add CV",
    similar: "Similar roles",
    seeAll: "See all",
    alerts: "Weekly e-mail with new roles",
    alertsBody: "Every Monday, only roles that fit you.",
    pro: "With SOJI Pro you see every role and apply without a weekly limit.",
    proLink: "See Pro",
    close: "Close",
    saveError: "Couldn't save. Try again.",
  },
  pt: {
    title: "Candidatura registada",
    inApps: "Está em Candidaturas",
    intro: "4 toques rápidos e mostramos-te mais vagas como esta.",
    step: "{n} de {total}",
    skip: "Saltar",
    later: "Mais tarde",
    detected: "Detetámos no teu CV: {facts}. Certo?",
    detectedFix: "Corrigir",
    langLevel: "{lang} {level}",
    q: {
      where: { title: "Onde podes trabalhar legalmente?", home: "Só em {country}", homeUnknown: "Só no meu país", eu: "Em toda a UE", visa: "Noutro país, com visto" },
      work: { title: "Que tipo de trabalho?", fulltime: "Tempo inteiro", parttime: "Part-time", contract: "Freelance", hourly: "À hora" },
      pay: { title: "Pagamento mínimo?", from: "A partir de {amount}", month: "/mês", hour: "/hora", undisclosed: "Prefiro não dizer" },
      tz: { title: "Horário e fuso", same: "Só o meu fuso", h3: "Até ±3 h", h6: "Até ±6 h", any: "Qualquer fuso" },
    },
    count: "{n} vagas encaixam em ti",
    countOne: "1 vaga encaixa em ti",
    countNone: "Ainda não há vagas que encaixem. Chegam novas todos os dias.",
    doneTitle: "Feito. Isto é o que encaixa em ti",
    doneNoMatch: "Adiciona o teu CV e mostramos-te as vagas que encaixam em ti.",
    doneNoMatchCta: "Adicionar CV",
    similar: "Vagas parecidas",
    seeAll: "Ver todas",
    alerts: "E-mail semanal com vagas novas",
    alertsBody: "Todas as segundas, só vagas que encaixam em ti.",
    pro: "Com o SOJI Pro vês todas as vagas e candidatas-te sem limite semanal.",
    proLink: "Ver o Pro",
    close: "Fechar",
    saveError: "Não deu para guardar. Tenta outra vez.",
  },
  es: {
    title: "Candidatura registrada",
    inApps: "Está en Candidaturas",
    intro: "4 toques rápidos y te mostramos más ofertas como esta.",
    step: "{n} de {total}",
    skip: "Saltar",
    later: "Más tarde",
    detected: "Detectamos en tu CV: {facts}. ¿Correcto?",
    detectedFix: "Corregir",
    langLevel: "{lang} {level}",
    q: {
      where: { title: "¿Dónde puedes trabajar legalmente?", home: "Solo en {country}", homeUnknown: "Solo en mi país", eu: "En toda la UE", visa: "En otro país, con visado" },
      work: { title: "¿Qué tipo de trabajo?", fulltime: "Jornada completa", parttime: "Media jornada", contract: "Freelance", hourly: "Por horas" },
      pay: { title: "¿Pago mínimo?", from: "Desde {amount}", month: "/mes", hour: "/hora", undisclosed: "Prefiero no decirlo" },
      tz: { title: "Horario y zona horaria", same: "Solo mi zona", h3: "Hasta ±3 h", h6: "Hasta ±6 h", any: "Cualquier zona" },
    },
    count: "{n} ofertas encajan contigo",
    countOne: "1 oferta encaja contigo",
    countNone: "Aún no hay ofertas que encajen. Llegan nuevas cada día.",
    doneTitle: "Listo. Esto es lo que encaja contigo",
    doneNoMatch: "Añade tu CV y te mostramos las ofertas que encajan contigo.",
    doneNoMatchCta: "Añadir CV",
    similar: "Ofertas parecidas",
    seeAll: "Ver todas",
    alerts: "E-mail semanal con ofertas nuevas",
    alertsBody: "Cada lunes, solo ofertas que encajan contigo.",
    pro: "Con SOJI Pro ves todas las ofertas y te postulas sin límite semanal.",
    proLink: "Ver Pro",
    close: "Cerrar",
    saveError: "No se pudo guardar. Inténtalo de nuevo.",
  },
};

/** Pro card after the free analysis (Pedro 2026-12-13): the tailored version, blurred, and what Pro does with it. */
/** Jobs without a free match level (Pedro 2026-12-14: the card shows on every job): no "3 gaps" claim. */
export const PRO_CARD_PLAIN: Record<AppLocale, { title: string; body: string }> = {
  en: { title: "See your CV tailored to this role", body: "Pro reads this ad, rewrites your CV for it and writes the message. You review it before sending." },
  pt: { title: "Vê o teu CV adaptado a esta vaga", body: "O Pro lê este anúncio, reescreve o teu CV para ele e escreve a mensagem. Revês tudo antes de enviar." },
  es: { title: "Mira tu CV adaptado a esta oferta", body: "Pro lee este anuncio, reescribe tu CV para él y redacta el mensaje. Lo revisas antes de enviar." },
};

export const PRO_CARD_COPY: Record<AppLocale, { title: string; body: string; cta: string; docLabel: string }> = {
  en: { title: "Your CV, tailored to this role", body: "Pro rewrites your CV for this ad, fixes the 3 gaps and writes the message. You review it before sending.", cta: "Tailor with Pro", docLabel: "Preview of the tailored CV, available with Pro" },
  pt: { title: "O teu CV, adaptado a esta vaga", body: "O Pro reescreve o teu CV para este anúncio, corrige as 3 lacunas e escreve a mensagem. Revês tudo antes de enviar.", cta: "Adaptar com o Pro", docLabel: "Pré-visualização do CV adaptado, disponível com o Pro" },
  es: { title: "Tu CV, adaptado a esta oferta", body: "Pro reescribe tu CV para este anuncio, corrige las 3 carencias y redacta el mensaje. Lo revisas antes de enviar.", cta: "Adaptar con Pro", docLabel: "Vista previa del CV adaptado, disponible con Pro" },
};
