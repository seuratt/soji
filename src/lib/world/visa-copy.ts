import { slugify } from "@/lib/slugify";
import { LIVE_LOCALES } from "@/i18n/config";

/**
 * Visa sponsorship hubs of Worldwide Jobs (ticket SEO-22, plan §2.2 names): /jobs/worldwide/visa-sponsorship/{country}.
 * EN/PT/ES written by hand; FR/DE/IT/HI translated from EN with the same structure. All 7 are indexed (lead decision
 * 2026-11-29: fully translated new page types are indexed in every live locale). Country slugs are the English name ("united-kingdom").
 */
export const VISA_HUB_BASE = "/jobs/worldwide/visa-sponsorship";
/** Languages the hubs are written and indexed in: every live locale. */
export const VISA_HUB_LOCALES = LIVE_LOCALES;

const EN_NAMES = new Intl.DisplayNames(["en"], { type: "region" });
/** Old or grouping codes Intl still names (DD is "Germany", UK is "United Kingdom"): the current code wins. */
const NOT_A_COUNTRY = new Set(["DD", "UK", "SU", "YU", "ZR", "TP", "CS", "BU", "FX", "NT", "QU", "EU", "EZ", "UN", "QO", "ZZ"]);
let slugMap: Map<string, string> | null = null;
/** Every ISO-3166 alpha-2 code Intl knows, by its English slug. */
function slugs() {
  if (slugMap) return slugMap;
  slugMap = new Map();
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b);
    const name = EN_NAMES.of(code);
    if (!NOT_A_COUNTRY.has(code) && name && name !== code && !/unknown/i.test(name)) slugMap.set(slugify(name), code);
  }
  return slugMap;
}
export const visaCountrySlug = (code: string) => slugify(EN_NAMES.of(code.toUpperCase()) ?? code);
export const visaCountryFromSlug = (slug: string) => slugs().get(slug.toLowerCase()) ?? null;
export const visaHubPath = (code: string) => `${VISA_HUB_BASE}/${visaCountrySlug(code)}`;

export function countryName(code: string, locale: string) {
  try {
    return new Intl.DisplayNames([locale === "pt" ? "pt-PT" : locale], { type: "region" }).of(code) ?? code;
  } catch {
    return EN_NAMES.of(code) ?? code;
  }
}

/** "in {country}" with the article each language needs ("nos Estados Unidos", "au Royaume-Uni", "in den USA"). */
const IN: Record<string, Record<string, string>> = {
  en: { US: "in the United States", GB: "in the United Kingdom", AE: "in the United Arab Emirates", NL: "in the Netherlands", PH: "in the Philippines", BS: "in the Bahamas", CZ: "in Czechia" },
  pt: { US: "nos Estados Unidos", GB: "no Reino Unido", DE: "na Alemanha", ES: "em Espanha", PL: "na Polónia", AE: "nos Emirados Árabes Unidos", CA: "no Canadá", AU: "na Austrália", MX: "no México", NL: "nos Países Baixos", IE: "na Irlanda", FR: "em França", IN: "na Índia", JP: "no Japão", CH: "na Suíça", IT: "em Itália", BR: "no Brasil", SG: "em Singapura", PT: "em Portugal", BE: "na Bélgica", SE: "na Suécia", CN: "na China", HK: "em Hong Kong", AR: "na Argentina", CO: "na Colômbia", CL: "no Chile", PH: "nas Filipinas", CZ: "na Chéquia", AT: "na Áustria", DK: "na Dinamarca", FI: "na Finlândia", NO: "na Noruega", IL: "em Israel", KR: "na Coreia do Sul", NZ: "na Nova Zelândia", ZA: "na África do Sul", SA: "na Arábia Saudita", QA: "no Catar", TH: "na Tailândia", AZ: "no Azerbaijão", RO: "na Roménia", GR: "na Grécia", HU: "na Hungria", TW: "em Taiwan", MY: "na Malásia", VN: "no Vietname", ID: "na Indonésia", TR: "na Turquia", EG: "no Egito", NG: "na Nigéria", KE: "no Quénia", LT: "na Lituânia", EE: "na Estónia" , AL: "na Albânia", AM: "na Arménia", BA: "na Bósnia e Herzegovina", BG: "na Bulgária", BO: "na Bolívia", BY: "na Bielorrússia", CD: "na República Democrática do Congo", CG: "na República do Congo", CF: "na República Centro-Africana", CI: "na Costa do Marfim", CR: "na Costa Rica", DO: "na República Dominicana", DZ: "na Argélia", ER: "na Eritreia", ET: "na Etiópia", GE: "na Geórgia", GF: "na Guiana Francesa", GM: "na Gâmbia", GN: "na Guiné", GQ: "na Guiné Equatorial", GW: "na Guiné-Bissau", GY: "na Guiana", GL: "na Gronelândia", GT: "na Guatemala", HR: "na Croácia", IS: "na Islândia", JM: "na Jamaica", JO: "na Jordânia", KP: "na Coreia do Norte", LR: "na Libéria", LV: "na Letónia", LY: "na Líbia", MD: "na Moldávia", MK: "na Macedónia do Norte", MN: "na Mongólia", MR: "na Mauritânia", MU: "na Maurícia", NA: "na Namíbia", NC: "na Nova Caledónia", NI: "na Nicarágua", PG: "na Papua-Nova Guiné", PF: "na Polinésia Francesa", RS: "na Sérvia", RU: "na Rússia", SI: "na Eslovénia", SK: "na Eslováquia", SL: "na Serra Leoa", SO: "na Somália", SY: "na Síria", TN: "na Tunísia", TZ: "na Tanzânia", UA: "na Ucrânia", VE: "na Venezuela", ZM: "na Zâmbia", IM: "na Ilha de Man", AF: "no Afeganistão", BD: "no Bangladesh", BJ: "no Benim", BT: "no Butão", BN: "no Brunei", BF: "no Burquina Faso", BI: "no Burundi", BH: "no Barém", BW: "no Botsuana", BZ: "no Belize", EC: "no Equador", GA: "no Gabão", GH: "no Gana", HT: "no Haiti", IQ: "no Iraque", IR: "no Irão", KG: "no Quirguistão", KH: "no Camboja", KW: "no Koweit", KZ: "no Cazaquistão", LA: "no Laos", LB: "no Líbano", LK: "no Sri Lanka", LS: "no Lesoto", LU: "no Luxemburgo", LI: "no Listenstaine", DJ: "no Jibuti", ML: "no Mali", MW: "no Maláui", ME: "no Montenegro", NE: "no Níger", NP: "no Nepal", PA: "no Panamá", PE: "no Peru", PK: "no Paquistão", PY: "no Paraguai", RW: "no Ruanda", SD: "no Sudão", SS: "no Sudão do Sul", SN: "no Senegal", SR: "no Suriname", SZ: "no Essuatíni", TD: "no Chade", TG: "no Togo", TJ: "no Tajiquistão", TM: "no Turquemenistão", UG: "no Uganda", UY: "no Uruguai", UZ: "no Usbequistão", VA: "no Vaticano", XK: "no Kosovo", YE: "no Iémen", ZW: "no Zimbabué", CM: "nos Camarões", HN: "nas Honduras", BS: "nas Baamas", MV: "nas Maldivas", SC: "nas Seicheles", KM: "nas Comores", FJ: "nas Fiji", BM: "nas Bermudas", KY: "nas Ilhas Caimão", PS: "nos Territórios Palestinianos", AD: "em Andorra", AO: "em Angola", CV: "em Cabo Verde", CU: "em Cuba", CY: "em Chipre", MT: "em Malta", MC: "em Mónaco", ST: "em São Tomé e Príncipe", SM: "em São Marinho", GI: "em Gibraltar", AW: "em Aruba", BB: "em Barbados", MA: "em Marrocos", MG: "em Madagáscar", MM: "em Mianmar", MZ: "em Moçambique", OM: "em Omã", SV: "em El Salvador", TL: "em Timor-Leste", PR: "em Porto Rico", TT: "em Trindade e Tobago", MO: "em Macau", TO: "em Tonga", WS: "em Samoa" },
  fr: { US: "aux États-Unis", GB: "au Royaume-Uni", DE: "en Allemagne", ES: "en Espagne", PL: "en Pologne", AE: "aux Émirats arabes unis", CA: "au Canada", AU: "en Australie", MX: "au Mexique", NL: "aux Pays-Bas", IE: "en Irlande", FR: "en France", IN: "en Inde", JP: "au Japon", CH: "en Suisse", IT: "en Italie", BR: "au Brésil", SG: "à Singapour", PT: "au Portugal", BE: "en Belgique", SE: "en Suède", CN: "en Chine", HK: "à Hong Kong", PH: "aux Philippines", AT: "en Autriche", IL: "en Israël", KR: "en Corée du Sud", TH: "en Thaïlande", AZ: "en Azerbaïdjan", FI: "en Finlande", DK: "au Danemark", NO: "en Norvège", CZ: "en Tchéquie", RO: "en Roumanie", TW: "à Taïwan", QA: "au Qatar", SA: "en Arabie saoudite", CL: "au Chili", PE: "au Pérou", MA: "au Maroc", VN: "au Viêt Nam", NG: "au Nigeria", KE: "au Kenya", LU: "au Luxembourg", PK: "au Pakistan", BD: "au Bangladesh", GH: "au Ghana", SN: "au Sénégal", CR: "au Costa Rica", PA: "au Panama", VE: "au Venezuela", PY: "au Paraguay", GT: "au Guatemala", HN: "au Honduras", SV: "au Salvador", NI: "au Nicaragua", LB: "au Liban", KW: "au Koweït", OM: "à Oman", BH: "à Bahreïn", CM: "au Cameroun", RW: "au Rwanda", MZ: "au Mozambique", ZW: "au Zimbabwe", NP: "au Népal", LK: "au Sri Lanka", KZ: "au Kazakhstan", CY: "à Chypre", MT: "à Malte", MC: "à Monaco", CU: "à Cuba", MU: "à Maurice", MG: "à Madagascar", MO: "à Macao" },
  es: { HK: "en Hong Kong", MO: "en Macao" },
  hi: { HK: "हाँग काँग में", MO: "मकाऊ में" },
  de: { US: "in den USA", GB: "im Vereinigten Königreich", AE: "in den Vereinigten Arabischen Emiraten", NL: "in den Niederlanden", CH: "in der Schweiz", PH: "auf den Philippinen", TR: "in der Türkei", CZ: "in Tschechien", SK: "in der Slowakei", UA: "in der Ukraine", IR: "im Iran", IQ: "im Irak", LB: "im Libanon", YE: "im Jemen", XK: "im Kosovo", SN: "im Senegal", SD: "im Sudan", MN: "in der Mongolei", DO: "in der Dominikanischen Republik", CI: "in der Côte d’Ivoire", MV: "auf den Malediven", BS: "auf den Bahamas", HK: "in Hongkong", MO: "in Macau" },
  it: { US: "negli Stati Uniti", GB: "nel Regno Unito", AE: "negli Emirati Arabi Uniti", NL: "nei Paesi Bassi", SG: "a Singapore", HK: "a Hong Kong", PH: "nelle Filippine", MX: "in Messico", DO: "nella Repubblica Dominicana", MV: "alle Maldive", BS: "alle Bahamas", SC: "alle Seychelles", CY: "a Cipro", MT: "a Malta", MC: "a Monaco", CU: "a Cuba", MU: "a Mauritius", TW: "a Taiwan", MO: "a Macao" },
};
export function inCountry(code: string, locale: string) {
  const own = IN[locale]?.[code];
  if (own) return own;
  const name = countryName(code, locale);
  if (locale === "pt") return `em ${name}`;
  if (locale === "es") return `en ${name}`;
  if (locale === "fr") return `en ${name}`;
  if (locale === "hi") return `${name} में`;
  return `in ${name}`;
}

type Facts = { n: number; country: string; areas: string; date: string };
type Copy = {
  title: (inC: string) => string;
  meta: (f: Facts & { inC: string }) => string;
  answer: (f: Facts & { inC: string }) => string;
  badge: string;
  filter: string;
  filterYes: string;
  listHeading: string;
  seeAll: (n: number) => string;
  byCountry: string;
  worldwide: string;
  /** Used when the roles' areas are all "other". */
  variousFields: string;
  faq: (f: Facts & { inC: string }) => { q: string; a: string }[];
};

const en: Copy = {
  title: (inC) => `Visa sponsorship jobs ${inC} for foreigners`,
  meta: (f) => `${f.n} open roles ${f.inC} whose posting says the employer offers visa sponsorship: hybrid, on-site and remote, read from the companies' own career sites. Updated ${f.date}.`,
  answer: (f) =>
    `${f.n} open roles ${f.inC} say in the posting that the employer sponsors the visa or work permit, mostly in ${f.areas}. Updated ${f.date}. SOJI reads each posting on the company's careers site and lists it only when the text clearly offers sponsorship, never when a line says it cannot.`,
  badge: "Visa sponsorship",
  filter: "Visa sponsorship",
  filterYes: "Posting offers sponsorship",
  listHeading: "Open roles",
  seeAll: (n) => `See all ${n} in the full list with filters`,
  byCountry: "Visa sponsorship jobs by country",
  worldwide: "Worldwide jobs",
  variousFields: "various fields",
  faq: (f) => [
    { q: "Do these jobs really sponsor visas?", a: "SOJI shows roles whose posting says so; confirm with the employer before you apply or plan a move." },
    { q: `How many visa sponsorship jobs are open ${f.inC}?`, a: `On ${f.date}: ${f.n} open roles, mostly in ${f.areas}.` },
    {
      q: "How does SOJI decide that a job offers visa sponsorship?",
      a: "Each sentence of the posting is read on its own. Lines such as \"visa sponsorship is available\" or \"we will sponsor your work visa\" count. A line such as \"we are unable to sponsor\" or \"you must already have the right to work\" keeps the role out, even when another line sounds positive. Relocation help on its own does not count.",
    },
  ],
};

const pt: Copy = {
  title: (inC) => `Vagas com visto ${inC} para estrangeiros`,
  meta: (f) => `${f.n} vagas abertas ${f.inC} cujo anúncio diz que a empresa patrocina o visto: híbridas, presenciais e remotas, lidas nos sites de carreiras das próprias empresas. Atualizado a ${f.date}.`,
  answer: (f) =>
    `${f.n} vagas abertas ${f.inC} dizem no anúncio que a empresa patrocina o visto, sobretudo em ${f.areas}. Atualizado a ${f.date}. A SOJI lê cada anúncio no site da empresa e só o mostra quando o texto oferece claramente o patrocínio, nunca quando uma frase diz que não.`,
  badge: "Com visto",
  filter: "Patrocínio de visto",
  filterYes: "O anúncio oferece visto",
  listHeading: "Vagas abertas",
  seeAll: (n) => `Ver as ${n} na lista completa, com filtros`,
  byCountry: "Vagas com visto por país",
  worldwide: "Vagas internacionais",
  variousFields: "várias áreas",
  faq: (f) => [
    { q: "Estas vagas patrocinam mesmo o visto?", a: "A SOJI mostra vagas cujo anúncio o diz; confirma com a empresa antes de te candidatares ou de planeares a mudança." },
    { q: `Quantas vagas com visto há ${f.inC}?`, a: `A ${f.date}: ${f.n} vagas abertas, sobretudo em ${f.areas}.` },
    {
      q: "Como decide a SOJI que uma vaga oferece visto?",
      a: "Cada frase do anúncio é lida sozinha. Frases como \"visa sponsorship is available\" ou \"patrocinamos o teu visto\" contam. Uma frase como \"não podemos patrocinar\" ou \"tens de ter já autorização de trabalho\" deixa a vaga de fora, mesmo que outra frase pareça positiva. Ajuda na mudança, sozinha, não conta.",
    },
  ],
};

const es: Copy = {
  title: (inC) => `Trabajos con visa ${inC} para extranjeros`,
  meta: (f) => `${f.n} vacantes abiertas ${f.inC} cuyo anuncio dice que la empresa patrocina la visa: híbridas, presenciales y remotas, leídas en las webs de empleo de las propias empresas. Actualizado el ${f.date}.`,
  answer: (f) =>
    `${f.n} vacantes abiertas ${f.inC} dicen en el anuncio que la empresa patrocina la visa, sobre todo en ${f.areas}. Actualizado el ${f.date}. SOJI lee cada anuncio en la web de la empresa y solo lo muestra cuando el texto ofrece claramente el patrocinio, nunca cuando una frase dice que no.`,
  badge: "Con visa",
  filter: "Patrocinio de visa",
  filterYes: "El anuncio ofrece visa",
  listHeading: "Vacantes abiertas",
  seeAll: (n) => `Ver las ${n} en la lista completa, con filtros`,
  byCountry: "Trabajos con visa por país",
  worldwide: "Trabajos en el extranjero",
  variousFields: "varias áreas",
  faq: (f) => [
    { q: "¿Estas vacantes patrocinan de verdad la visa?", a: "SOJI muestra vacantes cuyo anuncio lo dice; confírmalo con la empresa antes de postularte o planear la mudanza." },
    { q: `¿Cuántos trabajos con visa hay ${f.inC}?`, a: `El ${f.date}: ${f.n} vacantes abiertas, sobre todo en ${f.areas}.` },
    {
      q: "¿Cómo decide SOJI que una vacante ofrece visa?",
      a: "Cada frase del anuncio se lee por separado. Frases como \"visa sponsorship is available\" o \"patrocinamos tu visa\" cuentan. Una frase como \"no podemos patrocinar\" o \"debes tener ya permiso de trabajo\" deja la vacante fuera, aunque otra frase suene positiva. La ayuda con la mudanza, por sí sola, no cuenta.",
    },
  ],
};

const fr: Copy = {
  title: (inC) => `Emplois avec parrainage de visa ${inC} pour étrangers`,
  meta: (f) => `${f.n} postes ouverts ${f.inC} dont l'annonce indique que l'employeur parraine le visa : hybrides, sur site et à distance, lus sur les sites carrières des entreprises. Mis à jour le ${f.date}.`,
  answer: (f) =>
    `${f.n} postes ouverts ${f.inC} indiquent dans l'annonce que l'employeur parraine le visa, surtout en ${f.areas}. Mis à jour le ${f.date}. SOJI lit chaque annonce sur le site de l'entreprise et ne l'affiche que si le texte propose clairement le parrainage, jamais si une phrase dit le contraire.`,
  badge: "Visa parrainé",
  filter: "Parrainage de visa",
  filterYes: "L'annonce propose un visa",
  listHeading: "Postes ouverts",
  seeAll: (n) => `Voir les ${n} dans la liste complète, avec filtres`,
  byCountry: "Emplois avec parrainage de visa par pays",
  worldwide: "Emplois dans le monde",
  variousFields: "plusieurs domaines",
  faq: (f) => [
    { q: "Ces postes parrainent-ils vraiment le visa ?", a: "SOJI affiche les postes dont l'annonce le dit ; confirmez auprès de l'employeur avant de postuler ou de prévoir un déménagement." },
    { q: `Combien d'emplois avec parrainage de visa sont ouverts ${f.inC} ?`, a: `Le ${f.date} : ${f.n} postes ouverts, surtout en ${f.areas}.` },
    {
      q: "Comment SOJI décide-t-il qu'un poste propose un parrainage de visa ?",
      a: "Chaque phrase de l'annonce est lue séparément. Des phrases comme « visa sponsorship is available » ou « nous parrainons votre visa de travail » comptent. Une phrase comme « nous ne pouvons pas parrainer » ou « vous devez déjà avoir le droit de travailler » écarte le poste, même si une autre phrase semble positive. Une aide au déménagement seule ne compte pas.",
    },
  ],
};

const de: Copy = {
  title: (inC) => `Jobs mit Visa-Sponsoring ${inC} für Ausländer`,
  meta: (f) => `${f.n} offene Stellen ${f.inC}, deren Anzeige ein Visa-Sponsoring durch den Arbeitgeber nennt: hybrid, vor Ort und remote, direkt von den Karriereseiten der Unternehmen. Aktualisiert am ${f.date}.`,
  answer: (f) =>
    `${f.n} offene Stellen ${f.inC} sagen in der Anzeige, dass der Arbeitgeber das Visum sponsert, vor allem in ${f.areas}. Aktualisiert am ${f.date}. SOJI liest jede Anzeige auf der Website des Unternehmens und zeigt sie nur, wenn der Text das Sponsoring klar anbietet, nie wenn ein Satz es ausschließt.`,
  badge: "Visa-Sponsoring",
  filter: "Visa-Sponsoring",
  filterYes: "Anzeige bietet Sponsoring",
  listHeading: "Offene Stellen",
  seeAll: (n) => `Alle ${n} in der vollständigen Liste mit Filtern ansehen`,
  byCountry: "Jobs mit Visa-Sponsoring nach Land",
  worldwide: "Jobs weltweit",
  variousFields: "verschiedenen Bereichen",
  faq: (f) => [
    { q: "Sponsern diese Jobs wirklich ein Visum?", a: "SOJI zeigt Stellen, deren Anzeige das sagt; klären Sie es mit dem Arbeitgeber, bevor Sie sich bewerben oder einen Umzug planen." },
    { q: `Wie viele Jobs mit Visa-Sponsoring sind ${f.inC} offen?`, a: `Am ${f.date}: ${f.n} offene Stellen, vor allem in ${f.areas}.` },
    {
      q: "Wie entscheidet SOJI, dass ein Job Visa-Sponsoring bietet?",
      a: "Jeder Satz der Anzeige wird einzeln gelesen. Sätze wie „visa sponsorship is available“ oder „wir sponsern Ihr Arbeitsvisum“ zählen. Ein Satz wie „wir können kein Visum sponsern“ oder „Sie müssen bereits eine Arbeitserlaubnis haben“ schließt die Stelle aus, auch wenn ein anderer Satz positiv klingt. Umzugshilfe allein zählt nicht.",
    },
  ],
};

const it: Copy = {
  title: (inC) => `Lavori con sponsorizzazione del visto ${inC} per stranieri`,
  meta: (f) => `${f.n} posizioni aperte ${f.inC} il cui annuncio dice che il datore di lavoro sponsorizza il visto: ibride, in sede e da remoto, lette sui siti carriere delle aziende. Aggiornato il ${f.date}.`,
  answer: (f) =>
    `${f.n} posizioni aperte ${f.inC} dicono nell'annuncio che il datore di lavoro sponsorizza il visto, soprattutto in ${f.areas}. Aggiornato il ${f.date}. SOJI legge ogni annuncio sul sito dell'azienda e lo mostra solo quando il testo offre chiaramente la sponsorizzazione, mai quando una frase lo esclude.`,
  badge: "Visto sponsorizzato",
  filter: "Sponsorizzazione del visto",
  filterYes: "L'annuncio offre il visto",
  listHeading: "Posizioni aperte",
  seeAll: (n) => `Vedi tutte le ${n} nell'elenco completo, con filtri`,
  byCountry: "Lavori con sponsorizzazione del visto per paese",
  worldwide: "Lavori nel mondo",
  variousFields: "vari ambiti",
  faq: (f) => [
    { q: "Questi lavori sponsorizzano davvero il visto?", a: "SOJI mostra le posizioni il cui annuncio lo dice; verifica con il datore di lavoro prima di candidarti o di pianificare un trasferimento." },
    { q: `Quanti lavori con sponsorizzazione del visto sono aperti ${f.inC}?`, a: `Il ${f.date}: ${f.n} posizioni aperte, soprattutto in ${f.areas}.` },
    {
      q: "Come decide SOJI che un lavoro offre la sponsorizzazione del visto?",
      a: "Ogni frase dell'annuncio viene letta da sola. Frasi come \"visa sponsorship is available\" o \"sponsorizziamo il tuo visto di lavoro\" contano. Una frase come \"non possiamo sponsorizzare\" o \"devi avere già il diritto di lavorare\" esclude la posizione, anche se un'altra frase sembra positiva. Il solo aiuto al trasferimento non conta.",
    },
  ],
};

const hi: Copy = {
  title: (inC) => `${inC} विदेशियों के लिए वीज़ा स्पॉन्सरशिप वाली नौकरियाँ`,
  meta: (f) => `${f.inC} ${f.n} खुली नौकरियाँ जिनकी पोस्टिंग में लिखा है कि नियोक्ता वीज़ा स्पॉन्सर करता है: हाइब्रिड, ऑफ़िस से और रिमोट, कंपनियों की अपनी करियर साइटों से। ${f.date} को अपडेट किया गया।`,
  answer: (f) =>
    `${f.inC} ${f.n} खुली नौकरियों की पोस्टिंग में लिखा है कि नियोक्ता वीज़ा स्पॉन्सर करता है, ज़्यादातर ${f.areas} में। ${f.date} को अपडेट किया गया। SOJI हर पोस्टिंग कंपनी की साइट पर पढ़ता है और उसे तभी दिखाता है जब टेक्स्ट साफ़ तौर पर स्पॉन्सरशिप देता है, कभी नहीं जब कोई वाक्य इसे नकारे।`,
  badge: "वीज़ा स्पॉन्सरशिप",
  filter: "वीज़ा स्पॉन्सरशिप",
  filterYes: "पोस्टिंग स्पॉन्सरशिप देती है",
  listHeading: "खुली नौकरियाँ",
  seeAll: (n) => `सभी ${n} पूरी सूची में फ़िल्टर के साथ देखें`,
  byCountry: "देश के अनुसार वीज़ा स्पॉन्सरशिप वाली नौकरियाँ",
  worldwide: "दुनिया भर की नौकरियाँ",
  variousFields: "कई क्षेत्रों",
  faq: (f) => [
    { q: "क्या ये नौकरियाँ सच में वीज़ा स्पॉन्सर करती हैं?", a: "SOJI वे नौकरियाँ दिखाता है जिनकी पोस्टिंग ऐसा कहती है; आवेदन करने या स्थानांतरण की योजना बनाने से पहले नियोक्ता से पुष्टि करें।" },
    { q: `${f.inC} वीज़ा स्पॉन्सरशिप वाली कितनी नौकरियाँ खुली हैं?`, a: `${f.date} को: ${f.n} खुली नौकरियाँ, ज़्यादातर ${f.areas} में।` },
    {
      q: "SOJI कैसे तय करता है कि कोई नौकरी वीज़ा स्पॉन्सरशिप देती है?",
      a: "पोस्टिंग का हर वाक्य अलग से पढ़ा जाता है। \"visa sponsorship is available\" या \"हम आपका वर्क वीज़ा स्पॉन्सर करेंगे\" जैसे वाक्य गिने जाते हैं। \"हम स्पॉन्सर नहीं कर सकते\" या \"आपके पास पहले से काम करने का अधिकार होना चाहिए\" जैसा वाक्य नौकरी को बाहर रखता है, भले ही कोई दूसरा वाक्य सकारात्मक लगे। सिर्फ़ स्थानांतरण में मदद नहीं गिनी जाती।",
    },
  ],
};

/** Area names for the languages the Tech & Startups copy does not cover (EN/PT/ES come from worldCopy). */
export const VISA_AREA_NAMES: Record<string, Record<string, string>> = {
  fr: { engineering: "ingénierie", data: "données et IA", product: "produit et design", sales: "ventes et marketing", operations: "opérations et RH", support: "support client", other: "autres domaines" },
  de: { engineering: "Engineering", data: "Daten & KI", product: "Produkt & Design", sales: "Vertrieb & Marketing", operations: "Operations & Personal", support: "Kundensupport", other: "anderen Bereichen" },
  it: { engineering: "ingegneria", data: "dati e IA", product: "prodotto e design", sales: "vendite e marketing", operations: "operazioni e persone", support: "assistenza clienti", other: "altri ambiti" },
  hi: { engineering: "इंजीनियरिंग", data: "डेटा और AI", product: "प्रोडक्ट और डिज़ाइन", sales: "सेल्स और मार्केटिंग", operations: "ऑपरेशंस और HR", support: "कस्टमर सपोर्ट", other: "अन्य क्षेत्र" },
};

const COPY: Record<string, Copy> = { en, pt, es, fr, de, it, hi };
export const visaCopy = (locale: string) => COPY[locale] ?? en;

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

export type VisaHubFacts = { total: number; areas: { area: string; n: number }[]; updatedAt: Date | null };

/**
 * Every text of one hub, built only from its open roles: title/H1, meta description, the 40–60 word answer block and the FAQ
 * (the same strings go into FAQPage markup). `areaNames` are the page language's names for TECH_AREAS keys.
 */
export function visaHubContent(locale: string, code: string, f: VisaHubFacts, areaNames: Record<string, string>, now = new Date()) {
  const c = visaCopy(locale);
  const names = { ...areaNames, ...(VISA_AREA_NAMES[locale] ?? {}) };
  const top = f.areas.filter((a) => a.area !== "other" && names[a.area]).slice(0, 2).map((a) => names[a.area]);
  const facts = {
    n: f.total,
    country: countryName(code, locale),
    inC: inCountry(code, locale),
    areas: top.length ? listOf(top, locale) : c.variousFields,
    date: dateOf(f.updatedAt ?? now, locale),
  };
  return { title: c.title(facts.inC), meta: c.meta(facts), answer: c.answer(facts), faq: c.faq(facts), country: facts.country };
}
