/**
 * Onda 2 · Words around the daily numbers (site-numbers.ts): the "Updated DD/MM HH:MM" line, one line on the base of each
 * number, and the home's three doors. Kept apart from the next-intl messages so the number wording lives in one place.
 * Placeholders: {date} (DD/MM HH:MM, Lisbon time), {n} (a formatted figure).
 */
type Door = { name: string; tag: string; basis: string; cta: string };
export type NumbersCopy = {
  updated: string;
  eyebrow: string;
  title: string;
  totalLabel: string;
  totalBasis: string;
  doors: { ai: Door; tech: Door; world: Door };
  /** Under the /pro and /about figures: what the open-roles figure adds up. */
  figureBasis: string;
  /** Appended to the home FAQ "What is SOJI?" answer. */
  faqTotal: string;
};

const en: NumbersCopy = {
  updated: "Updated {date}",
  eyebrow: "Three ways in",
  title: "Every open role, counted once",
  totalLabel: "open roles on SOJI",
  totalBasis: "The sum of the three offers below. Each role counts once: Tech & Startups roles are not counted again in Worldwide.",
  doors: {
    ai: { name: "AI jobs", tag: "Curated by SOJI", basis: "Open AI training and evaluation roles, picked one by one by SOJI.", cta: "See AI jobs" },
    tech: { name: "Tech & Startups", tag: "Startup career sites", basis: "Open roles read straight from the career sites of startups and tech companies.", cta: "See Tech & Startups" },
    world: { name: "Worldwide", tag: "Aggregated from companies worldwide", basis: "Open roles in every field, collected from company career sites around the world.", cta: "See Worldwide" },
  },
  figureBasis: "AI jobs, Tech & Startups and Worldwide added up, each role once.",
  faqTotal: "Today there are {n} open roles in all ({date}).",
};

const pt: NumbersCopy = {
  updated: "Atualizado a {date}",
  eyebrow: "Três portas de entrada",
  title: "Todas as vagas abertas, cada uma contada uma vez",
  totalLabel: "vagas abertas no SOJI",
  totalBasis: "A soma das três ofertas abaixo. Cada vaga conta uma vez: as de Tech & Startups não voltam a contar no Worldwide.",
  doors: {
    ai: { name: "Vagas de IA", tag: "Curadas pela SOJI", basis: "Vagas abertas de treino e avaliação de IA, escolhidas uma a uma pela SOJI.", cta: "Ver vagas de IA" },
    tech: { name: "Tech & Startups", tag: "Sites de carreiras de startups", basis: "Vagas abertas lidas diretamente dos sites de carreiras de startups e empresas tecnológicas.", cta: "Ver Tech & Startups" },
    world: { name: "Worldwide", tag: "Agregadas de empresas de todo o mundo", basis: "Vagas abertas de todas as áreas, recolhidas dos sites de carreiras de empresas de todo o mundo.", cta: "Ver Worldwide" },
  },
  figureBasis: "Soma das vagas de IA, Tech & Startups e Worldwide, cada vaga uma vez.",
  faqTotal: "Hoje são {n} vagas abertas no total (atualizado a {date}).",
};

const es: NumbersCopy = {
  updated: "Actualizado el {date}",
  eyebrow: "Tres puertas de entrada",
  title: "Todas las ofertas abiertas, cada una contada una vez",
  totalLabel: "ofertas abiertas en SOJI",
  totalBasis: "La suma de las tres ofertas de abajo. Cada oferta cuenta una vez: las de Tech & Startups no vuelven a contar en Worldwide.",
  doors: {
    ai: { name: "Empleos de IA", tag: "Seleccionados por SOJI", basis: "Ofertas abiertas de entrenamiento y evaluación de IA, elegidas una a una por SOJI.", cta: "Ver empleos de IA" },
    tech: { name: "Tech & Startups", tag: "Webs de empleo de startups", basis: "Ofertas abiertas leídas directamente de las webs de empleo de startups y empresas tecnológicas.", cta: "Ver Tech & Startups" },
    world: { name: "Worldwide", tag: "Reunidas de empresas de todo el mundo", basis: "Ofertas abiertas de todas las áreas, recogidas de las webs de empleo de empresas de todo el mundo.", cta: "Ver Worldwide" },
  },
  figureBasis: "Suma de los empleos de IA, Tech & Startups y Worldwide, cada oferta una vez.",
  faqTotal: "Hoy hay {n} ofertas abiertas en total (actualizado el {date}).",
};

const fr: NumbersCopy = {
  updated: "Mis à jour le {date}",
  eyebrow: "Trois portes d'entrée",
  title: "Toutes les offres ouvertes, chacune comptée une fois",
  totalLabel: "offres ouvertes sur SOJI",
  totalBasis: "La somme des trois offres ci-dessous. Chaque offre compte une fois : celles de Tech & Startups ne sont pas recomptées dans Worldwide.",
  doors: {
    ai: { name: "Emplois IA", tag: "Sélectionnés par SOJI", basis: "Offres ouvertes d'entraînement et d'évaluation d'IA, choisies une à une par SOJI.", cta: "Voir les emplois IA" },
    tech: { name: "Tech & Startups", tag: "Pages carrières de startups", basis: "Offres ouvertes lues directement sur les pages carrières de startups et d'entreprises tech.", cta: "Voir Tech & Startups" },
    world: { name: "Worldwide", tag: "Agrégées d'entreprises du monde entier", basis: "Offres ouvertes dans tous les domaines, collectées sur les pages carrières d'entreprises du monde entier.", cta: "Voir Worldwide" },
  },
  figureBasis: "Emplois IA, Tech & Startups et Worldwide additionnés, chaque offre une fois.",
  faqTotal: "Aujourd'hui, {n} offres sont ouvertes au total (mis à jour le {date}).",
};

const de: NumbersCopy = {
  updated: "Aktualisiert am {date}",
  eyebrow: "Drei Wege hinein",
  title: "Alle offenen Stellen, jede einmal gezählt",
  totalLabel: "offene Stellen auf SOJI",
  totalBasis: "Die Summe der drei Angebote unten. Jede Stelle zählt einmal: Tech-&-Startups-Stellen werden in Worldwide nicht noch einmal gezählt.",
  doors: {
    ai: { name: "KI-Jobs", tag: "Von SOJI kuratiert", basis: "Offene Stellen für KI-Training und -Bewertung, einzeln von SOJI ausgewählt.", cta: "KI-Jobs ansehen" },
    tech: { name: "Tech & Startups", tag: "Karriereseiten von Startups", basis: "Offene Stellen, direkt von den Karriereseiten von Startups und Tech-Firmen gelesen.", cta: "Tech & Startups ansehen" },
    world: { name: "Worldwide", tag: "Von Firmen weltweit gesammelt", basis: "Offene Stellen in allen Bereichen, von Karriereseiten von Firmen auf der ganzen Welt gesammelt.", cta: "Worldwide ansehen" },
  },
  figureBasis: "KI-Jobs, Tech & Startups und Worldwide zusammen, jede Stelle einmal.",
  faqTotal: "Heute sind es insgesamt {n} offene Stellen (Stand {date}).",
};

const it: NumbersCopy = {
  updated: "Aggiornato il {date}",
  eyebrow: "Tre porte d'ingresso",
  title: "Tutte le offerte aperte, ognuna contata una volta",
  totalLabel: "offerte aperte su SOJI",
  totalBasis: "La somma delle tre offerte qui sotto. Ogni offerta conta una volta: quelle di Tech & Startups non vengono ricontate in Worldwide.",
  doors: {
    ai: { name: "Lavori IA", tag: "Selezionati da SOJI", basis: "Offerte aperte di addestramento e valutazione dell'IA, scelte una per una da SOJI.", cta: "Vedi i lavori IA" },
    tech: { name: "Tech & Startups", tag: "Pagine lavoro delle startup", basis: "Offerte aperte lette direttamente dalle pagine lavoro di startup e aziende tech.", cta: "Vedi Tech & Startups" },
    world: { name: "Worldwide", tag: "Raccolte da aziende di tutto il mondo", basis: "Offerte aperte in ogni settore, raccolte dalle pagine lavoro di aziende di tutto il mondo.", cta: "Vedi Worldwide" },
  },
  figureBasis: "Lavori IA, Tech & Startups e Worldwide sommati, ogni offerta una volta.",
  faqTotal: "Oggi le offerte aperte sono {n} in totale (aggiornato il {date}).",
};

const hi: NumbersCopy = {
  updated: "{date} को अपडेट किया गया",
  eyebrow: "शुरू करने के तीन रास्ते",
  title: "हर खुली नौकरी, एक बार गिनी गई",
  totalLabel: "SOJI पर खुली नौकरियाँ",
  totalBasis: "नीचे दिए गए तीनों ऑफ़र का जोड़। हर नौकरी एक बार गिनी जाती है: Tech & Startups की नौकरियाँ Worldwide में दोबारा नहीं गिनी जातीं।",
  doors: {
    ai: { name: "AI नौकरियाँ", tag: "SOJI द्वारा चुनी गईं", basis: "AI ट्रेनिंग और मूल्यांकन की खुली नौकरियाँ, SOJI द्वारा एक-एक करके चुनी गईं।", cta: "AI नौकरियाँ देखें" },
    tech: { name: "Tech & Startups", tag: "स्टार्टअप की करियर साइटें", basis: "स्टार्टअप और टेक कंपनियों की करियर साइटों से सीधे ली गई खुली नौकरियाँ।", cta: "Tech & Startups देखें" },
    world: { name: "Worldwide", tag: "दुनिया भर की कंपनियों से एकत्र", basis: "हर क्षेत्र की खुली नौकरियाँ, दुनिया भर की कंपनियों की करियर साइटों से एकत्र।", cta: "Worldwide देखें" },
  },
  figureBasis: "AI नौकरियाँ, Tech & Startups और Worldwide का जोड़, हर नौकरी एक बार।",
  faqTotal: "आज कुल {n} खुली नौकरियाँ हैं ({date} को अपडेट)।",
};

export const NUMBERS_COPY: Record<string, NumbersCopy> = { en, pt, es, fr, de, it, hi };
export const numbersCopy = (locale: string): NumbersCopy => NUMBERS_COPY[locale] ?? en;
