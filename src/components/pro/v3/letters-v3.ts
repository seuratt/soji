import type { ProV3Copy } from "./types";

/**
 * Part 2 of SPEC_WIZARD_CV_PRIMEIRO_2026-12-16 (Pedro 16/12): with the `prep_letters` switch on, /pro stops promising a CV
 * tailored to each role and says "CV melhorado + carta e mensagem por vaga". Only the keys below change; everything else
 * keeps the live text. Hindi is a first draft and needs a human review before the switch goes on (decision 25).
 */
type Over = {
  pbRow: [string, string, string];
  stH: string;
  stTab: [string, string];
  pcPl: string;
  pcRow: string;
  lbCh: string;
  lbCap: string;
  readyc: string;
  hwT2: string;
  hwD2: string;
  metaTitle: string;
  metaDesc: string;
  fqFree: string;
};

const OVER: Record<string, Over> = {
  en: {
    pbRow: ["A letter and message for each role", "Paste, prompt, check nothing was invented", "Improved CV, plus a letter and message per role, with your data locked"],
    stH: "Find. Write. Follow up.",
    stTab: ["A letter and message for each role", "SOJI reads the ad and your CV and writes the cover letter and the message for that role. It also lists what the ad asks and your CV does not show, so you add it in CV Studio. 1 AI credit for both."],
    pcPl: "40–60 AI credits a month, depending on plan: letter and message per role, or an improved CV",
    pcRow: "Improved CV + letter and message per role",
    lbCh: "Write",
    lbCap: "SOJI reads the ad and your CV and writes the letter and the message. You review every line before sending.",
    readyc: "Letter + message ready",
    hwT2: "A letter and message for each role",
    hwD2: "SOJI writes the cover letter and the message for the ad, from your CV. You see what the ad asks that your CV does not show.",
    metaTitle: "SOJI Pro: job search app with an improved CV and a letter for each role",
    metaDesc: "SOJI Pro is a job search app: it finds remote, hybrid and on-site roles open to your country, improves your CV and writes the cover letter and message for each role.",
    fqFree: "Everything in Pro, with 1 letter and message included. No card. On day 8 you go back to the free plan unless you subscribe.",
  },
  pt: {
    pbRow: ["Carta e mensagem para cada vaga", "Colar, pedir, verificar que nada foi inventado", "CV melhorado, mais carta e mensagem por vaga, com os teus dados bloqueados"],
    stH: "Encontra. Escreve. Acompanha.",
    stTab: ["Carta e mensagem para cada vaga", "O SOJI lê o anúncio e o teu CV e escreve a carta de apresentação e a mensagem para essa vaga. Também mostra o que o anúncio pede e o teu CV não mostra, para acrescentares no CV Studio. 1 crédito IA pelas duas."],
    pcPl: "40 a 60 créditos IA por mês, conforme o plano: carta e mensagem por vaga, ou CV melhorado",
    pcRow: "CV melhorado + carta e mensagem por vaga",
    lbCh: "Escrever",
    lbCap: "O SOJI lê o anúncio e o teu CV e escreve a carta e a mensagem. Revês cada linha antes de enviar.",
    readyc: "Carta + mensagem prontas",
    hwT2: "Carta e mensagem para cada vaga",
    hwD2: "O SOJI escreve a carta de apresentação e a mensagem para o anúncio, a partir do teu CV. Vês o que o anúncio pede e o teu CV não mostra.",
    metaTitle: "SOJI Pro: app de procura de emprego com CV melhorado e carta para cada vaga",
    metaDesc: "O SOJI Pro é uma app de procura de emprego: encontra vagas remotas, híbridas e presenciais abertas ao teu país, melhora o teu CV e escreve a carta e a mensagem para cada vaga.",
    fqFree: "Tudo o que está no Pro, com 1 carta e mensagem incluídas. Sem cartão. No dia 8 voltas ao plano grátis, a não ser que subscrevas.",
  },
  es: {
    pbRow: ["Carta y mensaje para cada oferta", "Pegar, pedir, comprobar que nada se inventó", "CV mejorado, más carta y mensaje por oferta, con tus datos bloqueados"],
    stH: "Encuentra. Escribe. Haz seguimiento.",
    stTab: ["Carta y mensaje para cada oferta", "SOJI lee el anuncio y tu CV y escribe la carta de presentación y el mensaje para esa oferta. También muestra lo que pide el anuncio y tu CV no muestra, para que lo añadas en CV Studio. 1 crédito IA por los dos."],
    pcPl: "40 a 60 créditos IA al mes, según el plan: carta y mensaje por oferta, o CV mejorado",
    pcRow: "CV mejorado + carta y mensaje por oferta",
    lbCh: "Escribir",
    lbCap: "SOJI lee el anuncio y tu CV y escribe la carta y el mensaje. Revisas cada línea antes de enviar.",
    readyc: "Carta + mensaje listos",
    hwT2: "Carta y mensaje para cada oferta",
    hwD2: "SOJI escribe la carta de presentación y el mensaje para el anuncio, a partir de tu CV. Ves lo que pide el anuncio y tu CV no muestra.",
    metaTitle: "SOJI Pro: app de búsqueda de empleo con CV mejorado y carta para cada oferta",
    metaDesc: "SOJI Pro es una app de búsqueda de empleo: encuentra ofertas remotas, híbridas y presenciales abiertas a tu país, mejora tu CV y escribe la carta y el mensaje para cada oferta.",
    fqFree: "Todo lo de Pro, con 1 carta y mensaje incluidos. Sin tarjeta. El día 8 vuelves al plan gratis, salvo que te suscribas.",
  },
  fr: {
    pbRow: ["Une lettre et un message pour chaque offre", "Coller, demander, vérifier que rien n'a été inventé", "CV amélioré, plus une lettre et un message par offre, vos données verrouillées"],
    stH: "Trouver. Écrire. Suivre.",
    stTab: ["Une lettre et un message pour chaque offre", "SOJI lit l'annonce et votre CV et rédige la lettre de motivation et le message pour cette offre. Il montre aussi ce que l'annonce demande et que votre CV ne montre pas, à ajouter dans CV Studio. 1 crédit IA pour les deux."],
    pcPl: "40 à 60 crédits IA par mois selon l'offre : lettre et message par offre, ou CV amélioré",
    pcRow: "CV amélioré + lettre et message par offre",
    lbCh: "Écrire",
    lbCap: "SOJI lit l'annonce et votre CV et rédige la lettre et le message. Vous relisez chaque ligne avant d'envoyer.",
    readyc: "Lettre + message prêts",
    hwT2: "Une lettre et un message pour chaque offre",
    hwD2: "SOJI rédige la lettre de motivation et le message pour l'annonce, à partir de votre CV. Vous voyez ce que l'annonce demande et que votre CV ne montre pas.",
    metaTitle: "SOJI Pro : l'app de recherche d'emploi avec un CV amélioré et une lettre pour chaque offre",
    metaDesc: "SOJI Pro est une app de recherche d'emploi : elle trouve des offres à distance, hybrides et sur site ouvertes à votre pays, améliore votre CV et rédige la lettre et le message pour chaque offre.",
    fqFree: "Tout ce qui est dans Pro, avec 1 lettre et message inclus. Sans carte. Le 8e jour, vous revenez au plan gratuit, sauf si vous vous abonnez.",
  },
  de: {
    pbRow: ["Anschreiben und Nachricht für jede Stelle", "Einfügen, anfragen, prüfen, dass nichts erfunden wurde", "Verbesserter Lebenslauf, dazu Anschreiben und Nachricht pro Stelle, deine Daten gesperrt"],
    stH: "Finden. Schreiben. Nachfassen.",
    stTab: ["Anschreiben und Nachricht für jede Stelle", "SOJI liest die Anzeige und deinen Lebenslauf und schreibt das Anschreiben und die Nachricht für diese Stelle. Es zeigt auch, was die Anzeige verlangt und dein Lebenslauf nicht zeigt, damit du es im CV Studio ergänzt. 1 KI-Credit für beides."],
    pcPl: "40–60 KI-Credits pro Monat, je nach Plan: Anschreiben und Nachricht pro Stelle oder ein verbesserter Lebenslauf",
    pcRow: "Verbesserter Lebenslauf + Anschreiben und Nachricht pro Stelle",
    lbCh: "Schreiben",
    lbCap: "SOJI liest die Anzeige und deinen Lebenslauf und schreibt Anschreiben und Nachricht. Du prüfst jede Zeile vor dem Senden.",
    readyc: "Anschreiben + Nachricht fertig",
    hwT2: "Anschreiben und Nachricht für jede Stelle",
    hwD2: "SOJI schreibt Anschreiben und Nachricht für die Anzeige, aus deinem Lebenslauf. Du siehst, was die Anzeige verlangt und dein Lebenslauf nicht zeigt.",
    metaTitle: "SOJI Pro: Jobsuche-App mit verbessertem Lebenslauf und Anschreiben für jede Stelle",
    metaDesc: "SOJI Pro ist eine Jobsuche-App: Sie findet Remote-, Hybrid- und Vor-Ort-Stellen, die für dein Land offen sind, verbessert deinen Lebenslauf und schreibt Anschreiben und Nachricht für jede Stelle.",
    fqFree: "Alles aus Pro, mit 1 Anschreiben und Nachricht inklusive. Keine Karte. Am 8. Tag gehst du zurück zum kostenlosen Plan, außer du abonnierst.",
  },
  it: {
    pbRow: ["Lettera e messaggio per ogni offerta", "Incolla, chiedi, verifica che nulla sia inventato", "CV migliorato, più lettera e messaggio per offerta, con i tuoi dati bloccati"],
    stH: "Trova. Scrivi. Segui.",
    stTab: ["Lettera e messaggio per ogni offerta", "SOJI legge l'annuncio e il tuo CV e scrive la lettera di presentazione e il messaggio per quell'offerta. Mostra anche cosa chiede l'annuncio e il tuo CV non mostra, da aggiungere in CV Studio. 1 credito IA per entrambi."],
    pcPl: "40–60 crediti IA al mese, secondo il piano: lettera e messaggio per offerta, o CV migliorato",
    pcRow: "CV migliorato + lettera e messaggio per offerta",
    lbCh: "Scrivere",
    lbCap: "SOJI legge l'annuncio e il tuo CV e scrive la lettera e il messaggio. Rivedi ogni riga prima di inviare.",
    readyc: "Lettera + messaggio pronti",
    hwT2: "Lettera e messaggio per ogni offerta",
    hwD2: "SOJI scrive la lettera di presentazione e il messaggio per l'annuncio, dal tuo CV. Vedi cosa chiede l'annuncio e il tuo CV non mostra.",
    metaTitle: "SOJI Pro: app per cercare lavoro con CV migliorato e lettera per ogni offerta",
    metaDesc: "SOJI Pro è un'app per cercare lavoro: trova offerte da remoto, ibride e in sede aperte al tuo paese, migliora il tuo CV e scrive la lettera e il messaggio per ogni offerta.",
    fqFree: "Tutto ciò che c'è in Pro, con 1 lettera e messaggio inclusi. Senza carta. L'8° giorno torni al piano gratuito, a meno che non ti abboni.",
  },
  hi: {
    pbRow: ["हर नौकरी के लिए पत्र और संदेश", "पेस्ट करें, पूछें, जाँचें कि कुछ भी गढ़ा नहीं गया", "बेहतर CV, साथ में हर नौकरी के लिए पत्र और संदेश, आपका डेटा सुरक्षित"],
    stH: "खोजें। लिखें। फॉलो-अप करें।",
    stTab: ["हर नौकरी के लिए पत्र और संदेश", "SOJI विज्ञापन और आपका CV पढ़कर उस नौकरी के लिए कवर लेटर और संदेश लिखता है। यह यह भी दिखाता है कि विज्ञापन क्या माँगता है जो आपका CV नहीं दिखाता, ताकि आप उसे CV Studio में जोड़ सकें। दोनों के लिए 1 AI क्रेडिट।"],
    pcPl: "योजना के अनुसार हर महीने 40–60 AI क्रेडिट: हर नौकरी के लिए पत्र और संदेश, या बेहतर CV",
    pcRow: "बेहतर CV + हर नौकरी के लिए पत्र और संदेश",
    lbCh: "लिखें",
    lbCap: "SOJI विज्ञापन और आपका CV पढ़कर पत्र और संदेश लिखता है। भेजने से पहले आप हर पंक्ति देखते हैं।",
    readyc: "पत्र + संदेश तैयार",
    hwT2: "हर नौकरी के लिए पत्र और संदेश",
    hwD2: "SOJI आपके CV से विज्ञापन के लिए कवर लेटर और संदेश लिखता है। आप देखते हैं कि विज्ञापन क्या माँगता है जो आपका CV नहीं दिखाता।",
    metaTitle: "SOJI Pro: बेहतर CV और हर नौकरी के लिए पत्र वाला जॉब सर्च ऐप",
    metaDesc: "SOJI Pro एक जॉब सर्च ऐप है: यह आपके देश के लिए खुली रिमोट, हाइब्रिड और ऑफ़िस नौकरियाँ ढूँढता है, आपका CV बेहतर बनाता है और हर नौकरी के लिए पत्र और संदेश लिखता है।",
    fqFree: "Pro में सब कुछ, 1 पत्र और संदेश शामिल। कोई कार्ड नहीं। 8वें दिन आप मुफ़्त योजना पर लौट आते हैं, जब तक आप सदस्यता न लें।",
  },
};

type Loose = Record<string, unknown>;
const setAt = (c: Loose, key: string, i: number, v: string) => {
  const a = c[key];
  if (Array.isArray(a) && i < a.length) c[key] = a.map((x, j) => (j === i ? v : x));
};
const setRow = (c: Loose, key: string, i: number, cells: string[]) => {
  const a = c[key];
  if (!Array.isArray(a) || !Array.isArray(a[i])) return;
  c[key] = a.map((row, j) => (j === i ? (row as unknown[]).map((x, k) => (k < cells.length ? cells[k] : x)) : row));
};

/** /pro v3 copy with the Part 2 wording (switch `prep_letters` on). Unknown locales fall back to English. */
export function lettersV3Copy(copy: ProV3Copy, locale: string): ProV3Copy {
  const o = OVER[locale] ?? OVER.en;
  const c = { ...(copy as unknown as Loose) };
  setRow(c, "pb.rows", 2, o.pbRow);
  if (typeof c["st.h"] === "string") c["st.h"] = o.stH;
  setRow(c, "st.tabs", 1, o.stTab);
  setAt(c, "pc.pl", 2, o.pcPl);
  setRow(c, "pc.crows", 4, [o.pcRow]);
  setRow(c, "lb.ch", 1, [(Array.isArray(c["lb.ch"]) && Array.isArray((c["lb.ch"] as unknown[][])[1]) ? String((c["lb.ch"] as unknown[][])[1][0]) : "2"), o.lbCh]);
  setAt(c, "lb.cap", 1, o.lbCap);
  if (typeof c["app.readyc"] === "string") c["app.readyc"] = o.readyc;
  if (typeof c["hw.t2"] === "string") c["hw.t2"] = o.hwT2;
  if (typeof c["hw.d2"] === "string") c["hw.d2"] = o.hwD2;
  if (typeof c["meta.title"] === "string") c["meta.title"] = o.metaTitle;
  if (typeof c["meta.desc"] === "string") c["meta.desc"] = o.metaDesc;
  // The free-week answer (Onda B rewrites the FAQ when it is on; then this row is already its own text).
  const fq = c.fq;
  if (Array.isArray(fq) && Array.isArray(fq[2]) && /CV/.test(String(fq[2][1]))) setRow(c, "fq", 2, [String(fq[2][0]), o.fqFree]);
  return c as unknown as ProV3Copy;
}

export const LETTERS_V3_LOCALES = Object.keys(OVER);
