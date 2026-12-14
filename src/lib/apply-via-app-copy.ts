/**
 * Copy of the "apply through the SOJI App" button and modal on Worldwide / Tech & Startups role pages (switch apply_via_app,
 * PLANO_NOINDEX_VAGAS_WORLD_TECH_2026-12-14 phase 2). All 7 site languages; the App itself is en/pt/es.
 * pt is European Portuguese (tu form), like the rest of the site.
 */
export type ApplyViaAppCopy = {
  /** The page's apply button (aside + mobile sticky bar). */
  button: string;
  /** Line under the aside button. */
  buttonNote: string;
  /** Signed out. */
  title: string;
  body: string;
  points: [string, string, string];
  register: string;
  login: string;
  /** Signed in (the browser has the App's hint cookie). */
  inTitle: string;
  inBody: string;
  open: string;
  /** Under the buttons: where the application really goes. */
  employer: string;
  close: string;
  /** Variants block and source line, without the employer's link. */
  variantsNote: string;
};

const en: ApplyViaAppCopy = {
  button: "Apply with the SOJI App",
  buttonNote: "Free. See your match before you apply.",
  title: "Apply with the SOJI App — free",
  body: "Create a free account and this job is saved for you. A few quick questions, then you open it in the App.",
  points: ["See how well you match this job", "We keep the application in your list", "The link to the employer's form is in the App"],
  register: "Create free account",
  login: "I already have an account",
  inTitle: "This job is waiting in your App",
  inBody: "Open it in the SOJI App to see your match and apply from there.",
  open: "Open in the App",
  employer: "You still apply on the employer's own form, opened from the App.",
  close: "Close",
  variantsNote: "Pick the location when you apply in the App.",
};

const pt: ApplyViaAppCopy = {
  button: "Candidata-te pela App SOJI",
  buttonNote: "Grátis. Vês o teu match antes de te candidatares.",
  title: "Candidata-te pela App SOJI — grátis",
  body: "Cria uma conta grátis e esta vaga fica guardada para ti. Respondes a umas perguntas rápidas e abres a vaga na App.",
  points: ["Vês o teu match com esta vaga", "Guardamos a candidatura na tua lista", "O link para o formulário da empresa está na App"],
  register: "Criar conta grátis",
  login: "Já tenho conta",
  inTitle: "Esta vaga está à tua espera na App",
  inBody: "Abre-a na App SOJI para veres o teu match e candidatares-te a partir daí.",
  open: "Abrir na App",
  employer: "Candidatas-te sempre no formulário da própria empresa, aberto a partir da App.",
  close: "Fechar",
  variantsNote: "Escolhes a localização quando te candidatares na App.",
};

const es: ApplyViaAppCopy = {
  button: "Postúlate con la App SOJI",
  buttonNote: "Gratis. Ves tu match antes de postularte.",
  title: "Postúlate con la App SOJI — gratis",
  body: "Crea una cuenta gratis y esta oferta queda guardada para ti. Unas preguntas rápidas y la abres en la App.",
  points: ["Ves tu match con esta oferta", "Guardamos la postulación en tu lista", "El enlace al formulario de la empresa está en la App"],
  register: "Crear cuenta gratis",
  login: "Ya tengo cuenta",
  inTitle: "Esta oferta te espera en tu App",
  inBody: "Ábrela en la App SOJI para ver tu match y postularte desde ahí.",
  open: "Abrir en la App",
  employer: "Siempre te postulas en el formulario de la propia empresa, abierto desde la App.",
  close: "Cerrar",
  variantsNote: "Eliges la ubicación cuando te postules en la App.",
};

const fr: ApplyViaAppCopy = {
  button: "Postuler avec l'App SOJI",
  buttonNote: "Gratuit. Voyez votre match avant de postuler.",
  title: "Postulez avec l'App SOJI — gratuit",
  body: "Créez un compte gratuit et cette offre est enregistrée pour vous. Quelques questions rapides, puis vous l'ouvrez dans l'App.",
  points: ["Voyez votre match avec cette offre", "Nous gardons la candidature dans votre liste", "Le lien vers le formulaire de l'employeur est dans l'App"],
  register: "Créer un compte gratuit",
  login: "J'ai déjà un compte",
  inTitle: "Cette offre vous attend dans l'App",
  inBody: "Ouvrez-la dans l'App SOJI pour voir votre match et postuler depuis l'App.",
  open: "Ouvrir dans l'App",
  employer: "Vous postulez toujours sur le formulaire de l'employeur, ouvert depuis l'App.",
  close: "Fermer",
  variantsNote: "Vous choisirez le lieu en postulant dans l'App.",
};

const de: ApplyViaAppCopy = {
  button: "Mit der SOJI App bewerben",
  buttonNote: "Kostenlos. Sieh deinen Match, bevor du dich bewirbst.",
  title: "Bewirb dich mit der SOJI App – kostenlos",
  body: "Leg ein kostenloses Konto an, und diese Stelle wird für dich gespeichert. Ein paar kurze Fragen, dann öffnest du sie in der App.",
  points: ["Sieh, wie gut du zu dieser Stelle passt", "Wir speichern die Bewerbung in deiner Liste", "Der Link zum Formular des Arbeitgebers ist in der App"],
  register: "Kostenloses Konto anlegen",
  login: "Ich habe schon ein Konto",
  inTitle: "Diese Stelle wartet in deiner App",
  inBody: "Öffne sie in der SOJI App, um deinen Match zu sehen und dich von dort zu bewerben.",
  open: "In der App öffnen",
  employer: "Du bewirbst dich weiterhin über das Formular des Arbeitgebers, geöffnet aus der App.",
  close: "Schließen",
  variantsNote: "Den Standort wählst du bei der Bewerbung in der App.",
};

const it: ApplyViaAppCopy = {
  button: "Candidati con l'App SOJI",
  buttonNote: "Gratis. Vedi il tuo match prima di candidarti.",
  title: "Candidati con l'App SOJI — gratis",
  body: "Crea un account gratuito e questa offerta resta salvata per te. Poche domande veloci, poi la apri nell'App.",
  points: ["Vedi il tuo match con questa offerta", "Teniamo la candidatura nella tua lista", "Il link al modulo dell'azienda è nell'App"],
  register: "Crea account gratuito",
  login: "Ho già un account",
  inTitle: "Questa offerta ti aspetta nell'App",
  inBody: "Aprila nell'App SOJI per vedere il tuo match e candidarti da lì.",
  open: "Apri nell'App",
  employer: "Ti candidi sempre sul modulo dell'azienda, aperto dall'App.",
  close: "Chiudi",
  variantsNote: "Scegli la sede quando ti candidi nell'App.",
};

const hi: ApplyViaAppCopy = {
  button: "SOJI App से आवेदन करें",
  buttonNote: "मुफ़्त। आवेदन से पहले अपना मैच देखें।",
  title: "SOJI App से आवेदन करें — मुफ़्त",
  body: "मुफ़्त खाता बनाएँ और यह नौकरी आपके लिए सहेज ली जाएगी। कुछ छोटे सवालों के बाद आप इसे App में खोलेंगे।",
  points: ["देखें कि आप इस नौकरी से कितना मेल खाते हैं", "हम आवेदन को आपकी सूची में रखते हैं", "नियोक्ता के फ़ॉर्म का लिंक App में है"],
  register: "मुफ़्त खाता बनाएँ",
  login: "मेरा खाता पहले से है",
  inTitle: "यह नौकरी आपके App में इंतज़ार कर रही है",
  inBody: "अपना मैच देखने और वहीं से आवेदन करने के लिए इसे SOJI App में खोलें।",
  open: "App में खोलें",
  employer: "आप हमेशा नियोक्ता के अपने फ़ॉर्म पर ही आवेदन करते हैं, जो App से खुलता है।",
  close: "बंद करें",
  variantsNote: "App में आवेदन करते समय स्थान चुनें।",
};

export const APPLY_VIA_APP_COPY: Record<string, ApplyViaAppCopy> = { en, pt, es, fr, de, it, hi };

export const applyViaAppCopy = (locale: string): ApplyViaAppCopy => APPLY_VIA_APP_COPY[locale] ?? en;
