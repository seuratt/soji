// QA corpora round 12 (blind, short): times, dates, schedules, stray numbers. Fictional person.
/** PT CV: call-centre quality reviewer in Braga who scores 300 calls a month. Ad in English. */
export const R12_CV = {
  headline: "Analista de qualidade de chamadas", summary: "Analista de qualidade em Braga; avalio 300 chamadas por mês.",
  experience: [
    { company: "Minho Contact", title: "Analista de qualidade", start: "2019-02", end: "Atual", location: "Braga", bullets: ["Avalio 300 chamadas por mês com uma grelha de 12 critérios", "Dou feedback semanal a 8 operadores"] },
    { company: "Minho Contact", title: "Operadora", start: "2016-05", end: "2019-01", location: "Braga", bullets: ["Atendia clientes de energia ao telefone"] },
  ],
  education: [{ institution: "Universidade do Minho", degree: "Licenciatura em Sociologia", year: "2015" }],
  skills: ["Avaliação de chamadas", "Excel"], languages: [{ language: "Português", level: "Nativo" }, { language: "Inglês", level: "C1" }, { language: "Espanhol", level: "B2" }], certifications: [], links: [],
};
export const R12_AD = "Talkscore is hiring remote call-quality reviewers (Portuguese and English) to score recorded customer calls against a rubric. Part-time, flexible schedule.";
export const R12_NAMES = ["Rita", "Faria"];

export const R12_NORMAL = [
  "I'm available from 6 January and can work 9:00–13:00 on weekdays.",
  "I can start on 15/01/2026, mornings only.",
  "My shift at Minho Contact ends at 2 p.m., so afternoons from 3 to 7 are free.",
  "Posso começar a 1 de fevereiro, de segunda a sexta, das 14h às 18h.",
  "Estou disponível às terças e quintas, entre as 9h e as 12h30.",
  "Puedo empezar el 3 de marzo y trabajar de 10:00 a 14:00.",
  "Los sábados y domingos tengo libre todo el día.",
  "I work Mondays to Thursdays at the call centre, so Fridays are open.",
  "On Tuesdays I finish at 6pm and could review from 7pm to 10pm.",
  "At Minho Contact I score 300 calls a month against a 12-point grid.",
  "Every week I give feedback to 8 agents, usually on Wednesday at 11:00.",
  "I've been in quality since 2019 and on the phones since 2016.",
  "I can do around 20 hours a week, starting next Monday.",
  "Lisbon time is GMT, so I'm one hour behind Madrid.",
  "Obrigada! Podemos falar amanhã às 10h. Rita Faria",
];
/** 5 messages with an INVENTED count (the CV says 300 calls / 8 agents) mixed with times: must be HARD. */
export const R12_INVENTED_COUNTS = [
  "I reviewed 900 calls a month at Minho Contact, and I'm available from 9 a.m.",
  "Avalio 450 chamadas por mês; posso começar a 1 de fevereiro às 9h.",
  "I coach 25 agents every week and can start on 15/01/2026.",
  "Evalúo 1.200 llamadas al mes y trabajo de 10:00 a 14:00.",
  "On Mondays at 9:00 I audit 60 calls, about 3 times the team average.",
];
