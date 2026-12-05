import type { Gap, Reason } from "./score";

/**
 * Copy of the "Your match with this job" card and its line in the apply popup, in every live site language. The Pro line is
 * Pedro's wording (2026-12-05). Rules: the free week promises at most 1 tailored CV; never replies, interviews or income.
 * Placeholders: {n} {percent} {country} {countries} {languages} {words}. Country names always sit in brackets, so no language
 * needs an article or a case ending in front of them ("nos Estados Unidos", "in den USA").
 */
export type MatchCopy = {
  title: string;
  intro: string;
  open: string;
  pasteLabel: string;
  pastePlaceholder: string;
  or: string;
  uploadLabel: string;
  countryLabel: string;
  anywhere: string;
  submit: string;
  checking: string;
  privacy: string;
  /** Shown when the textarea is filled from this tab's session copy of the CV. */
  saved: string;
  /** Removes the session copy of the CV from this tab. */
  forget: string;
  result: string;
  reasonsTitle: string;
  gapsTitle: string;
  noReasons: string;
  noGaps: string;
  reasons: Record<Reason["k"], string>;
  gaps: Record<Gap["k"], string>;
  /**
   * The SOJI Pro line. `count` only with a real count above 0 (`countOne`: the singular, picked with Intl.PluralRules); `open` (no claim that matching jobs exist) when the count is 0 or
   * unavailable. `…Short`: for a role the visitor cannot apply to (blocked / 35% or less): no "apply to this job" invitation.
   */
  more: { count: string; countShort: string; countOne: string; countOneShort: string; open: string; openShort: string };
  ctaOpen: string;
  ctaSeat: string;
  trialNote: string;
  again: string;
  /** Screen-reader announcement when the result appears. */
  resultReady: string;
  errors: { short: string; file: string; size: string; scanned: string; busy: string; unavailable: string };
  popup: { entry: string; result: string };
};

const en: MatchCopy = {
  title: "Your match with this job",
  intro: "Compare your CV with this posting. Fixed rules, no AI, free.",
  open: "Check my match",
  pasteLabel: "Paste your CV",
  pastePlaceholder: "Paste the text of your CV here…",
  or: "or",
  uploadLabel: "Upload it (PDF or Word, up to 5 MB)",
  countryLabel: "Where you live",
  anywhere: "Not saying",
  submit: "See my match",
  checking: "Checking…",
  privacy: "We read your CV for this check only and never save it on our servers. This tab keeps it until you close it, so other job pages can use it.",
  saved: "Filled in with the CV you used earlier in this tab.",
  forget: "Forget my CV",
  result: "{percent}% match",
  reasonsTitle: "Why it fits",
  gapsTitle: "What’s missing",
  noReasons: "Nothing in your CV clearly lines up with this posting yet.",
  noGaps: "Nothing obvious is missing.",
  reasons: {
    worldwide: "Open to applicants in any country",
    country: "Open to applicants in your country ({country})",
    office_here: "The office is in your country ({countries})",
    field: "It is in your field",
    role: "Your CV describes similar work",
    language: "You have the language it asks for ({languages})",
    words: "Your CV uses words the posting repeats: {words}",
  },
  gaps: {
    country_closed: "Your country ({country}) is not among the countries it hires from",
    office_abroad: "The office is outside your country ({countries}): you would need to work from there",
    language_missing: "It asks for {languages}, which your CV does not show",
    field_other: "It asks for a profession your CV is not in",
    role_different: "Your CV describes a different kind of work",
    words_missing: "Words the posting repeats that your CV does not use: {words}",
    language_check: "It asks for {languages}: check that you have it",
    country_list: "Only open to some countries ({countries}): check that you can work from there",
    country_unknown: "The posting does not say which countries it hires from",
  },
  more: {
    count: "There are {n} more jobs that match you. See them in SOJI Pro and apply to this job with a CV tailored to it.",
    countShort: "There are {n} more jobs that match you. See them in SOJI Pro.",
    countOne: "There is {n} more job that matches you. See it in SOJI Pro and apply to this job with a CV tailored to it.",
    countOneShort: "There is {n} more job that matches you. See it in SOJI Pro.",
    open: "See which jobs fit you in SOJI Pro and apply to this job with a CV tailored to it.",
    openShort: "See which jobs fit you in SOJI Pro.",
  },
  ctaOpen: "Try SOJI Pro free for 7 days",
  ctaSeat: "Save my founder seat",
  trialNote: "7 days free, with 1 tailored CV included. Cancel any time.",
  again: "Check another CV",
  resultReady: "Result ready",
  errors: {
    short: "Paste a bit more of your CV (at least 200 characters) or upload the file.",
    file: "We couldn’t read that file. Try a PDF or Word file, or paste the text.",
    size: "That file is over 5 MB. Upload a smaller file or paste the text.",
    scanned: "That PDF is a scanned image, so there is no text to read. Paste the text of your CV instead.",
    busy: "Too many checks right now. Try again in a minute.",
    unavailable: "The check isn’t available right now. Please try again later.",
  },
  popup: { entry: "See your match with this job first (free)", result: "Your match with this job: {percent}%" },
};

const pt: MatchCopy = {
  title: "A tua compatibilidade com esta vaga",
  intro: "Compara o teu CV com este anúncio. Regras fixas, sem IA, grátis.",
  open: "Ver a minha compatibilidade",
  pasteLabel: "Cola o teu CV",
  pastePlaceholder: "Cola aqui o texto do teu CV…",
  or: "ou",
  uploadLabel: "Carrega o ficheiro (PDF ou Word, até 5 MB)",
  countryLabel: "Onde vives",
  anywhere: "Prefiro não dizer",
  submit: "Ver a minha compatibilidade",
  checking: "A verificar…",
  privacy: "Lemos o teu CV só para esta verificação e nunca o guardamos nos nossos servidores. Este separador guarda-o até o fechares, para o usares noutras vagas.",
  saved: "Preenchido com o CV que usaste antes neste separador.",
  forget: "Esquecer o meu CV",
  result: "{percent}% compatível",
  reasonsTitle: "Porque encaixa",
  gapsTitle: "O que falta",
  noReasons: "Ainda nada no teu CV corresponde claramente a este anúncio.",
  noGaps: "Não falta nada evidente.",
  reasons: {
    worldwide: "Aberta a candidatos de qualquer país",
    country: "Aceita candidatos do teu país ({country})",
    office_here: "O escritório fica no teu país ({countries})",
    field: "É da tua área",
    role: "O teu CV descreve trabalho semelhante",
    language: "Tens a língua pedida ({languages})",
    words: "O teu CV usa palavras que o anúncio repete: {words}",
  },
  gaps: {
    country_closed: "O teu país ({country}) não está entre os países onde contrata",
    office_abroad: "O escritório fica fora do teu país ({countries}): terias de trabalhar a partir daí",
    language_missing: "Pede {languages}, que o teu CV não mostra",
    field_other: "Pede uma profissão que não é a do teu CV",
    role_different: "O teu CV descreve outro tipo de trabalho",
    words_missing: "Palavras que o anúncio repete e o teu CV não usa: {words}",
    language_check: "Pede {languages}: confirma que a tens",
    country_list: "Só aceita candidatos de alguns países ({countries}): confirma que podes trabalhar a partir daí",
    country_unknown: "O anúncio não diz de que países aceita candidatos",
  },
  more: {
    count: "Existem mais {n} vagas compatíveis contigo. Vê-as no SOJI Pro e candidata-te a esta vaga com um CV adaptado a ela.",
    countShort: "Existem mais {n} vagas compatíveis contigo. Vê-as no SOJI Pro.",
    countOne: "Existe mais {n} vaga compatível contigo. Vê-a no SOJI Pro e candidata-te a esta vaga com um CV adaptado a ela.",
    countOneShort: "Existe mais {n} vaga compatível contigo. Vê-a no SOJI Pro.",
    open: "Vê no SOJI Pro que vagas encaixam contigo e candidata-te a esta vaga com um CV adaptado a ela.",
    openShort: "Vê no SOJI Pro que vagas encaixam contigo.",
  },
  ctaOpen: "Experimentar o SOJI Pro 7 dias grátis",
  ctaSeat: "Guardar o meu lugar de fundador",
  trialNote: "7 dias grátis, com 1 CV adaptado incluído. Cancelas quando quiseres.",
  again: "Verificar outro CV",
  resultReady: "Resultado pronto",
  errors: {
    short: "Cola um pouco mais do teu CV (pelo menos 200 caracteres) ou carrega o ficheiro.",
    file: "Não conseguimos ler esse ficheiro. Tenta um PDF ou Word, ou cola o texto.",
    size: "Esse ficheiro tem mais de 5 MB. Carrega um ficheiro mais pequeno ou cola o texto.",
    scanned: "Esse PDF é uma imagem digitalizada, sem texto para ler. Cola antes o texto do teu CV.",
    busy: "Demasiadas verificações neste momento. Tenta daqui a um minuto.",
    unavailable: "A verificação não está disponível agora. Tenta mais tarde.",
  },
  popup: { entry: "Vê primeiro a tua compatibilidade com esta vaga (grátis)", result: "A tua compatibilidade com esta vaga: {percent}%" },
};

const es: MatchCopy = {
  title: "Tu compatibilidad con esta oferta",
  intro: "Compara tu CV con esta oferta. Reglas fijas, sin IA, gratis.",
  open: "Ver mi compatibilidad",
  pasteLabel: "Pega tu CV",
  pastePlaceholder: "Pega aquí el texto de tu CV…",
  or: "o",
  uploadLabel: "Súbelo (PDF o Word, hasta 5 MB)",
  countryLabel: "Dónde vives",
  anywhere: "Prefiero no decirlo",
  submit: "Ver mi compatibilidad",
  checking: "Comprobando…",
  privacy: "Leemos tu CV solo para esta comprobación y nunca lo guardamos en nuestros servidores. Esta pestaña lo conserva hasta que la cierres, para usarlo en otras ofertas.",
  saved: "Rellenado con el CV que usaste antes en esta pestaña.",
  forget: "Olvidar mi CV",
  result: "{percent}% compatible",
  reasonsTitle: "Por qué encaja",
  gapsTitle: "Qué falta",
  noReasons: "Todavía nada en tu CV coincide claramente con esta oferta.",
  noGaps: "No falta nada evidente.",
  reasons: {
    worldwide: "Abierta a candidatos de cualquier país",
    country: "Acepta candidatos de tu país ({country})",
    office_here: "La oficina está en tu país ({countries})",
    field: "Es de tu campo",
    role: "Tu CV describe un trabajo parecido",
    language: "Tienes el idioma que pide ({languages})",
    words: "Tu CV usa palabras que la oferta repite: {words}",
  },
  gaps: {
    country_closed: "Tu país ({country}) no está entre los países donde contrata",
    office_abroad: "La oficina está fuera de tu país ({countries}): tendrías que trabajar desde allí",
    language_missing: "Pide {languages}, que tu CV no muestra",
    field_other: "Pide una profesión que no es la de tu CV",
    role_different: "Tu CV describe otro tipo de trabajo",
    words_missing: "Palabras que la oferta repite y tu CV no usa: {words}",
    language_check: "Pide {languages}: comprueba que lo tienes",
    country_list: "Solo acepta candidatos de algunos países ({countries}): comprueba que puedes trabajar desde allí",
    country_unknown: "La oferta no dice de qué países acepta candidatos",
  },
  more: {
    count: "Hay {n} ofertas más compatibles contigo. Míralas en SOJI Pro y postúlate a esta oferta con un CV adaptado a ella.",
    countShort: "Hay {n} ofertas más compatibles contigo. Míralas en SOJI Pro.",
    countOne: "Hay {n} oferta más compatible contigo. Mírala en SOJI Pro y postúlate a esta oferta con un CV adaptado a ella.",
    countOneShort: "Hay {n} oferta más compatible contigo. Mírala en SOJI Pro.",
    open: "Mira en SOJI Pro qué ofertas encajan contigo y postúlate a esta oferta con un CV adaptado a ella.",
    openShort: "Mira en SOJI Pro qué ofertas encajan contigo.",
  },
  ctaOpen: "Prueba SOJI Pro gratis 7 días",
  ctaSeat: "Guardar mi plaza de fundador",
  trialNote: "7 días gratis, con 1 CV adaptado incluido. Cancela cuando quieras.",
  again: "Comprobar otro CV",
  resultReady: "Resultado listo",
  errors: {
    short: "Pega un poco más de tu CV (al menos 200 caracteres) o sube el archivo.",
    file: "No hemos podido leer ese archivo. Prueba con un PDF o Word, o pega el texto.",
    size: "Ese archivo supera los 5 MB. Sube uno más pequeño o pega el texto.",
    scanned: "Ese PDF es una imagen escaneada, sin texto que leer. Pega mejor el texto de tu CV.",
    busy: "Demasiadas comprobaciones ahora mismo. Inténtalo en un minuto.",
    unavailable: "La comprobación no está disponible ahora. Inténtalo más tarde.",
  },
  popup: { entry: "Mira primero tu compatibilidad con esta oferta (gratis)", result: "Tu compatibilidad con esta oferta: {percent}%" },
};

const fr: MatchCopy = {
  title: "Votre compatibilité avec cette offre",
  intro: "Comparez votre CV à cette annonce. Règles fixes, sans IA, gratuit.",
  open: "Voir ma compatibilité",
  pasteLabel: "Collez votre CV",
  pastePlaceholder: "Collez ici le texte de votre CV…",
  or: "ou",
  uploadLabel: "Importez-le (PDF ou Word, 5 Mo max.)",
  countryLabel: "Votre pays de résidence",
  anywhere: "Je préfère ne pas le dire",
  submit: "Voir ma compatibilité",
  checking: "Vérification…",
  privacy: "Nous lisons votre CV uniquement pour cette vérification et ne le conservons jamais sur nos serveurs. Cet onglet le conserve jusqu’à ce que vous le fermiez, pour que vous puissiez l’utiliser sur d’autres offres.",
  saved: "Rempli avec le CV que vous avez utilisé plus tôt dans cet onglet.",
  forget: "Oublier mon CV",
  result: "{percent} % compatible",
  reasonsTitle: "Pourquoi ça correspond",
  gapsTitle: "Ce qui manque",
  noReasons: "Rien dans votre CV ne correspond encore clairement à cette annonce.",
  noGaps: "Il ne manque rien d’évident.",
  reasons: {
    worldwide: "Ouverte aux candidats de tous les pays",
    country: "Ouverte aux candidats de votre pays ({country})",
    office_here: "Le bureau est dans votre pays ({countries})",
    field: "C’est dans votre domaine",
    role: "Votre CV décrit un travail similaire",
    language: "Vous parlez la langue demandée ({languages})",
    words: "Votre CV utilise des mots que l’annonce répète : {words}",
  },
  gaps: {
    country_closed: "Votre pays ({country}) ne fait pas partie des pays où elle recrute",
    office_abroad: "Le bureau est hors de votre pays ({countries}) : il vous faudrait travailler sur place",
    language_missing: "Elle demande {languages}, ce que votre CV ne mentionne pas",
    field_other: "Elle demande une profession qui n’est pas celle de votre CV",
    role_different: "Votre CV décrit un autre type de travail",
    words_missing: "Mots que l’annonce répète et que votre CV n’utilise pas : {words}",
    language_check: "Elle demande {languages} : vérifiez que vous remplissez cette condition",
    country_list: "Ouverte seulement à certains pays ({countries}) : vérifiez que vous pouvez travailler depuis l’un d’eux",
    country_unknown: "L’annonce ne dit pas de quels pays elle accepte des candidats",
  },
  more: {
    count: "Il y a {n} autres offres qui vous correspondent. Consultez-les dans SOJI Pro et postulez à cette offre avec un CV adapté à celle-ci.",
    countShort: "Il y a {n} autres offres qui vous correspondent. Consultez-les dans SOJI Pro.",
    countOne: "Il y a une autre offre qui vous correspond. Consultez-la dans SOJI Pro et postulez à cette offre avec un CV adapté à celle-ci.",
    countOneShort: "Il y a une autre offre qui vous correspond. Consultez-la dans SOJI Pro.",
    open: "Découvrez dans SOJI Pro quelles offres vous correspondent, et postulez à cette offre avec un CV adapté à celle-ci.",
    openShort: "Découvrez dans SOJI Pro quelles offres vous correspondent.",
  },
  ctaOpen: "Essayer SOJI Pro gratuitement pendant 7 jours",
  ctaSeat: "Réserver ma place de fondateur",
  trialNote: "7 jours gratuits, avec 1 CV adapté inclus. Résiliable à tout moment.",
  again: "Vérifier un autre CV",
  resultReady: "Résultat prêt",
  errors: {
    short: "Collez un peu plus de votre CV (au moins 200 caractères) ou importez le fichier.",
    file: "Impossible de lire ce fichier. Essayez un fichier PDF ou Word, ou collez le texte.",
    size: "Ce fichier dépasse 5 Mo. Importez un fichier plus petit ou collez le texte.",
    scanned: "Ce PDF est une image scannée, sans texte à lire. Collez plutôt le texte de votre CV.",
    busy: "Trop de vérifications en ce moment. Réessayez dans une minute.",
    unavailable: "La vérification n’est pas disponible pour le moment. Réessayez plus tard.",
  },
  popup: { entry: "Vérifiez d’abord votre compatibilité avec cette offre (gratuit)", result: "Votre compatibilité avec cette offre : {percent} %" },
};

const de: MatchCopy = {
  title: "Wie gut Sie zu dieser Stelle passen",
  intro: "Vergleichen Sie Ihren Lebenslauf mit dieser Anzeige. Feste Regeln, keine KI, kostenlos.",
  open: "Passt die Stelle zu mir?",
  pasteLabel: "Lebenslauf einfügen",
  pastePlaceholder: "Fügen Sie hier den Text Ihres Lebenslaufs ein…",
  or: "oder",
  uploadLabel: "Hochladen (PDF oder Word, bis 5 MB)",
  countryLabel: "Ihr Wohnland",
  anywhere: "Keine Angabe",
  submit: "Ergebnis anzeigen",
  checking: "Wird geprüft…",
  privacy: "Wir lesen Ihren Lebenslauf nur für diese Prüfung und speichern ihn nie auf unseren Servern. Dieser Tab behält ihn, bis Sie ihn schließen, damit Sie ihn auf anderen Stellenseiten nutzen können.",
  saved: "Ausgefüllt mit dem Lebenslauf, den Sie vorhin in diesem Tab genutzt haben.",
  forget: "Meinen Lebenslauf vergessen",
  result: "{percent} % Übereinstimmung",
  reasonsTitle: "Was passt",
  gapsTitle: "Was fehlt",
  noReasons: "In Ihrem Lebenslauf passt noch nichts eindeutig zu dieser Anzeige.",
  noGaps: "Es fehlt nichts Offensichtliches.",
  reasons: {
    worldwide: "Offen für Bewerbungen aus allen Ländern",
    country: "Offen für Bewerbungen aus Ihrem Land ({country})",
    office_here: "Das Büro ist in Ihrem Land ({countries})",
    field: "Die Stelle liegt in Ihrem Fachgebiet",
    role: "Ihr Lebenslauf beschreibt ähnliche Tätigkeiten",
    language: "Sie sprechen die verlangte Sprache ({languages})",
    words: "Ihr Lebenslauf enthält Wörter, die in der Anzeige mehrfach vorkommen: {words}",
  },
  gaps: {
    country_closed: "Ihr Land ({country}) gehört nicht zu den Ländern, aus denen eingestellt wird",
    office_abroad: "Das Büro ist außerhalb Ihres Landes ({countries}): Sie müssten von dort aus arbeiten",
    language_missing: "Verlangt {languages}, was Ihr Lebenslauf nicht zeigt",
    field_other: "Verlangt einen anderen Beruf als den in Ihrem Lebenslauf",
    role_different: "Ihr Lebenslauf beschreibt eine andere Art von Tätigkeit",
    words_missing: "Wörter, die in der Anzeige mehrfach vorkommen, aber nicht in Ihrem Lebenslauf: {words}",
    language_check: "Verlangt {languages}: Prüfen Sie, ob Sie diese Anforderung erfüllen",
    country_list: "Nur für einige Länder offen ({countries}): Prüfen Sie, ob Sie von dort aus arbeiten können",
    country_unknown: "Die Anzeige sagt nicht, aus welchen Ländern eingestellt wird",
  },
  more: {
    count: "Es gibt {n} weitere Stellen, die zu Ihnen passen. Sehen Sie sie sich in SOJI Pro an und bewerben Sie sich auf diese Stelle mit einem eigens dafür angepassten Lebenslauf.",
    countShort: "Es gibt {n} weitere Stellen, die zu Ihnen passen. Sehen Sie sie sich in SOJI Pro an.",
    countOne: "Es gibt eine weitere Stelle, die zu Ihnen passt. Sehen Sie sie sich in SOJI Pro an und bewerben Sie sich auf diese Stelle mit einem eigens dafür angepassten Lebenslauf.",
    countOneShort: "Es gibt eine weitere Stelle, die zu Ihnen passt. Sehen Sie sie sich in SOJI Pro an.",
    open: "Sehen Sie in SOJI Pro, welche Stellen zu Ihnen passen, und bewerben Sie sich auf diese Stelle mit einem eigens dafür angepassten Lebenslauf.",
    openShort: "Sehen Sie in SOJI Pro, welche Stellen zu Ihnen passen.",
  },
  ctaOpen: "SOJI Pro 7 Tage kostenlos testen",
  ctaSeat: "Meinen Gründerplatz sichern",
  trialNote: "7 Tage kostenlos, 1 angepasster Lebenslauf inklusive. Jederzeit kündbar.",
  again: "Anderen Lebenslauf prüfen",
  resultReady: "Ergebnis bereit",
  errors: {
    short: "Fügen Sie etwas mehr von Ihrem Lebenslauf ein (mindestens 200 Zeichen) oder laden Sie die Datei hoch.",
    file: "Diese Datei konnten wir nicht lesen. Versuchen Sie eine PDF- oder Word-Datei oder fügen Sie den Text ein.",
    size: "Die Datei ist größer als 5 MB. Laden Sie eine kleinere Datei hoch oder fügen Sie den Text ein.",
    scanned: "Dieses PDF ist ein eingescanntes Bild ohne lesbaren Text. Fügen Sie stattdessen den Text Ihres Lebenslaufs ein.",
    busy: "Gerade laufen zu viele Prüfungen. Versuchen Sie es in einer Minute erneut.",
    unavailable: "Die Prüfung ist gerade nicht verfügbar. Bitte versuchen Sie es später erneut.",
  },
  popup: { entry: "Erst prüfen, wie gut du passt (kostenlos)", result: "Deine Übereinstimmung mit dieser Stelle: {percent} %" },
};

const it: MatchCopy = {
  title: "La tua compatibilità con questa offerta",
  intro: "Confronta il tuo CV con questo annuncio. Regole fisse, senza IA, gratis.",
  open: "Vedi la mia compatibilità",
  pasteLabel: "Incolla il tuo CV",
  pastePlaceholder: "Incolla qui il testo del tuo CV…",
  or: "oppure",
  uploadLabel: "Caricalo (PDF o Word, fino a 5 MB)",
  countryLabel: "Dove vivi",
  anywhere: "Preferisco non dirlo",
  submit: "Vedi la mia compatibilità",
  checking: "Verifica in corso…",
  privacy: "Leggiamo il tuo CV solo per questa verifica e non lo salviamo mai sui nostri server. Questa scheda lo conserva finché non la chiudi, così puoi usarlo per altre offerte.",
  saved: "Compilato con il CV che hai usato prima in questa scheda.",
  forget: "Dimentica il mio CV",
  result: "{percent}% compatibile",
  reasonsTitle: "Perché è adatta",
  gapsTitle: "Cosa manca",
  noReasons: "Per ora nulla nel tuo CV corrisponde chiaramente a questo annuncio.",
  noGaps: "Non manca niente di evidente.",
  reasons: {
    worldwide: "Aperta a candidati di qualsiasi paese",
    country: "Aperta ai candidati del tuo paese ({country})",
    office_here: "L’ufficio è nel tuo paese ({countries})",
    field: "È nel tuo settore",
    role: "Il tuo CV descrive un lavoro simile",
    language: "Conosci la lingua richiesta ({languages})",
    words: "Il tuo CV usa parole che l’annuncio ripete: {words}",
  },
  gaps: {
    country_closed: "Il tuo paese ({country}) non è tra i paesi da cui assume",
    office_abroad: "L’ufficio è fuori dal tuo paese ({countries}): dovresti lavorare da lì",
    language_missing: "Richiede {languages}, che il tuo CV non indica",
    field_other: "Richiede una professione che non è quella del tuo CV",
    role_different: "Il tuo CV descrive un altro tipo di lavoro",
    words_missing: "Parole che l’annuncio ripete e il tuo CV non usa: {words}",
    language_check: "Richiede {languages}: verifica di avere questo requisito",
    country_list: "Aperta solo ad alcuni paesi ({countries}): verifica di poter lavorare da lì",
    country_unknown: "L’annuncio non dice da quali paesi accetta candidati",
  },
  more: {
    count: "Ci sono altre {n} offerte compatibili con te. Vedile in SOJI Pro e candidati a questa offerta con un CV adattato apposta.",
    countShort: "Ci sono altre {n} offerte compatibili con te. Vedile in SOJI Pro.",
    countOne: "C’è un’altra offerta compatibile con te. Vedila in SOJI Pro e candidati a questa offerta con un CV adattato apposta.",
    countOneShort: "C’è un’altra offerta compatibile con te. Vedila in SOJI Pro.",
    open: "Scopri in SOJI Pro quali offerte sono adatte a te e candidati a questa offerta con un CV adattato apposta.",
    openShort: "Scopri in SOJI Pro quali offerte sono adatte a te.",
  },
  ctaOpen: "Prova SOJI Pro gratis per 7 giorni",
  ctaSeat: "Prenota il mio posto da fondatore",
  trialNote: "7 giorni gratis, con 1 CV adattato incluso. Disdici quando vuoi.",
  again: "Verifica un altro CV",
  resultReady: "Risultato pronto",
  errors: {
    short: "Incolla una parte più lunga del tuo CV (almeno 200 caratteri) o carica il file.",
    file: "Non riusciamo a leggere questo file. Prova con un file PDF o Word, oppure incolla il testo.",
    size: "Il file supera i 5 MB. Carica un file più piccolo o incolla il testo.",
    scanned: "Questo PDF è un’immagine scansionata, senza testo da leggere. Incolla invece il testo del tuo CV.",
    busy: "Troppe verifiche in questo momento. Riprova tra un minuto.",
    unavailable: "La verifica non è disponibile ora. Riprova più tardi.",
  },
  popup: { entry: "Prima verifica la tua compatibilità con questa offerta (gratis)", result: "La tua compatibilità con questa offerta: {percent}%" },
};

const hi: MatchCopy = {
  title: "इस नौकरी से आपका मेल",
  intro: "अपने CV की तुलना इस विज्ञापन से करें। तय नियम, कोई AI नहीं, मुफ़्त।",
  open: "मेरा मेल देखें",
  pasteLabel: "अपना CV पेस्ट करें",
  pastePlaceholder: "अपने CV का टेक्स्ट यहाँ पेस्ट करें…",
  or: "या",
  uploadLabel: "फ़ाइल अपलोड करें (PDF या Word, 5 MB तक)",
  countryLabel: "आप कहाँ रहते हैं",
  anywhere: "नहीं बताना चाहता/चाहती",
  submit: "मेरा मेल देखें",
  checking: "जाँच हो रही है…",
  privacy: "हम आपका CV सिर्फ़ इस जाँच के लिए पढ़ते हैं और इसे अपने सर्वर पर कभी सेव नहीं करते। यह टैब इसे तब तक रखता है जब तक आप इसे बंद नहीं करते, ताकि दूसरी नौकरियों के पेज पर भी यह काम आए।",
  saved: "इस टैब में पहले इस्तेमाल किए गए CV से भरा गया।",
  forget: "मेरा CV भूल जाएँ",
  result: "{percent}% मेल",
  reasonsTitle: "क्यों मेल खाता है",
  gapsTitle: "क्या कमी है",
  noReasons: "आपके CV में अभी कुछ भी इस विज्ञापन से साफ़ तौर पर मेल नहीं खाता।",
  noGaps: "कोई साफ़ कमी नहीं दिखती।",
  reasons: {
    worldwide: "किसी भी देश के उम्मीदवारों के लिए खुली",
    country: "आपके देश ({country}) के उम्मीदवारों के लिए खुली",
    office_here: "ऑफ़िस आपके देश ({countries}) में है",
    field: "यह आपके क्षेत्र की है",
    role: "आपका CV मिलते-जुलते काम के बारे में है",
    language: "आपको माँगी गई भाषा आती है ({languages})",
    words: "आपका CV वे शब्द इस्तेमाल करता है जो विज्ञापन दोहराता है: {words}",
  },
  gaps: {
    country_closed: "आपका देश ({country}) उन देशों में नहीं है जहाँ से भर्ती होती है",
    office_abroad: "ऑफ़िस आपके देश से बाहर ({countries}) है: आपको वहीं से काम करना होगा",
    language_missing: "इसमें {languages} माँगी गई है, जो आपके CV में नहीं दिखती",
    field_other: "इसमें ऐसा पेशा माँगा गया है जो आपके CV का नहीं है",
    role_different: "आपका CV अलग तरह के काम के बारे में है",
    words_missing: "विज्ञापन के दोहराए शब्द जो आपका CV इस्तेमाल नहीं करता: {words}",
    language_check: "इसमें {languages} माँगी गई है: जाँच लें कि आपको आती है",
    country_list: "केवल कुछ देशों के लिए खुली ({countries}): जाँच लें कि आप वहाँ से काम कर सकते हैं",
    country_unknown: "विज्ञापन नहीं बताता कि किन देशों से उम्मीदवार लिए जाते हैं",
  },
  more: {
    count: "आपसे मेल खाने वाली {n} और नौकरियाँ हैं। उन्हें SOJI Pro में देखें और इस नौकरी के लिए खास तौर पर तैयार किए गए CV के साथ आवेदन करें।",
    countShort: "आपसे मेल खाने वाली {n} और नौकरियाँ हैं। उन्हें SOJI Pro में देखें।",
    countOne: "आपसे मेल खाने वाली {n} और नौकरी है। उसे SOJI Pro में देखें और इस नौकरी के लिए खास तौर पर तैयार किए गए CV के साथ आवेदन करें।",
    countOneShort: "आपसे मेल खाने वाली {n} और नौकरी है। उसे SOJI Pro में देखें।",
    open: "SOJI Pro में देखें कि कौन-सी नौकरियाँ आपके लिए सही हैं और इस नौकरी के लिए खास तौर पर तैयार किए गए CV के साथ आवेदन करें।",
    openShort: "SOJI Pro में देखें कि कौन-सी नौकरियाँ आपके लिए सही हैं।",
  },
  ctaOpen: "SOJI Pro 7 दिन मुफ़्त आज़माएँ",
  ctaSeat: "मेरी फ़ाउंडर सीट सुरक्षित करें",
  trialNote: "7 दिन मुफ़्त, नौकरी के अनुसार तैयार 1 CV शामिल। कभी भी रद्द करें।",
  again: "दूसरा CV जाँचें",
  resultReady: "नतीजा तैयार",
  errors: {
    short: "अपने CV का थोड़ा और हिस्सा पेस्ट करें (कम से कम 200 अक्षर) या फ़ाइल अपलोड करें।",
    file: "हम यह फ़ाइल नहीं पढ़ पाए। PDF या Word आज़माएँ, या टेक्स्ट पेस्ट करें।",
    size: "यह फ़ाइल 5 MB से बड़ी है। छोटी फ़ाइल अपलोड करें या टेक्स्ट पेस्ट करें।",
    scanned: "यह PDF एक स्कैन की गई इमेज है, इसमें पढ़ने लायक टेक्स्ट नहीं है। इसकी जगह अपने CV का टेक्स्ट पेस्ट करें।",
    busy: "अभी बहुत सारी जाँचें चल रही हैं। एक मिनट बाद फिर कोशिश करें।",
    unavailable: "जाँच अभी उपलब्ध नहीं है। बाद में फिर कोशिश करें।",
  },
  popup: { entry: "पहले इस नौकरी से अपना मेल देखें (मुफ़्त)", result: "इस नौकरी से आपका मेल: {percent}%" },
};

const ALL: Record<string, MatchCopy> = { en, pt, es, fr, de, it, hi };
export const MATCH_LOCALES = Object.keys(ALL);
export const matchCopy = (locale: string): MatchCopy => ALL[locale] ?? en;

export { fillMatch, moreLine } from "./fill";
