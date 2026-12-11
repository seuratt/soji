/**
 * /pro/how-matching-works (AEO/GEO decisions, Pedro 2026-12-11): a citable page for how SOJI Pro scores a role and where its
 * numbers come from. The scoring itself is explained by match-explainer-copy.ts (the App's real points, tested there).
 * Placeholders: {total} open roles, {date} day of the daily count.
 */
export type MethodCopy = {
  title: string;
  description: string;
  h1: string;
  lead: string;
  sourcesTitle: string;
  sources: string;
  back: string;
  cta: string;
};

const COPY: Record<string, MethodCopy> = {
  en: {
    title: "How SOJI Pro calculates job compatibility (0–100)",
    description: "How SOJI Pro scores each role from 0 to 100 without AI: CV, area, country, level and work mode, with a worked example, and where the job numbers come from.",
    h1: "How SOJI Pro calculates compatibility",
    lead: "SOJI Pro is a job search app that finds the roles you can apply to from your country and tailors your CV to each one. This page explains the percentage it shows next to every role, and where its numbers come from.",
    sourcesTitle: "Where the numbers come from",
    sources: "SOJI counts open roles every day: AI training roles from platforms such as Mercor and Micro1, Tech & Startups roles from company career pages, and roles from around the world. On {date} there were {total} open roles. A role leaves the count when its ad closes.",
    back: "Back to SOJI Pro",
    cta: "Try it free for 7 days",
  },
  pt: {
    title: "Como o SOJI Pro calcula a compatibilidade com cada vaga (0–100)",
    description: "Como o SOJI Pro dá a cada vaga uma pontuação de 0 a 100 sem IA: CV, área, país, nível e modo de trabalho, com um exemplo, e de onde vêm os números das vagas.",
    h1: "Como o SOJI Pro calcula a compatibilidade",
    lead: "O SOJI Pro é uma app de procura de emprego que encontra as vagas a que podes concorrer do teu país e adapta o teu CV a cada uma. Esta página explica a percentagem que aparece ao lado de cada vaga e de onde vêm os números.",
    sourcesTitle: "De onde vêm os números",
    sources: "O SOJI conta as vagas abertas todos os dias: vagas de treino de IA em plataformas como a Mercor e a Micro1, vagas de Tech & Startups nas páginas de carreiras das empresas e vagas de todo o mundo. A {date} havia {total} vagas abertas. Uma vaga sai da contagem quando o anúncio fecha.",
    back: "Voltar ao SOJI Pro",
    cta: "Experimentar 7 dias grátis",
  },
  es: {
    title: "Cómo calcula SOJI Pro la compatibilidad con cada oferta (0–100)",
    description: "Cómo SOJI Pro puntúa cada oferta de 0 a 100 sin IA: CV, área, país, nivel y modalidad, con un ejemplo, y de dónde salen los números de ofertas.",
    h1: "Cómo calcula SOJI Pro la compatibilidad",
    lead: "SOJI Pro es una app de búsqueda de empleo que encuentra las ofertas a las que puedes postularte desde tu país y adapta tu CV a cada una. Esta página explica el porcentaje que aparece junto a cada oferta y de dónde salen sus números.",
    sourcesTitle: "De dónde salen los números",
    sources: "SOJI cuenta las ofertas abiertas cada día: ofertas de entrenamiento de IA en plataformas como Mercor y Micro1, ofertas de Tech & Startups en las páginas de empleo de las empresas y ofertas de todo el mundo. El {date} había {total} ofertas abiertas. Una oferta sale del recuento cuando su anuncio cierra.",
    back: "Volver a SOJI Pro",
    cta: "Pruébalo gratis 7 días",
  },
  fr: {
    title: "Comment SOJI Pro calcule la compatibilité avec chaque offre (0–100)",
    description: "Comment SOJI Pro note chaque offre de 0 à 100 sans IA : CV, domaine, pays, niveau et mode de travail, avec un exemple, et d’où viennent les chiffres des offres.",
    h1: "Comment SOJI Pro calcule la compatibilité",
    lead: "SOJI Pro est une application de recherche d’emploi qui trouve les offres auxquelles vous pouvez postuler depuis votre pays et adapte votre CV à chacune. Cette page explique le pourcentage affiché à côté de chaque offre et d’où viennent ses chiffres.",
    sourcesTitle: "D’où viennent les chiffres",
    sources: "SOJI compte chaque jour les offres ouvertes : offres d’entraînement d’IA sur des plateformes comme Mercor et Micro1, offres Tech & Startups sur les pages carrières des entreprises et offres du monde entier. Le {date}, il y avait {total} offres ouvertes. Une offre sort du décompte quand son annonce ferme.",
    back: "Retour à SOJI Pro",
    cta: "Essayer 7 jours gratuits",
  },
  de: {
    title: "Wie SOJI Pro die Passung zu jeder Stelle berechnet (0–100)",
    description: "Wie SOJI Pro jede Stelle ohne KI von 0 bis 100 bewertet: Lebenslauf, Bereich, Land, Level und Arbeitsmodell, mit Beispiel, und woher die Stellenzahlen kommen.",
    h1: "Wie SOJI Pro die Passung berechnet",
    lead: "SOJI Pro ist eine Jobsuche-App, die die Stellen findet, auf die Sie sich aus Ihrem Land bewerben können, und Ihren Lebenslauf an jede anpasst. Diese Seite erklärt den Prozentwert neben jeder Stelle und woher die Zahlen kommen.",
    sourcesTitle: "Woher die Zahlen kommen",
    sources: "SOJI zählt jeden Tag die offenen Stellen: KI-Trainingsstellen auf Plattformen wie Mercor und Micro1, Tech-&-Startups-Stellen auf den Karriereseiten der Unternehmen und Stellen aus aller Welt. Am {date} gab es {total} offene Stellen. Eine Stelle fällt aus der Zählung, wenn ihre Anzeige schließt.",
    back: "Zurück zu SOJI Pro",
    cta: "7 Tage kostenlos testen",
  },
  it: {
    title: "Come SOJI Pro calcola la compatibilità con ogni offerta (0–100)",
    description: "Come SOJI Pro dà a ogni offerta un punteggio da 0 a 100 senza IA: CV, area, paese, livello e modalità di lavoro, con un esempio, e da dove vengono i numeri delle offerte.",
    h1: "Come SOJI Pro calcola la compatibilità",
    lead: "SOJI Pro è un’app per cercare lavoro che trova le offerte a cui puoi candidarti dal tuo paese e adatta il tuo CV a ognuna. Questa pagina spiega la percentuale accanto a ogni offerta e da dove vengono i suoi numeri.",
    sourcesTitle: "Da dove vengono i numeri",
    sources: "SOJI conta ogni giorno le offerte aperte: offerte di addestramento IA su piattaforme come Mercor e Micro1, offerte Tech & Startups dalle pagine lavora con noi delle aziende e offerte da tutto il mondo. Il {date} c’erano {total} offerte aperte. Un’offerta esce dal conteggio quando l’annuncio chiude.",
    back: "Torna a SOJI Pro",
    cta: "Provalo gratis per 7 giorni",
  },
  hi: {
    title: "SOJI Pro हर नौकरी से मेल कैसे निकालता है (0–100)",
    description: "SOJI Pro बिना AI के हर नौकरी को 0 से 100 तक कैसे आँकता है: CV, क्षेत्र, देश, स्तर और काम का तरीका, एक उदाहरण के साथ, और नौकरियों की संख्या कहाँ से आती है।",
    h1: "SOJI Pro मेल कैसे निकालता है",
    lead: "SOJI Pro एक नौकरी खोजने वाला ऐप है, जो वे नौकरियाँ ढूँढता है जिनके लिए आप अपने देश से आवेदन कर सकते हैं, और हर एक के लिए आपका CV ढालता है। यह पेज हर नौकरी के साथ दिखने वाले प्रतिशत और उसकी संख्याओं का स्रोत समझाता है।",
    sourcesTitle: "संख्याएँ कहाँ से आती हैं",
    sources: "SOJI हर दिन खुली नौकरियाँ गिनता है: Mercor और Micro1 जैसे प्लेटफ़ॉर्म पर AI ट्रेनिंग की नौकरियाँ, कंपनियों के करियर पेज पर Tech & Startups की नौकरियाँ, और दुनिया भर की नौकरियाँ। {date} को {total} खुली नौकरियाँ थीं। विज्ञापन बंद होते ही नौकरी गिनती से हट जाती है।",
    back: "SOJI Pro पर वापस",
    cta: "7 दिन मुफ़्त आज़माएँ",
  },
};

export const methodCopy = (locale: string): MethodCopy => COPY[locale] ?? COPY.en;
export const METHOD_LOCALES = Object.keys(COPY);
