import type { AppLocale } from "./copy";

/**
 * Part 2 of SPEC_WIZARD_CV_PRIMEIRO_2026-12-16 (prep_letters): the job panel's rules checklist, the Pro card and the AI
 * option once the per-job tailored CV is gone. App languages (en/pt/es), like the rest of the App.
 */
export type PrepLettersCopy = {
  checklist: {
    title: string;
    body: string;
    none: string;
    language: string;
    years: string;
    yearsUnknown: string;
    skill: string;
    add: string;
    other: string;
  };
  card: { title: string; body: string; plainTitle: string; plainBody: string; cta: string; docLabel: string };
  ai: { option: string; desc: string; submit: string; cost: string };
};

export const PREP_LETTERS_COPY: Record<AppLocale, PrepLettersCopy> = {
  en: {
    checklist: {
      title: "What this job asks and your CV does not show",
      body: "Read from the ad, no AI. If you have it, add it to your CV before applying.",
      none: "Your CV shows everything this ad names. Good to go.",
      language: "{language}",
      years: "{years}+ years of experience (your CV shows about {cv})",
      yearsUnknown: "{years}+ years of experience (your CV shows no dates)",
      skill: "{skill}",
      add: "Add in CV Studio",
      other: "Pick another CV",
    },
    card: {
      title: "Your cover letter and message for this job",
      body: "Pro writes the cover letter and the message for this ad, from your CV. 1 credit for both. You review them before sending.",
      plainTitle: "Your cover letter and message for this job",
      plainBody: "Pro reads this ad and writes the cover letter and the message from your CV. You review them before sending.",
      cta: "Write with Pro",
      docLabel: "Preview of the cover letter, available with Pro",
    },
    ai: { option: "Cover letter and message with AI", desc: "From your CV, for this ad. Your CV is not changed.", submit: "Write letter and message", cost: "Uses 1 credit for both." },
  },
  pt: {
    checklist: {
      title: "O que esta vaga pede e o teu CV não mostra",
      body: "Lido do anúncio, sem IA. Se tens, acrescenta ao CV antes de te candidatares.",
      none: "O teu CV mostra tudo o que este anúncio pede. Podes avançar.",
      language: "{language}",
      years: "{years}+ anos de experiência (o teu CV mostra cerca de {cv})",
      yearsUnknown: "{years}+ anos de experiência (o teu CV não tem datas)",
      skill: "{skill}",
      add: "Acrescentar no CV Studio",
      other: "Escolher outro CV",
    },
    card: {
      title: "A tua carta e mensagem para esta vaga",
      body: "O Pro escreve a carta de apresentação e a mensagem para este anúncio, a partir do teu CV. 1 crédito pelas duas. Revês tudo antes de enviar.",
      plainTitle: "A tua carta e mensagem para esta vaga",
      plainBody: "O Pro lê este anúncio e escreve a carta de apresentação e a mensagem a partir do teu CV. Revês tudo antes de enviar.",
      cta: "Escrever com o Pro",
      docLabel: "Pré-visualização da carta, disponível com o Pro",
    },
    ai: { option: "Carta e mensagem com IA", desc: "A partir do teu CV, para este anúncio. O teu CV não é alterado.", submit: "Escrever carta e mensagem", cost: "Usa 1 crédito pelas duas." },
  },
  es: {
    checklist: {
      title: "Lo que pide esta oferta y tu CV no muestra",
      body: "Leído del anuncio, sin IA. Si lo tienes, añádelo al CV antes de postularte.",
      none: "Tu CV muestra todo lo que pide este anuncio. Puedes seguir.",
      language: "{language}",
      years: "{years}+ años de experiencia (tu CV muestra unos {cv})",
      yearsUnknown: "{years}+ años de experiencia (tu CV no tiene fechas)",
      skill: "{skill}",
      add: "Añadir en CV Studio",
      other: "Elegir otro CV",
    },
    card: {
      title: "Tu carta y mensaje para esta oferta",
      body: "Pro escribe la carta de presentación y el mensaje para este anuncio, a partir de tu CV. 1 crédito por los dos. Lo revisas antes de enviar.",
      plainTitle: "Tu carta y mensaje para esta oferta",
      plainBody: "Pro lee este anuncio y escribe la carta de presentación y el mensaje a partir de tu CV. Lo revisas antes de enviar.",
      cta: "Escribir con Pro",
      docLabel: "Vista previa de la carta, disponible con Pro",
    },
    ai: { option: "Carta y mensaje con IA", desc: "A partir de tu CV, para este anuncio. Tu CV no cambia.", submit: "Escribir carta y mensaje", cost: "Usa 1 crédito por los dos." },
  },
};
