import type { AppLocale } from "./copy";

/** Year in review (spec 2026-11-18 §7). The card text stays in Latin script (the image font has no Devanagari). */
const en = {
  title: "Your year",
  intro: "What you did this year, in one card you can share. Earnings stay private unless you choose to show them.",
  applications: "applications sent",
  interviews: "interviews and tests",
  platforms: "platforms",
  hours: "hours of work logged",
  modules: "Academy modules",
  certificate: "Academy certificate",
  earned: "earned",
  showMoney: "Show my earnings on the card",
  download: "Download image",
  share: "Share",
  cardTitle: "My {year} in remote work",
  cardFoot: "Made with SOJI · hiring.sojistudio.com",
  empty: "Nothing to show for this year yet. Your card fills in as you apply, work and learn.",
};
type C = typeof en;
const pt: C = {
  title: "O teu ano",
  intro: "O que fizeste este ano, num cartão que podes partilhar. Os ganhos ficam privados a não ser que escolhas mostrá-los.",
  applications: "candidaturas enviadas",
  interviews: "entrevistas e testes",
  platforms: "plataformas",
  hours: "horas de trabalho registadas",
  modules: "módulos da Academy",
  certificate: "Certificado da Academy",
  earned: "ganhos",
  showMoney: "Mostrar os meus ganhos no cartão",
  download: "Descarregar imagem",
  share: "Partilhar",
  cardTitle: "O meu {year} no trabalho remoto",
  cardFoot: "Feito com a SOJI · hiring.sojistudio.com",
  empty: "Ainda não há nada a mostrar este ano. O cartão enche-se à medida que te candidatas, trabalhas e aprendes.",
};
const es: C = {
  title: "Tu año",
  intro: "Lo que hiciste este año, en una tarjeta que puedes compartir. Tus ingresos quedan privados salvo que elijas mostrarlos.",
  applications: "candidaturas enviadas",
  interviews: "entrevistas y pruebas",
  platforms: "plataformas",
  hours: "horas de trabajo registradas",
  modules: "módulos de la Academy",
  certificate: "Certificado de la Academy",
  earned: "ingresos",
  showMoney: "Mostrar mis ingresos en la tarjeta",
  download: "Descargar imagen",
  share: "Compartir",
  cardTitle: "Mi {year} en el trabajo remoto",
  cardFoot: "Hecho con SOJI · hiring.sojistudio.com",
  empty: "Aún no hay nada que mostrar este año. La tarjeta se llena a medida que te postulas, trabajas y aprendes.",
};
export const YEAR_COPY: Record<AppLocale, C> = { en, pt, es };
