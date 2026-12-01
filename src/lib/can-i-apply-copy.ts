/**
 * Words of the "Can I apply from {country}?" tool (SEO-28). EN/PT/ES written by hand; FR/DE/IT/HI translated from EN with the
 * same structure; all 7 indexed (lead decision 2026-11-29). "From {country}" needs each language's article or contraction
 * ("from the Philippines", "a partir das Filipinas", "depuis le Royaume-Uni", "aus den USA", "dagli Stati Uniti").
 */
const FROM: Record<string, Record<string, string>> = {
  en: { US: "the US", GB: "the UK", PH: "the Philippines" },
  pt: {
    US: "dos Estados Unidos", GB: "do Reino Unido", CA: "do Canadá", AU: "da Austrália", PT: "de Portugal", BR: "do Brasil", ES: "de Espanha", MX: "do México",
    DE: "da Alemanha", FR: "de França", IT: "de Itália", IN: "da Índia", PK: "do Paquistão", BD: "do Bangladesh", PH: "das Filipinas", ID: "da Indonésia",
    VN: "do Vietname", EG: "do Egito", NG: "da Nigéria", KE: "do Quénia", ZA: "da África do Sul", MY: "da Malásia",
  },
  es: { GB: "el Reino Unido" },
  fr: {
    US: "les États-Unis", GB: "le Royaume-Uni", CA: "le Canada", AU: "l'Australie", PT: "le Portugal", BR: "le Brésil", ES: "l'Espagne", MX: "le Mexique",
    DE: "l'Allemagne", FR: "la France", IT: "l'Italie", IN: "l'Inde", PK: "le Pakistan", BD: "le Bangladesh", PH: "les Philippines", ID: "l'Indonésie",
    VN: "le Viêt Nam", EG: "l'Égypte", NG: "le Nigeria", KE: "le Kenya", ZA: "l'Afrique du Sud", MY: "la Malaisie",
  },
  de: { US: "den USA", GB: "dem Vereinigten Königreich", PH: "den Philippinen" },
  it: {
    US: "dagli Stati Uniti", GB: "dal Regno Unito", CA: "dal Canada", AU: "dall'Australia", PT: "dal Portogallo", BR: "dal Brasile", ES: "dalla Spagna", MX: "dal Messico",
    DE: "dalla Germania", FR: "dalla Francia", IT: "dall'Italia", IN: "dall'India", PK: "dal Pakistan", BD: "dal Bangladesh", PH: "dalle Filippine", ID: "dall'Indonesia",
    VN: "dal Vietnam", EG: "dall'Egitto", NG: "dalla Nigeria", KE: "dal Kenya", ZA: "dal Sudafrica", MY: "dalla Malesia",
  },
};

export function countryLabel(iso: string, locale: string) {
  try {
    return new Intl.DisplayNames([locale === "pt" ? "pt-PT" : locale], { type: "region" }).of(iso) ?? iso;
  } catch {
    return iso;
  }
}

/** The country as it follows "from" in each language (PT and IT include the contraction: "das Filipinas", "dalle Filippine"). */
export function fromCountry(iso: string, locale: string) {
  const own = FROM[locale]?.[iso];
  if (own) return own;
  const name = countryLabel(iso, locale);
  if (locale === "pt") return `de ${name}`;
  if (locale === "it") return `da ${name}`;
  return name;
}

export type ApplyFacts = { from: string; name: string; n: number; worldwide: number; platforms: number; top: string; date: string; median: string | null; low: string | null; high: string | null; priced: number };

type Copy = {
  eyebrow: string;
  title: (from: string) => string;
  meta: (f: ApplyFacts) => string;
  answer: (f: ApplyFacts) => string;
  toolTitle: string;
  toolMeta: string;
  toolIntro: string;
  pick: string;
  go: string;
  allCountries: string;
  platformsTitle: (from: string) => string;
  rolesTitle: (from: string) => string;
  seeAllRoles: string;
  payTitle: string;
  payLine: (f: ApplyFacts) => string;
  payNone: string;
  payLink: string;
  ctaTitle: (name: string) => string;
  ctaPro: (name: string) => string;
  statOpen: string;
  statWorldwide: string;
  statPlatforms: string;
  statMedian: string;
  faqTitle: string;
  faq: (f: ApplyFacts) => { q: string; a: string }[];
  otherCountries: string;
  /** Link from the job pages' "Can I apply?" block (SEO-11). */
  jobLink: string;
  jobLinkCountry: (name: string) => string;
  /** Link from the pay-by-country page (SEO-26). */
  payPageLink: (from: string) => string;
};

const en: Copy = {
  eyebrow: "Can I apply?",
  title: (from) => `Can I apply from ${from}? AI training jobs open to you`,
  meta: (f) => `${f.n} open AI training roles accept applicants from ${f.from}, on ${f.platforms} platforms${f.median ? `, median ${f.median}/h` : ""}. See which ones and where to apply. Updated ${f.date}.`,
  answer: (f) =>
    `Yes: ${f.n} open AI training roles on SOJI accept applicants from ${f.from}, ${f.worldwide} of them open to any country, on ${f.platforms} platforms (${f.top}).${f.median ? ` The median listed pay is ${f.median}/h.` : ""} Updated ${f.date}. Each role states which countries it accepts, and SOJI reads that line before listing it here.`,
  toolTitle: "Can I apply from my country? AI training jobs by country",
  toolMeta: "Pick your country and see the open AI training roles that accept applicants from it, the platforms hiring there and the median pay.",
  toolIntro: "Pick the country you live in. You will see the open AI training roles that accept applicants from it, the platforms hiring there and what they pay.",
  pick: "Your country",
  go: "Show roles",
  allCountries: "All countries",
  platformsTitle: (from) => `Platforms hiring from ${from}`,
  rolesTitle: (from) => `Newest roles open to applicants from ${from}`,
  seeAllRoles: "See every open AI role",
  payTitle: "Pay",
  payLine: (f) => `The median listed pay of these roles is ${f.median}/h; the middle half pays ${f.low}–${f.high}/h (${f.priced} roles that show hourly pay).`,
  payNone: "Too few of these roles show hourly pay to publish a median yet.",
  payLink: "Pay in detail for this country",
  ctaTitle: (name) => `Get matches for ${name}`,
  ctaPro: (name) => `SOJI Pro: roles for ${name} matched to your profile`,
  statOpen: "Open roles", statWorldwide: "Open to any country", statPlatforms: "Platforms", statMedian: "Median pay",
  faqTitle: "Questions",
  faq: (f) => [
    { q: `Can I apply to AI training jobs from ${f.from}?`, a: `Yes. On ${f.date}, ${f.n} open roles accept applicants from ${f.from}; ${f.worldwide} of them are open to any country.` },
    { q: `Which platforms hire AI trainers from ${f.from}?`, a: `${f.top}. The number is how many open roles each one has for ${f.from}.` },
    ...(f.median ? [{ q: "How much do these roles pay?", a: `The median listed pay is ${f.median}/h, and the middle half pays ${f.low}–${f.high}/h, from ${f.priced} roles that show hourly pay.` }] : []),
  ],
  otherCountries: "Other countries",
  jobLink: "Which AI roles accept my country?",
  jobLinkCountry: (name) => `See every AI role open to ${name}`,
  payPageLink: (from) => `Can I apply from ${from}? See the roles`,
};

const pt: Copy = {
  eyebrow: "Posso candidatar-me?",
  title: (from) => `Posso candidatar-me a partir ${from}? Vagas de IA abertas a ti`,
  meta: (f) => `${f.n} vagas de treino de IA abertas aceitam candidatos ${f.from}, em ${f.platforms} plataformas${f.median ? `, mediana ${f.median}/h` : ""}. Vê quais e onde te candidatas. Atualizado a ${f.date}.`,
  answer: (f) =>
    `Sim: ${f.n} vagas de treino de IA abertas na SOJI aceitam candidatos ${f.from}, ${f.worldwide} delas abertas a qualquer país, em ${f.platforms} plataformas (${f.top}).${f.median ? ` O pagamento mediano anunciado é ${f.median}/h.` : ""} Atualizado a ${f.date}. Cada vaga diz que países aceita, e a SOJI lê essa linha antes de a mostrar aqui.`,
  toolTitle: "Posso candidatar-me a partir do meu país? Vagas de IA por país",
  toolMeta: "Escolhe o teu país e vê as vagas de treino de IA abertas a candidatos de lá, as plataformas que contratam e o pagamento mediano.",
  toolIntro: "Escolhe o país onde vives. Vais ver as vagas de treino de IA abertas a candidatos desse país, as plataformas que contratam lá e quanto pagam.",
  pick: "O teu país",
  go: "Ver vagas",
  allCountries: "Todos os países",
  platformsTitle: (from) => `Plataformas que contratam candidatos ${from}`,
  rolesTitle: (from) => `Vagas mais recentes abertas a candidatos ${from}`,
  seeAllRoles: "Ver todas as vagas de IA abertas",
  payTitle: "Pagamento",
  payLine: (f) => `O pagamento mediano anunciado destas vagas é ${f.median}/h; a metade do meio paga ${f.low}–${f.high}/h (${f.priced} vagas com pagamento à hora).`,
  payNone: "Ainda há poucas destas vagas com pagamento à hora para publicar uma mediana.",
  payLink: "Pagamento em detalhe para este país",
  ctaTitle: (name) => `Recebe vagas para ${name}`,
  ctaPro: (name) => `SOJI Pro: vagas para ${name} à medida do teu perfil`,
  statOpen: "Vagas abertas", statWorldwide: "Abertas a qualquer país", statPlatforms: "Plataformas", statMedian: "Pagamento mediano",
  faqTitle: "Perguntas",
  faq: (f) => [
    { q: `Posso candidatar-me a vagas de treino de IA a partir ${f.from}?`, a: `Sim. A ${f.date}, ${f.n} vagas abertas aceitam candidatos ${f.from}; ${f.worldwide} delas estão abertas a qualquer país.` },
    { q: `Que plataformas contratam treinadores de IA ${f.from}?`, a: `${f.top}. O número é quantas vagas abertas cada uma tem para candidatos ${f.from}.` },
    ...(f.median ? [{ q: "Quanto pagam estas vagas?", a: `O pagamento mediano anunciado é ${f.median}/h, e a metade do meio paga ${f.low}–${f.high}/h, a partir de ${f.priced} vagas com pagamento à hora.` }] : []),
  ],
  otherCountries: "Outros países",
  jobLink: "Que vagas de IA aceitam o meu país?",
  jobLinkCountry: (name) => `Ver todas as vagas de IA abertas a ${name}`,
  payPageLink: (from) => `Posso candidatar-me a partir ${from}? Ver as vagas`,
};

const es: Copy = {
  eyebrow: "¿Puedo postularme?",
  title: (from) => `¿Puedo postularme desde ${from}? Empleos de IA abiertos para ti`,
  meta: (f) => `${f.n} empleos abiertos de entrenamiento de IA aceptan candidatos desde ${f.from}, en ${f.platforms} plataformas${f.median ? `, mediana ${f.median}/h` : ""}. Mira cuáles y dónde postularte. Actualizado el ${f.date}.`,
  answer: (f) =>
    `Sí: ${f.n} empleos abiertos de entrenamiento de IA en SOJI aceptan candidatos desde ${f.from}, ${f.worldwide} de ellos abiertos a cualquier país, en ${f.platforms} plataformas (${f.top}).${f.median ? ` El pago mediano anunciado es ${f.median}/h.` : ""} Actualizado el ${f.date}. Cada oferta dice qué países acepta, y SOJI lee esa línea antes de mostrarla aquí.`,
  toolTitle: "¿Puedo postularme desde mi país? Empleos de IA por país",
  toolMeta: "Elige tu país y mira los empleos de entrenamiento de IA abiertos a candidatos de allí, las plataformas que contratan y el pago mediano.",
  toolIntro: "Elige el país donde vives. Verás los empleos de entrenamiento de IA abiertos a candidatos de ese país, las plataformas que contratan allí y cuánto pagan.",
  pick: "Tu país",
  go: "Ver empleos",
  allCountries: "Todos los países",
  platformsTitle: (from) => `Plataformas que contratan desde ${from}`,
  rolesTitle: (from) => `Empleos más recientes abiertos a candidatos desde ${from}`,
  seeAllRoles: "Ver todos los empleos de IA abiertos",
  payTitle: "Pago",
  payLine: (f) => `El pago mediano anunciado de estos empleos es ${f.median}/h; la mitad central paga ${f.low}–${f.high}/h (${f.priced} empleos con pago por hora).`,
  payNone: "Aún hay pocos de estos empleos con pago por hora para publicar una mediana.",
  payLink: "Pago en detalle para este país",
  ctaTitle: (name) => `Recibe ofertas para ${name}`,
  ctaPro: (name) => `SOJI Pro: empleos para ${name} a la medida de tu perfil`,
  statOpen: "Empleos abiertos", statWorldwide: "Abiertos a cualquier país", statPlatforms: "Plataformas", statMedian: "Pago mediano",
  faqTitle: "Preguntas",
  faq: (f) => [
    { q: `¿Puedo postularme a empleos de entrenamiento de IA desde ${f.from}?`, a: `Sí. El ${f.date}, ${f.n} empleos abiertos aceptan candidatos desde ${f.from}; ${f.worldwide} de ellos están abiertos a cualquier país.` },
    { q: `¿Qué plataformas contratan entrenadores de IA desde ${f.from}?`, a: `${f.top}. El número es cuántos empleos abiertos tiene cada una para candidatos desde ${f.from}.` },
    ...(f.median ? [{ q: "¿Cuánto pagan estos empleos?", a: `El pago mediano anunciado es ${f.median}/h, y la mitad central paga ${f.low}–${f.high}/h, a partir de ${f.priced} empleos con pago por hora.` }] : []),
  ],
  otherCountries: "Otros países",
  jobLink: "¿Qué empleos de IA aceptan mi país?",
  jobLinkCountry: (name) => `Ver todos los empleos de IA abiertos a ${name}`,
  payPageLink: (from) => `¿Puedo postularme desde ${from}? Ver los empleos`,
};

const fr: Copy = {
  eyebrow: "Puis-je postuler ?",
  title: (from) => `Puis-je postuler depuis ${from} ? Emplois d'IA ouverts pour vous`,
  meta: (f) => `${f.n} postes ouverts d'entraînement d'IA acceptent les candidats depuis ${f.from}, sur ${f.platforms} plateformes${f.median ? `, médiane ${f.median}/h` : ""}. Voyez lesquels et où postuler. Mis à jour le ${f.date}.`,
  answer: (f) =>
    `Oui : ${f.n} postes ouverts d'entraînement d'IA sur SOJI acceptent les candidats depuis ${f.from}, dont ${f.worldwide} ouverts à tous les pays, sur ${f.platforms} plateformes (${f.top}).${f.median ? ` La rémunération médiane affichée est de ${f.median}/h.` : ""} Mis à jour le ${f.date}. Chaque poste indique les pays acceptés, et SOJI lit cette ligne avant de l'afficher ici.`,
  toolTitle: "Puis-je postuler depuis mon pays ? Emplois d'IA par pays",
  toolMeta: "Choisissez votre pays et voyez les postes d'entraînement d'IA ouverts à ses candidats, les plateformes qui recrutent et la rémunération médiane.",
  toolIntro: "Choisissez le pays où vous vivez. Vous verrez les postes d'entraînement d'IA ouverts aux candidats de ce pays, les plateformes qui y recrutent et ce qu'elles paient.",
  pick: "Votre pays",
  go: "Voir les postes",
  allCountries: "Tous les pays",
  platformsTitle: (from) => `Plateformes qui recrutent depuis ${from}`,
  rolesTitle: (from) => `Postes les plus récents ouverts aux candidats depuis ${from}`,
  seeAllRoles: "Voir tous les postes d'IA ouverts",
  payTitle: "Rémunération",
  payLine: (f) => `La rémunération médiane affichée de ces postes est de ${f.median}/h ; la moitié centrale paie ${f.low}–${f.high}/h (${f.priced} postes avec un tarif horaire).`,
  payNone: "Trop peu de ces postes affichent un tarif horaire pour publier une médiane.",
  payLink: "La rémunération en détail pour ce pays",
  ctaTitle: (name) => `Recevez les offres pour : ${name}`,
  ctaPro: (name) => `SOJI Pro : postes pour ${name} adaptés à votre profil`,
  statOpen: "Postes ouverts", statWorldwide: "Ouverts à tous les pays", statPlatforms: "Plateformes", statMedian: "Rémunération médiane",
  faqTitle: "Questions",
  faq: (f) => [
    { q: `Puis-je postuler à des emplois d'entraînement d'IA depuis ${f.from} ?`, a: `Oui. Le ${f.date}, ${f.n} postes ouverts acceptent les candidats depuis ${f.from} ; ${f.worldwide} d'entre eux sont ouverts à tous les pays.` },
    { q: `Quelles plateformes recrutent des entraîneurs d'IA depuis ${f.from} ?`, a: `${f.top}. Le nombre indique combien de postes ouverts chacune propose pour ${f.from}.` },
    ...(f.median ? [{ q: "Combien paient ces postes ?", a: `La rémunération médiane affichée est de ${f.median}/h, et la moitié centrale paie ${f.low}–${f.high}/h, d'après ${f.priced} postes avec un tarif horaire.` }] : []),
  ],
  otherCountries: "Autres pays",
  jobLink: "Quels postes d'IA acceptent mon pays ?",
  jobLinkCountry: (name) => `Voir tous les postes d'IA ouverts : ${name}`,
  payPageLink: (from) => `Puis-je postuler depuis ${from} ? Voir les postes`,
};

const de: Copy = {
  eyebrow: "Kann ich mich bewerben?",
  title: (from) => `Kann ich mich aus ${from} bewerben? KI-Trainingsjobs für Sie`,
  meta: (f) => `${f.n} offene KI-Trainingsjobs nehmen Bewerbungen aus ${f.from} an, auf ${f.platforms} Plattformen${f.median ? `, Median ${f.median}/h` : ""}. Sehen Sie, welche und wo Sie sich bewerben. Aktualisiert am ${f.date}.`,
  answer: (f) =>
    `Ja: ${f.n} offene KI-Trainingsjobs auf SOJI nehmen Bewerbungen aus ${f.from} an, ${f.worldwide} davon offen für jedes Land, auf ${f.platforms} Plattformen (${f.top}).${f.median ? ` Die mediane angegebene Bezahlung ist ${f.median}/h.` : ""} Aktualisiert am ${f.date}. Jede Stelle nennt die akzeptierten Länder, und SOJI liest diese Zeile, bevor sie hier erscheint.`,
  toolTitle: "Kann ich mich aus meinem Land bewerben? KI-Jobs nach Land",
  toolMeta: "Wählen Sie Ihr Land und sehen Sie die offenen KI-Trainingsjobs für Bewerber von dort, die Plattformen, die dort einstellen, und die mediane Bezahlung.",
  toolIntro: "Wählen Sie das Land, in dem Sie leben. Sie sehen die offenen KI-Trainingsjobs für Bewerber aus diesem Land, die Plattformen, die dort einstellen, und was sie zahlen.",
  pick: "Ihr Land",
  go: "Jobs anzeigen",
  allCountries: "Alle Länder",
  platformsTitle: (from) => `Plattformen, die Bewerber aus ${from} einstellen`,
  rolesTitle: (from) => `Neueste Stellen für Bewerber aus ${from}`,
  seeAllRoles: "Alle offenen KI-Jobs ansehen",
  payTitle: "Bezahlung",
  payLine: (f) => `Die mediane angegebene Bezahlung dieser Stellen ist ${f.median}/h; die mittlere Hälfte zahlt ${f.low}–${f.high}/h (${f.priced} Stellen mit Stundensatz).`,
  payNone: "Noch zu wenige dieser Stellen nennen einen Stundensatz, um einen Median zu veröffentlichen.",
  payLink: "Bezahlung im Detail für dieses Land",
  ctaTitle: (name) => `Passende Jobs für ${name} erhalten`,
  ctaPro: (name) => `SOJI Pro: Stellen für ${name}, passend zu Ihrem Profil`,
  statOpen: "Offene Stellen", statWorldwide: "Offen für jedes Land", statPlatforms: "Plattformen", statMedian: "Mediane Bezahlung",
  faqTitle: "Fragen",
  faq: (f) => [
    { q: `Kann ich mich aus ${f.from} auf KI-Trainingsjobs bewerben?`, a: `Ja. Am ${f.date} nehmen ${f.n} offene Stellen Bewerbungen aus ${f.from} an; ${f.worldwide} davon sind für jedes Land offen.` },
    { q: `Welche Plattformen stellen KI-Trainer aus ${f.from} ein?`, a: `${f.top}. Die Zahl gibt an, wie viele offene Stellen jede für Bewerber aus ${f.from} hat.` },
    ...(f.median ? [{ q: "Wie viel zahlen diese Stellen?", a: `Die mediane angegebene Bezahlung ist ${f.median}/h, und die mittlere Hälfte zahlt ${f.low}–${f.high}/h, aus ${f.priced} Stellen mit Stundensatz.` }] : []),
  ],
  otherCountries: "Andere Länder",
  jobLink: "Welche KI-Jobs akzeptieren mein Land?",
  jobLinkCountry: (name) => `Alle KI-Jobs für ${name} ansehen`,
  payPageLink: (from) => `Kann ich mich aus ${from} bewerben? Stellen ansehen`,
};

const it: Copy = {
  eyebrow: "Posso candidarmi?",
  title: (from) => `Posso candidarmi ${from}? Lavori di addestramento IA aperti a te`,
  meta: (f) => `${f.n} posizioni aperte di addestramento IA accettano candidati ${f.from}, su ${f.platforms} piattaforme${f.median ? `, mediana ${f.median}/h` : ""}. Scopri quali e dove candidarti. Aggiornato il ${f.date}.`,
  answer: (f) =>
    `Sì: ${f.n} posizioni aperte di addestramento IA su SOJI accettano candidati ${f.from}, ${f.worldwide} delle quali aperte a qualsiasi paese, su ${f.platforms} piattaforme (${f.top}).${f.median ? ` La paga mediana indicata è ${f.median}/h.` : ""} Aggiornato il ${f.date}. Ogni posizione indica i paesi accettati, e SOJI legge quella riga prima di mostrarla qui.`,
  toolTitle: "Posso candidarmi dal mio paese? Lavori IA per paese",
  toolMeta: "Scegli il tuo paese e vedi le posizioni di addestramento IA aperte ai suoi candidati, le piattaforme che assumono e la paga mediana.",
  toolIntro: "Scegli il paese in cui vivi. Vedrai le posizioni di addestramento IA aperte ai candidati di quel paese, le piattaforme che vi assumono e quanto pagano.",
  pick: "Il tuo paese",
  go: "Mostra posizioni",
  allCountries: "Tutti i paesi",
  platformsTitle: (from) => `Piattaforme che assumono candidati ${from}`,
  rolesTitle: (from) => `Posizioni più recenti aperte a candidati ${from}`,
  seeAllRoles: "Vedi tutte le posizioni IA aperte",
  payTitle: "Paga",
  payLine: (f) => `La paga mediana indicata di queste posizioni è ${f.median}/h; la metà centrale paga ${f.low}–${f.high}/h (${f.priced} posizioni con paga oraria).`,
  payNone: "Troppo poche di queste posizioni indicano una paga oraria per pubblicare una mediana.",
  payLink: "La paga in dettaglio per questo paese",
  ctaTitle: (name) => `Ricevi le posizioni per ${name}`,
  ctaPro: (name) => `SOJI Pro: posizioni per ${name} su misura del tuo profilo`,
  statOpen: "Posizioni aperte", statWorldwide: "Aperte a qualsiasi paese", statPlatforms: "Piattaforme", statMedian: "Paga mediana",
  faqTitle: "Domande",
  faq: (f) => [
    { q: `Posso candidarmi a lavori di addestramento IA ${f.from}?`, a: `Sì. Il ${f.date}, ${f.n} posizioni aperte accettano candidati ${f.from}; ${f.worldwide} di esse sono aperte a qualsiasi paese.` },
    { q: `Quali piattaforme assumono addestratori IA ${f.from}?`, a: `${f.top}. Il numero indica quante posizioni aperte ha ciascuna per candidati ${f.from}.` },
    ...(f.median ? [{ q: "Quanto pagano queste posizioni?", a: `La paga mediana indicata è ${f.median}/h, e la metà centrale paga ${f.low}–${f.high}/h, su ${f.priced} posizioni con paga oraria.` }] : []),
  ],
  otherCountries: "Altri paesi",
  jobLink: "Quali lavori IA accettano il mio paese?",
  jobLinkCountry: (name) => `Vedi tutte le posizioni IA aperte a ${name}`,
  payPageLink: (from) => `Posso candidarmi ${from}? Vedi le posizioni`,
};

const hi: Copy = {
  eyebrow: "क्या मैं आवेदन कर सकता हूँ?",
  title: (from) => `क्या मैं ${from} से आवेदन कर सकता हूँ? आपके लिए खुली AI ट्रेनिंग नौकरियाँ`,
  meta: (f) => `${f.n} खुली AI ट्रेनिंग नौकरियाँ ${f.from} के आवेदकों को स्वीकार करती हैं, ${f.platforms} प्लेटफ़ॉर्म पर${f.median ? `, माध्यिका ${f.median}/घंटा` : ""}। देखें कौन-सी और कहाँ आवेदन करें। ${f.date} को अपडेट किया गया।`,
  answer: (f) =>
    `हाँ: SOJI पर ${f.n} खुली AI ट्रेनिंग नौकरियाँ ${f.from} के आवेदकों को स्वीकार करती हैं, जिनमें से ${f.worldwide} किसी भी देश के लिए खुली हैं, ${f.platforms} प्लेटफ़ॉर्म पर (${f.top})।${f.median ? ` बताया गया माध्यिका भुगतान ${f.median}/घंटा है।` : ""} ${f.date} को अपडेट किया गया। हर नौकरी अपने स्वीकृत देश बताती है; SOJI वह पंक्ति पढ़कर ही उसे दिखाता है।`,
  toolTitle: "क्या मैं अपने देश से आवेदन कर सकता हूँ? देश के अनुसार AI नौकरियाँ",
  toolMeta: "अपना देश चुनें और वहाँ के आवेदकों के लिए खुली AI ट्रेनिंग नौकरियाँ, वहाँ भर्ती करने वाले प्लेटफ़ॉर्म और माध्यिका भुगतान देखें।",
  toolIntro: "वह देश चुनें जहाँ आप रहते हैं। आप उस देश के आवेदकों के लिए खुली AI ट्रेनिंग नौकरियाँ, वहाँ भर्ती करने वाले प्लेटफ़ॉर्म और उनका भुगतान देखेंगे।",
  pick: "आपका देश",
  go: "नौकरियाँ दिखाएँ",
  allCountries: "सभी देश",
  platformsTitle: (from) => `${from} से भर्ती करने वाले प्लेटफ़ॉर्म`,
  rolesTitle: (from) => `${from} के आवेदकों के लिए खुली सबसे नई नौकरियाँ`,
  seeAllRoles: "सभी खुली AI नौकरियाँ देखें",
  payTitle: "भुगतान",
  payLine: (f) => `इन नौकरियों का बताया गया माध्यिका भुगतान ${f.median}/घंटा है; बीच का आधा हिस्सा ${f.low}–${f.high}/घंटा देता है (प्रति घंटा भुगतान दिखाने वाली ${f.priced} नौकरियाँ)।`,
  payNone: "माध्यिका प्रकाशित करने के लिए अभी इनमें से बहुत कम नौकरियाँ प्रति घंटा भुगतान दिखाती हैं।",
  payLink: "इस देश के लिए भुगतान विस्तार से",
  ctaTitle: (name) => `${name} के लिए मिलती नौकरियाँ पाएँ`,
  ctaPro: (name) => `SOJI Pro: ${name} के लिए आपकी प्रोफ़ाइल से मिलती नौकरियाँ`,
  statOpen: "खुली नौकरियाँ", statWorldwide: "किसी भी देश के लिए खुली", statPlatforms: "प्लेटफ़ॉर्म", statMedian: "माध्यिका भुगतान",
  faqTitle: "सवाल",
  faq: (f) => [
    { q: `क्या मैं ${f.from} से AI ट्रेनिंग नौकरियों के लिए आवेदन कर सकता हूँ?`, a: `हाँ। ${f.date} को ${f.n} खुली नौकरियाँ ${f.from} के आवेदकों को स्वीकार करती हैं; इनमें से ${f.worldwide} किसी भी देश के लिए खुली हैं।` },
    { q: `कौन-से प्लेटफ़ॉर्म ${f.from} से AI ट्रेनर भर्ती करते हैं?`, a: `${f.top}। संख्या बताती है कि हर प्लेटफ़ॉर्म पर ${f.from} के लिए कितनी खुली नौकरियाँ हैं।` },
    ...(f.median ? [{ q: "ये नौकरियाँ कितना भुगतान करती हैं?", a: `बताया गया माध्यिका भुगतान ${f.median}/घंटा है, और बीच का आधा हिस्सा ${f.low}–${f.high}/घंटा देता है, प्रति घंटा भुगतान दिखाने वाली ${f.priced} नौकरियों से।` }] : []),
  ],
  otherCountries: "अन्य देश",
  jobLink: "कौन-सी AI नौकरियाँ मेरे देश को स्वीकार करती हैं?",
  jobLinkCountry: (name) => `${name} के लिए खुली सभी AI नौकरियाँ देखें`,
  payPageLink: (from) => `क्या मैं ${from} से आवेदन कर सकता हूँ? नौकरियाँ देखें`,
};

const COPY: Record<string, Copy> = { en, pt, es, fr, de, it, hi };
export const canApplyCopy = (locale: string) => COPY[locale] ?? en;

function listOf(items: string[], locale: string) {
  try {
    return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(items);
  } catch {
    return items.join(", ");
  }
}
function dateOf(d: Date, locale: string) {
  const o: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" };
  try {
    return new Intl.DateTimeFormat(locale === "pt" ? "pt-PT" : locale, o).format(d);
  } catch {
    return new Intl.DateTimeFormat("en", o).format(d);
  }
}
const usd = (n: number) => `$${Math.round(n)}`;

type FactsInput = { open: number; worldwide: number; platforms: { name: string; n: number }[]; pay: { n: number; median: number; p25: number; p75: number } | null; lastUpdated: Date | null };

/** The live numbers every text of a country page is built from (answer, meta, FAQ). */
export function applyFacts(d: FactsInput, iso: string, locale: string, now = new Date()): ApplyFacts {
  return {
    from: fromCountry(iso, locale),
    name: countryLabel(iso, locale),
    n: d.open,
    worldwide: d.worldwide,
    platforms: d.platforms.length,
    top: listOf(d.platforms.slice(0, 3).map((p) => `${p.name} (${p.n})`), locale),
    date: dateOf(d.lastUpdated ?? now, locale),
    median: d.pay ? usd(d.pay.median) : null,
    low: d.pay ? usd(d.pay.p25) : null,
    high: d.pay ? usd(d.pay.p75) : null,
    priced: d.pay?.n ?? 0,
  };
}
