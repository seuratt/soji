import type { CvFitLevel } from "./cvfit";

/**
 * Copy of the job-page CV modal (lib/job-match/cvfit.ts) that the match card's copy (lib/job-match/copy.ts: form labels, errors,
 * gap lines) does not already have. Every live site language; the keys must match across languages (cvfit-copy.test.ts).
 * Rules: no number for the free level, no promise of interviews or replies, one line saying the CV is not kept.
 */
export type CvFitCopy = {
  title: string;
  privacy: string;
  levelLabel: string;
  level: Record<CvFitLevel, string>;
  levelHint: Record<CvFitLevel, string>;
  gapsTitle: string;
  cta: string;
  close: string;
  again: string;
};

const pt: CvFitCopy = {
  title: "O teu CV face a esta vaga",
  privacy: "Não guardamos o teu CV.",
  levelLabel: "Compatibilidade",
  level: { strong: "Forte", good: "Bom", weak: "Fraco" },
  levelHint: {
    strong: "O teu CV já cobre o essencial desta vaga.",
    good: "Encaixa, mas há pontos a reforçar antes de candidatares.",
    weak: "Há pontos importantes que o teu CV ainda não mostra.",
  },
  gapsTitle: "O que corrigir",
  cta: "Corrigir e candidatar na App",
  close: "Fechar",
  again: "Verificar outro CV",
};

const en: CvFitCopy = {
  title: "Your CV against this job",
  privacy: "We don’t store your CV.",
  levelLabel: "Match",
  level: { strong: "Strong", good: "Good", weak: "Weak" },
  levelHint: {
    strong: "Your CV already covers the essentials of this job.",
    good: "It fits, but a few points need work before you apply.",
    weak: "Your CV doesn’t show some important points yet.",
  },
  gapsTitle: "What to fix",
  cta: "Fix it and apply in the App",
  close: "Close",
  again: "Check another CV",
};

const es: CvFitCopy = {
  title: "Tu CV frente a esta oferta",
  privacy: "No guardamos tu CV.",
  levelLabel: "Compatibilidad",
  level: { strong: "Fuerte", good: "Buena", weak: "Débil" },
  levelHint: {
    strong: "Tu CV ya cubre lo esencial de esta oferta.",
    good: "Encaja, pero hay puntos que reforzar antes de postularte.",
    weak: "Tu CV todavía no muestra algunos puntos importantes.",
  },
  gapsTitle: "Qué corregir",
  cta: "Corregir y postularme en la App",
  close: "Cerrar",
  again: "Revisar otro CV",
};

const fr: CvFitCopy = {
  title: "Votre CV face à cette offre",
  privacy: "Nous ne conservons pas votre CV.",
  levelLabel: "Compatibilité",
  level: { strong: "Forte", good: "Bonne", weak: "Faible" },
  levelHint: {
    strong: "Votre CV couvre déjà l’essentiel de cette offre.",
    good: "Il correspond, mais quelques points sont à renforcer avant de postuler.",
    weak: "Votre CV ne montre pas encore certains points importants.",
  },
  gapsTitle: "Ce qu’il faut corriger",
  cta: "Corriger et postuler dans l’App",
  close: "Fermer",
  again: "Vérifier un autre CV",
};

const de: CvFitCopy = {
  title: "Ihr Lebenslauf und diese Stelle",
  privacy: "Wir speichern Ihren Lebenslauf nicht.",
  levelLabel: "Passung",
  level: { strong: "Stark", good: "Gut", weak: "Schwach" },
  levelHint: {
    strong: "Ihr Lebenslauf deckt das Wesentliche dieser Stelle bereits ab.",
    good: "Er passt, aber einige Punkte sollten Sie vor der Bewerbung stärken.",
    weak: "Ihr Lebenslauf zeigt einige wichtige Punkte noch nicht.",
  },
  gapsTitle: "Was Sie verbessern sollten",
  cta: "In der App verbessern und bewerben",
  close: "Schließen",
  again: "Anderen Lebenslauf prüfen",
};

const it: CvFitCopy = {
  title: "Il tuo CV rispetto a questa offerta",
  privacy: "Non conserviamo il tuo CV.",
  levelLabel: "Compatibilità",
  level: { strong: "Alta", good: "Buona", weak: "Bassa" },
  levelHint: {
    strong: "Il tuo CV copre già l’essenziale di questa offerta.",
    good: "È adatto, ma ci sono punti da rafforzare prima di candidarti.",
    weak: "Il tuo CV non mostra ancora alcuni punti importanti.",
  },
  gapsTitle: "Cosa correggere",
  cta: "Correggi e candidati nell’App",
  close: "Chiudi",
  again: "Controlla un altro CV",
};

const hi: CvFitCopy = {
  title: "इस नौकरी के सामने आपका CV",
  privacy: "हम आपका CV सेव नहीं करते।",
  levelLabel: "मेल",
  level: { strong: "मज़बूत", good: "अच्छा", weak: "कमज़ोर" },
  levelHint: {
    strong: "आपका CV इस नौकरी की ज़रूरी बातें पहले से दिखाता है।",
    good: "यह मेल खाता है, पर आवेदन से पहले कुछ बातें मज़बूत करनी हैं।",
    weak: "आपका CV अभी कुछ ज़रूरी बातें नहीं दिखाता।",
  },
  gapsTitle: "क्या सुधारें",
  cta: "App में सुधारें और आवेदन करें",
  close: "बंद करें",
  again: "दूसरा CV जाँचें",
};

export const CVFIT_COPY: Record<string, CvFitCopy> = { en, pt, es, fr, de, it, hi };
export const cvFitCopy = (locale: string): CvFitCopy => CVFIT_COPY[locale] ?? en;
