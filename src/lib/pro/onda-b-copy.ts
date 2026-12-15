import { FROM_PRICE, ONDA_B_PRICE, ONDA_B_WAS, eur, intlOf } from "./onda-b";
/**
 * Onda B copy (sales plan 2026-12-13). `{price}`, `{was}`, `{pct}`, `{perMonth}`, `{days}`, `{left}`, `{used}`, `{limit}`,
 * `{n}` are filled by the caller. Plans and the price line are in the 7 site languages; the App parts in en/pt/es (the App's).
 */

export type PlanCopy = { name: string; unit: string; note: string };
export type OndaBPriceCopy = {
  plans: { pass: PlanCopy; month: PlanCopy; quarter: PlanCopy; year: PlanCopy };
  /** Screen-reader text for a struck price: "Antes {was}". */
  was: string;
  /** Badge next to a struck price: "−34 %". */
  save: string;
  guarantee: string;
  applyFree: string;
  from: string;
  choose: string;
  /** Pass button / subscription button. */
  buyPass: string;
  subscribe: string;
};

/** Site overrides of the /pro v3 copy while Onda B is on (keys of src/lib/pro/i18n/v3/*.json). */
export type OndaBSiteCopy = OndaBPriceCopy & {
  v3: Record<string, string>;
  /** fq[2] (the free week question) replaced. */
  fqTrial: [string, string];
  /** pc.fl (the free plan list) replaced. */
  freeList: string[];
  passCard: { title: string; desc: string; cta: string };
  quarterTab: string;
  /** Apply popup and match card: one line under the CTA. */
  popupTerms: string;
  popupCta: string;
  /** /pro.md and llms: the plain sentence about price. */
  plain: string;
  /** Site entry points: home Pro block note, announcement bar, match card button and note. */
  entry: { note: string; announce: string; matchCta: string; matchNote: string };
};

const en: OndaBSiteCopy = {
  plans: {
    pass: { name: "7-day pass", unit: "7 days", note: "One payment · no renewal" },
    month: { name: "Monthly", unit: "/ month", note: "Cancel any time" },
    quarter: { name: "3 months", unit: "/ 3 months", note: "≈ {perMonth} a month" },
    year: { name: "Yearly", unit: "/ year", note: "≈ {perMonth} a month" },
  },
  was: "Was {was}",
  save: "−{pct}%",
  guarantee: "Full refund within 14 days, no questions asked.",
  applyFree: "Applying to jobs stays free.",
  from: "From {price}",
  choose: "Choose your plan",
  buyPass: "Get the 7-day pass",
  subscribe: "Subscribe",
  v3: {
    "hero.cta1": "Create a free account",
    "hero.micro": "Free plan forever · Pro from {from} · 14 days to ask for a refund",
    "pc.lk": "One fair price. No surprises.",
    "pc.m2": "Was {was}",
    "pc.terms": "Full refund within 14 days, no questions asked · Cancel any time · Applying stays free · Payments by Stripe",
    "fn.sub": "Free plan forever. Pro from {from}.",
    "meta.desc": "SOJI Pro is a job search app: it finds remote, hybrid and on-site jobs open to your country and tailors your CV to each one. Free plan forever, Pro from {from}.",
  },
  fqTrial: ["Is there a free trial?", "There is no free week. The free plan never ends: 15 jobs a week in the App, your 2 strongest matches and weekly alerts. To try Pro, the 7-day pass costs {from} and does not renew. On any plan, you have 14 days to ask for a full refund, no questions asked."],
  freeList: ["15 jobs a week in the App (the site stays open)", "Your 2 strongest matches of the week", "Weekly job alerts", "10 applications a week", "3 AI credits ✦ (a full preparation uses 3)", "3 CV checks a month"],
  passCard: { title: "7-day pass", desc: "All of Pro for 7 days. One payment, no renewal.", cta: "Get the pass" },
  quarterTab: "3 months",
  popupTerms: "Pro from {from} · {month} a month (was {was}) · 14-day refund",
  popupCta: "See plans",
  plain: "Free plan forever; SOJI Pro costs {month} a month (was {was}), {quarter} for 3 months or {year} a year, or a 7-day pass for {pass} with no renewal. 14 days to ask for a refund.",
  entry: { note: "Free plan forever · Pro from {from}", announce: "SOJI Pro: now {month} a month (was {was}) · free plan forever", matchCta: "Create a free account", matchNote: "Pro from {from} (7-day pass, no renewal). 14 days to ask for a refund." },
};

const pt: OndaBSiteCopy = {
  plans: {
    pass: { name: "Passe 7 dias", unit: "7 dias", note: "Pagamento único · sem renovação" },
    month: { name: "Mensal", unit: "/ mês", note: "Cancelas quando quiseres" },
    quarter: { name: "3 meses", unit: "/ 3 meses", note: "≈ {perMonth} por mês" },
    year: { name: "Anual", unit: "/ ano", note: "≈ {perMonth} por mês" },
  },
  was: "Antes {was}",
  save: "−{pct}%",
  guarantee: "Reembolso total em 14 dias, sem perguntas.",
  applyFree: "Candidatar às vagas continua grátis.",
  from: "Desde {price}",
  choose: "Escolhe o teu plano",
  buyPass: "Comprar passe de 7 dias",
  subscribe: "Subscrever",
  v3: {
    "hero.cta1": "Criar conta grátis",
    "hero.micro": "Plano grátis para sempre · Pro desde {from} · 14 dias para pedir reembolso",
    "pc.lk": "Um preço justo. Sem surpresas.",
    "pc.m2": "Antes {was}",
    "pc.terms": "Reembolso total em 14 dias, sem perguntas · Cancelas quando quiseres · Candidatar continua grátis · Pagamentos pela Stripe",
    "fn.sub": "Plano grátis para sempre. Pro desde {from}.",
    "meta.desc": "O SOJI Pro é uma app de procura de emprego: encontra vagas remotas, híbridas e presenciais abertas ao teu país e adapta o teu CV a cada uma. Plano grátis para sempre, Pro desde {from}.",
  },
  fqTrial: ["Há período grátis?", "Não há semana grátis. O plano grátis não acaba: 15 vagas por semana na App, as tuas 2 vagas com match mais forte e alertas semanais. Para experimentar o Pro, o passe de 7 dias custa {from} e não renova. Em qualquer plano, tens 14 dias para pedir o reembolso total, sem perguntas."],
  freeList: ["15 vagas por semana na App (o site continua aberto)", "As 2 vagas com match mais forte da semana", "Alertas de vagas semanais", "10 candidaturas por semana", "3 créditos de IA ✦ (uma preparação completa usa 3)", "3 verificações de CV por mês"],
  passCard: { title: "Passe 7 dias", desc: "Todo o Pro durante 7 dias. Pagamento único, sem renovação.", cta: "Comprar passe" },
  quarterTab: "3 meses",
  popupTerms: "Pro desde {from} · {month} por mês (antes {was}) · reembolso em 14 dias",
  popupCta: "Ver planos",
  plain: "Plano grátis para sempre; o SOJI Pro custa {month} por mês (antes {was}), {quarter} por 3 meses ou {year} por ano, ou um passe de 7 dias por {pass} sem renovação. 14 dias para pedir reembolso.",
  entry: { note: "Plano grátis para sempre · Pro desde {from}", announce: "SOJI Pro: agora {month} por mês (antes {was}) · plano grátis para sempre", matchCta: "Criar conta grátis", matchNote: "Pro desde {from} (passe 7 dias, sem renovação). 14 dias para pedir reembolso." },
};

const es: OndaBSiteCopy = {
  plans: {
    pass: { name: "Pase 7 días", unit: "7 días", note: "Pago único · sin renovación" },
    month: { name: "Mensual", unit: "/ mes", note: "Cancelas cuando quieras" },
    quarter: { name: "3 meses", unit: "/ 3 meses", note: "≈ {perMonth} al mes" },
    year: { name: "Anual", unit: "/ año", note: "≈ {perMonth} al mes" },
  },
  was: "Antes {was}",
  save: "−{pct}%",
  guarantee: "Reembolso total en 14 días, sin preguntas.",
  applyFree: "Postularte a las vacantes sigue siendo gratis.",
  from: "Desde {price}",
  choose: "Elige tu plan",
  buyPass: "Comprar pase de 7 días",
  subscribe: "Suscribirme",
  v3: {
    "hero.cta1": "Crear cuenta gratis",
    "hero.micro": "Plan gratis para siempre · Pro desde {from} · 14 días para pedir reembolso",
    "pc.lk": "Un precio justo. Sin sorpresas.",
    "pc.m2": "Antes {was}",
    "pc.terms": "Reembolso total en 14 días, sin preguntas · Cancelas cuando quieras · Postularte sigue siendo gratis · Pagos con Stripe",
    "fn.sub": "Plan gratis para siempre. Pro desde {from}.",
    "meta.desc": "SOJI Pro es una app de búsqueda de empleo: encuentra vacantes remotas, híbridas y presenciales abiertas a tu país y adapta tu CV a cada una. Plan gratis para siempre, Pro desde {from}.",
  },
  fqTrial: ["¿Hay prueba gratis?", "No hay semana gratis. El plan gratis no termina: 15 vacantes por semana en la App, tus 2 ofertas con match más fuerte y alertas semanales. Para probar Pro, el pase de 7 días cuesta {from} y no se renueva. En cualquier plan, tienes 14 días para pedir el reembolso total, sin preguntas."],
  freeList: ["15 vacantes por semana en la App (el sitio sigue abierto)", "Las 2 ofertas con match más fuerte de la semana", "Alertas de vacantes semanales", "10 candidaturas por semana", "3 créditos de IA ✦ (una preparación completa usa 3)", "3 revisiones de CV al mes"],
  passCard: { title: "Pase 7 días", desc: "Todo Pro durante 7 días. Pago único, sin renovación.", cta: "Comprar pase" },
  quarterTab: "3 meses",
  popupTerms: "Pro desde {from} · {month} al mes (antes {was}) · reembolso en 14 días",
  popupCta: "Ver planes",
  plain: "Plan gratis para siempre; SOJI Pro cuesta {month} al mes (antes {was}), {quarter} por 3 meses o {year} al año, o un pase de 7 días por {pass} sin renovación. 14 días para pedir reembolso.",
  entry: { note: "Plan gratis para siempre · Pro desde {from}", announce: "SOJI Pro: ahora {month} al mes (antes {was}) · plan gratis para siempre", matchCta: "Crear cuenta gratis", matchNote: "Pro desde {from} (pase 7 días, sin renovación). 14 días para pedir reembolso." },
};

const fr: OndaBSiteCopy = {
  plans: {
    pass: { name: "Pass 7 jours", unit: "7 jours", note: "Paiement unique · sans renouvellement" },
    month: { name: "Mensuel", unit: "/ mois", note: "Résiliable à tout moment" },
    quarter: { name: "3 mois", unit: "/ 3 mois", note: "≈ {perMonth} par mois" },
    year: { name: "Annuel", unit: "/ an", note: "≈ {perMonth} par mois" },
  },
  was: "Avant {was}",
  save: "−{pct} %",
  guarantee: "Remboursement intégral sous 14 jours, sans justification.",
  applyFree: "Postuler aux offres reste gratuit.",
  from: "À partir de {price}",
  choose: "Choisissez votre offre",
  buyPass: "Acheter le pass 7 jours",
  subscribe: "S’abonner",
  v3: {
    "hero.cta1": "Créer un compte gratuit",
    "hero.micro": "Offre gratuite à vie · Pro dès {from} · 14 jours pour demander un remboursement",
    "pc.lk": "Un prix juste. Sans surprise.",
    "pc.m2": "Avant {was}",
    "pc.terms": "Remboursement intégral sous 14 jours, sans justification · Résiliable à tout moment · Postuler reste gratuit · Paiements par Stripe",
    "fn.sub": "Offre gratuite à vie. Pro dès {from}.",
    "meta.desc": "SOJI Pro est une application de recherche d’emploi : elle trouve les offres à distance, hybrides et sur site ouvertes à votre pays et adapte votre CV à chacune. Offre gratuite à vie, Pro dès {from}.",
  },
  fqTrial: ["Y a-t-il un essai gratuit ?", "Il n’y a pas de semaine gratuite. L’offre gratuite ne s’arrête jamais : 15 offres par semaine dans l’App, votre niveau de match et des alertes hebdomadaires. Pour essayer Pro, le pass 7 jours coûte {from} et ne se renouvelle pas. Sur toute offre, vous avez 14 jours pour demander un remboursement intégral, sans justification."],
  freeList: ["15 offres par semaine dans l’App (le site reste ouvert)", "Votre niveau de match : fort, bon ou faible", "Alertes d’offres hebdomadaires", "1 préparation avec l’IA (CV + message)", "3 vérifications de CV par mois"],
  passCard: { title: "Pass 7 jours", desc: "Tout Pro pendant 7 jours. Paiement unique, sans renouvellement.", cta: "Acheter le pass" },
  quarterTab: "3 mois",
  popupTerms: "Pro dès {from} · {month} par mois (avant {was}) · remboursement sous 14 jours",
  popupCta: "Voir les offres",
  plain: "Offre gratuite à vie ; SOJI Pro coûte {month} par mois (avant {was}), {quarter} pour 3 mois ou {year} par an, ou un pass 7 jours à {pass} sans renouvellement. 14 jours pour demander un remboursement.",
  entry: { note: "Offre gratuite pour toujours · Pro dès {from}", announce: "SOJI Pro : maintenant {month} par mois (avant {was}) · offre gratuite pour toujours", matchCta: "Créer un compte gratuit", matchNote: "Pro dès {from} (pass 7 jours, sans renouvellement). 14 jours pour demander un remboursement." },
};

const de: OndaBSiteCopy = {
  plans: {
    pass: { name: "7-Tage-Pass", unit: "7 Tage", note: "Einmalzahlung · keine Verlängerung" },
    month: { name: "Monatlich", unit: "/ Monat", note: "Jederzeit kündbar" },
    quarter: { name: "3 Monate", unit: "/ 3 Monate", note: "≈ {perMonth} pro Monat" },
    year: { name: "Jährlich", unit: "/ Jahr", note: "≈ {perMonth} pro Monat" },
  },
  was: "Vorher {was}",
  save: "−{pct} %",
  guarantee: "Volle Erstattung innerhalb von 14 Tagen, ohne Begründung.",
  applyFree: "Bewerben bleibt kostenlos.",
  from: "Ab {price}",
  choose: "Wähle deinen Plan",
  buyPass: "7-Tage-Pass kaufen",
  subscribe: "Abonnieren",
  v3: {
    "hero.cta1": "Kostenloses Konto erstellen",
    "hero.micro": "Kostenloser Plan für immer · Pro ab {from} · 14 Tage für eine Erstattung",
    "pc.lk": "Ein fairer Preis. Keine Überraschungen.",
    "pc.m2": "Vorher {was}",
    "pc.terms": "Volle Erstattung innerhalb von 14 Tagen, ohne Begründung · Jederzeit kündbar · Bewerben bleibt kostenlos · Zahlung über Stripe",
    "fn.sub": "Kostenloser Plan für immer. Pro ab {from}.",
    "meta.desc": "SOJI Pro ist eine App für die Jobsuche: Sie findet Remote-, Hybrid- und Vor-Ort-Jobs, die deinem Land offenstehen, und passt deinen Lebenslauf an jeden an. Kostenloser Plan für immer, Pro ab {from}.",
  },
  fqTrial: ["Gibt es eine kostenlose Testphase?", "Es gibt keine kostenlose Woche. Der kostenlose Plan endet nie: 15 Jobs pro Woche in der App, dein Match-Level und wöchentliche Alerts. Um Pro auszuprobieren, kostet der 7-Tage-Pass {from} und verlängert sich nicht. Bei jedem Plan kannst du innerhalb von 14 Tagen die volle Erstattung verlangen, ohne Begründung."],
  freeList: ["15 Jobs pro Woche in der App (die Website bleibt offen)", "Dein Match-Level: stark, gut oder schwach", "Wöchentliche Job-Alerts", "1 KI-Vorbereitung (Lebenslauf + Nachricht)", "3 Lebenslauf-Checks pro Monat"],
  passCard: { title: "7-Tage-Pass", desc: "Alles von Pro für 7 Tage. Einmalzahlung, keine Verlängerung.", cta: "Pass kaufen" },
  quarterTab: "3 Monate",
  popupTerms: "Pro ab {from} · {month} pro Monat (vorher {was}) · 14 Tage Erstattung",
  popupCta: "Pläne ansehen",
  plain: "Kostenloser Plan für immer; SOJI Pro kostet {month} pro Monat (vorher {was}), {quarter} für 3 Monate oder {year} pro Jahr, oder einen 7-Tage-Pass für {pass} ohne Verlängerung. 14 Tage für eine Erstattung.",
  entry: { note: "Für immer kostenloser Plan · Pro ab {from}", announce: "SOJI Pro: jetzt {month} im Monat (vorher {was}) · für immer kostenloser Plan", matchCta: "Kostenloses Konto anlegen", matchNote: "Pro ab {from} (7-Tage-Pass, keine Verlängerung). 14 Tage, um eine Erstattung zu verlangen." },
};

const it: OndaBSiteCopy = {
  plans: {
    pass: { name: "Pass 7 giorni", unit: "7 giorni", note: "Pagamento unico · nessun rinnovo" },
    month: { name: "Mensile", unit: "/ mese", note: "Disdici quando vuoi" },
    quarter: { name: "3 mesi", unit: "/ 3 mesi", note: "≈ {perMonth} al mese" },
    year: { name: "Annuale", unit: "/ anno", note: "≈ {perMonth} al mese" },
  },
  was: "Prima {was}",
  save: "−{pct}%",
  guarantee: "Rimborso totale entro 14 giorni, senza domande.",
  applyFree: "Candidarsi alle offerte resta gratis.",
  from: "Da {price}",
  choose: "Scegli il tuo piano",
  buyPass: "Acquista il pass 7 giorni",
  subscribe: "Abbonati",
  v3: {
    "hero.cta1": "Crea un account gratis",
    "hero.micro": "Piano gratis per sempre · Pro da {from} · 14 giorni per chiedere il rimborso",
    "pc.lk": "Un prezzo giusto. Nessuna sorpresa.",
    "pc.m2": "Prima {was}",
    "pc.terms": "Rimborso totale entro 14 giorni, senza domande · Disdici quando vuoi · Candidarsi resta gratis · Pagamenti con Stripe",
    "fn.sub": "Piano gratis per sempre. Pro da {from}.",
    "meta.desc": "SOJI Pro è un'app per cercare lavoro: trova offerte da remoto, ibride e in sede aperte al tuo paese e adatta il tuo CV a ciascuna. Piano gratis per sempre, Pro da {from}.",
  },
  fqTrial: ["C'è una prova gratuita?", "Non c'è una settimana gratis. Il piano gratis non finisce mai: 15 offerte a settimana nell'App, il tuo livello di match e avvisi settimanali. Per provare Pro, il pass 7 giorni costa {from} e non si rinnova. Con qualsiasi piano, hai 14 giorni per chiedere il rimborso totale, senza domande."],
  freeList: ["15 offerte a settimana nell'App (il sito resta aperto)", "Il tuo livello di match: forte, buono o debole", "Avvisi di lavoro settimanali", "1 preparazione con l'IA (CV + messaggio)", "3 controlli del CV al mese"],
  passCard: { title: "Pass 7 giorni", desc: "Tutto Pro per 7 giorni. Pagamento unico, nessun rinnovo.", cta: "Acquista il pass" },
  quarterTab: "3 mesi",
  popupTerms: "Pro da {from} · {month} al mese (prima {was}) · rimborso entro 14 giorni",
  popupCta: "Vedi i piani",
  plain: "Piano gratis per sempre; SOJI Pro costa {month} al mese (prima {was}), {quarter} per 3 mesi o {year} all'anno, oppure un pass 7 giorni a {pass} senza rinnovo. 14 giorni per chiedere il rimborso.",
  entry: { note: "Piano gratuito per sempre · Pro da {from}", announce: "SOJI Pro: ora {month} al mese (prima {was}) · piano gratuito per sempre", matchCta: "Crea un account gratuito", matchNote: "Pro da {from} (pass 7 giorni, senza rinnovo). 14 giorni per chiedere il rimborso." },
};

const hi: OndaBSiteCopy = {
  plans: {
    pass: { name: "7 दिन का पास", unit: "7 दिन", note: "एक बार भुगतान · कोई रिन्यूअल नहीं" },
    month: { name: "मासिक", unit: "/ महीना", note: "कभी भी रद्द करें" },
    quarter: { name: "3 महीने", unit: "/ 3 महीने", note: "≈ {perMonth} प्रति महीना" },
    year: { name: "वार्षिक", unit: "/ साल", note: "≈ {perMonth} प्रति महीना" },
  },
  was: "पहले {was}",
  save: "−{pct}%",
  guarantee: "14 दिनों के भीतर पूरा रिफ़ंड, बिना कोई सवाल पूछे।",
  applyFree: "नौकरियों पर आवेदन करना मुफ़्त रहता है।",
  from: "{price} से",
  choose: "अपना प्लान चुनें",
  buyPass: "7 दिन का पास खरीदें",
  subscribe: "सदस्यता लें",
  v3: {
    "hero.cta1": "मुफ़्त खाता बनाएँ",
    "hero.micro": "मुफ़्त प्लान हमेशा के लिए · Pro {from} से · रिफ़ंड माँगने के लिए 14 दिन",
    "pc.lk": "एक उचित कीमत। कोई सरप्राइज़ नहीं।",
    "pc.m2": "पहले {was}",
    "pc.terms": "14 दिनों में पूरा रिफ़ंड, बिना सवाल · कभी भी रद्द करें · आवेदन मुफ़्त रहता है · भुगतान Stripe से",
    "fn.sub": "मुफ़्त प्लान हमेशा के लिए। Pro {from} से।",
    "meta.desc": "SOJI Pro एक नौकरी खोजने वाला ऐप है: यह आपके देश के लिए खुली रिमोट, हाइब्रिड और ऑफ़िस वाली नौकरियाँ ढूँढता है और हर एक के लिए आपका CV ढालता है। मुफ़्त प्लान हमेशा के लिए, Pro {from} से।",
  },
  fqTrial: ["क्या मुफ़्त ट्रायल है?", "कोई मुफ़्त हफ़्ता नहीं है। मुफ़्त प्लान कभी ख़त्म नहीं होता: ऐप में हर हफ़्ते 15 नौकरियाँ, आपका मैच स्तर और साप्ताहिक अलर्ट। Pro आज़माने के लिए 7 दिन का पास {from} का है और रिन्यू नहीं होता। किसी भी प्लान में, पूरा रिफ़ंड माँगने के लिए आपके पास 14 दिन हैं, बिना कोई सवाल पूछे।"],
  freeList: ["ऐप में हर हफ़्ते 15 नौकरियाँ (साइट खुली रहती है)", "आपका मैच स्तर: मज़बूत, अच्छा या कमज़ोर", "साप्ताहिक नौकरी अलर्ट", "AI से 1 तैयारी (CV + संदेश)", "हर महीने 3 CV जाँच"],
  passCard: { title: "7 दिन का पास", desc: "7 दिनों के लिए पूरा Pro। एक बार भुगतान, कोई रिन्यूअल नहीं।", cta: "पास खरीदें" },
  quarterTab: "3 महीने",
  popupTerms: "Pro {from} से · {month} प्रति महीना (पहले {was}) · 14 दिन में रिफ़ंड",
  popupCta: "प्लान देखें",
  plain: "मुफ़्त प्लान हमेशा के लिए; SOJI Pro की कीमत {month} प्रति महीना (पहले {was}), 3 महीने के लिए {quarter} या {year} प्रति साल है, या बिना रिन्यूअल के {pass} में 7 दिन का पास। रिफ़ंड माँगने के लिए 14 दिन।",
  entry: { note: "हमेशा मुफ़्त प्लान · Pro {from} से", announce: "SOJI Pro: अब {month} प्रति माह (पहले {was}) · हमेशा मुफ़्त प्लान", matchCta: "मुफ़्त खाता बनाएँ", matchNote: "Pro {from} से (7 दिन का पास, कोई नवीनीकरण नहीं)। रिफ़ंड माँगने के लिए 14 दिन।" },
};

export const ONDA_B_SITE: Record<string, OndaBSiteCopy> = { en, pt, es, fr, de, it, hi };
export const ondaBSiteCopy = (locale: string | null | undefined): OndaBSiteCopy => ONDA_B_SITE[locale ?? "en"] ?? en;

/** In-App texts (en/pt/es). */
export type OndaBAppCopy = {
  /** Register page: replaces the "7 days whenever you want" line. */
  register: { plan2: string; plan3: string; founder: string };
  /** Billing page. */
  billing: { title: string; lead: string; passActive: string; passUntil: string; packUnit: string; packSave: string };
  moments: {
    pct: { title: string; body: string };
    prep: { title: string; body: string };
    counter: string;
    counterLine: string;
    limit: { title: string; body: string };
    cvcheck: string;
    email: string;
    cta: string;
    /** Limited panel: apply on the company site (still free). */
    applyOut: string;
  };
  /** Upgrade dialog / locks that used to say "7 free days". */
  lock: { title: string; body: string; cta: string };
  /** The free AI preparation. */
  freePrep: { left: string; used: string };
};

const appEn: OndaBAppCopy = {
  register: { plan2: "Free plan forever: 15 jobs a week, your 2 strongest matches, 10 applications a week, weekly alerts and 3 AI credits.", plan3: "Want more? Pro from {from} (7-day pass) or {price} a month. 14 days to ask for a refund.", founder: "Saved a founder seat? Use the e-mail from the list: your 2nd month is free." },
  billing: { title: "Choose your plan", lead: "Everything in Pro. Applying to jobs stays free.", passActive: "Your 7-day pass is on", passUntil: "Until {date}. It does not renew.", packUnit: "{price} each", packSave: "Save {pct}%" },
  moments: {
    pct: { title: "See your exact %, why you fit and what is missing", body: "Pro from {from}. Applying stays free." },
    prep: { title: "You used your 3 free credits", body: "7-day pass (10 credits) for {from} or 9 credits for {pack3}." },
    counter: "{left} jobs left this week · Pro has no limit",
    counterLine: "You opened {used} of {limit} jobs this week",
    limit: { title: "You opened {limit} jobs this week", body: "On the free plan you open {limit} jobs a week in the App. It starts again on Monday. Applying on the company site stays free." },
    cvcheck: "{n} more problems · Fix them all with Pro",
    email: "You have {n} strong matches this week. See the details",
    cta: "See plans",
    applyOut: "Apply on the company site",
  },
  lock: { title: "SOJI Pro from {from}", body: "7-day pass with no renewal, or {price} a month (was {was}). 14 days to ask for a refund.", cta: "See plans" },
  freePrep: { left: "3 free AI credits ✦", used: "Free credits used" },
};

const appPt: OndaBAppCopy = {
  register: { plan2: "Plano grátis para sempre: 15 vagas por semana, as 2 vagas com match mais forte, 10 candidaturas por semana, alertas semanais e 3 créditos de IA.", plan3: "Queres mais? Pro desde {from} (passe 7 dias) ou {price} por mês. 14 dias para pedir reembolso.", founder: "Guardaste um lugar de fundador? Usa o e-mail da lista: o 2.º mês é grátis." },
  billing: { title: "Escolhe o teu plano", lead: "Tudo o que está no Pro. Candidatar às vagas continua grátis.", passActive: "O teu passe de 7 dias está ativo", passUntil: "Até {date}. Não renova.", packUnit: "{price} cada", packSave: "Poupas {pct}%" },
  moments: {
    pct: { title: "Vê o teu % exato, porque encaixas e o que te falta", body: "Pro desde {from}. Candidatar continua grátis." },
    prep: { title: "Já usaste os teus 3 créditos grátis", body: "Passe 7 dias (10 créditos) por {from} ou 9 créditos por {pack3}." },
    counter: "Faltam {left} vagas esta semana · Pro sem limite",
    counterLine: "Viste {used} de {limit} vagas esta semana",
    limit: { title: "Viste {limit} vagas esta semana", body: "No plano grátis abres {limit} vagas por semana na App. Recomeça na segunda-feira. Candidatar no site da empresa continua grátis." },
    cvcheck: "Mais {n} problemas · Corrige todos com o Pro",
    email: "Tens {n} matches fortes esta semana. Vê o detalhe",
    cta: "Ver planos",
    applyOut: "Candidatar no site da empresa",
  },
  lock: { title: "SOJI Pro desde {from}", body: "Passe 7 dias sem renovação, ou {price} por mês (antes {was}). 14 dias para pedir reembolso.", cta: "Ver planos" },
  freePrep: { left: "3 créditos de IA grátis ✦", used: "Créditos grátis usados" },
};

const appEs: OndaBAppCopy = {
  register: { plan2: "Plan gratis para siempre: 15 vacantes por semana, tus 2 ofertas con match más fuerte, 10 candidaturas por semana, alertas semanales y 3 créditos de IA.", plan3: "¿Quieres más? Pro desde {from} (pase 7 días) o {price} al mes. 14 días para pedir reembolso.", founder: "¿Guardaste un lugar de fundador? Usa el e-mail de la lista: el 2.º mes es gratis." },
  billing: { title: "Elige tu plan", lead: "Todo lo de Pro. Postularte a las vacantes sigue siendo gratis.", passActive: "Tu pase de 7 días está activo", passUntil: "Hasta el {date}. No se renueva.", packUnit: "{price} cada una", packSave: "Ahorras {pct}%" },
  moments: {
    pct: { title: "Ve tu % exacto, por qué encajas y qué te falta", body: "Pro desde {from}. Postularte sigue siendo gratis." },
    prep: { title: "Ya usaste tus 3 créditos gratis", body: "Pase 7 días (10 créditos) por {from} o 9 créditos por {pack3}." },
    counter: "Quedan {left} vacantes esta semana · Pro sin límite",
    counterLine: "Viste {used} de {limit} vacantes esta semana",
    limit: { title: "Viste {limit} vacantes esta semana", body: "En el plan gratis abres {limit} vacantes por semana en la App. Vuelve a empezar el lunes. Postularte en la web de la empresa sigue siendo gratis." },
    cvcheck: "{n} problemas más · Corrígelos todos con Pro",
    email: "Tienes {n} matches fuertes esta semana. Ve el detalle",
    cta: "Ver planes",
    applyOut: "Postularme en la web de la empresa",
  },
  lock: { title: "SOJI Pro desde {from}", body: "Pase 7 días sin renovación, o {price} al mes (antes {was}). 14 días para pedir reembolso.", cta: "Ver planes" },
  freePrep: { left: "3 créditos de IA gratis ✦", used: "Créditos gratis usados" },
};

export const ONDA_B_APP: Record<"en" | "pt" | "es", OndaBAppCopy> = { en: appEn, pt: appPt, es: appEs };

export const fillB = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

/** Price placeholders of this file for a language: {from} {was} {month} {quarter} {year} {pass} {pack3}. */
export function priceVars(locale: string | null | undefined, packs: { prep3: number } = { prep3: 490 }) {
  const intl = intlOf(locale);
  return {
    from: eur(FROM_PRICE, intl),
    was: eur(ONDA_B_WAS.month!, intl),
    price: eur(ONDA_B_PRICE.month, intl),
    month: eur(ONDA_B_PRICE.month, intl),
    quarter: eur(ONDA_B_PRICE.quarter, intl),
    year: eur(ONDA_B_PRICE.year, intl),
    pass: eur(ONDA_B_PRICE.pass, intl),
    pack3: eur(packs.prep3, intl),
  };
}

/**
 * Fills a copy string with the prices. With the struck price switched off (`onda_b_anchor=off`) every "(was …)" aside and
 * every text that is only the old price disappear, so nothing shows an old price.
 */
export function withPrices(s: string, locale: string | null | undefined, anchor: boolean, extra: Record<string, string | number> = {}): string {
  let t = s;
  if (!anchor) t = t.replace(/\s*\([^()]*\{was\}[^()]*\)/g, "").replace(/^[^{}]*\{was\}[^{}]*$/, "");
  return fillB(t, { ...priceVars(locale), ...extra });
}

/** Onda B texts for the job panel (App, free plan): prices filled; {left} / {used} / {limit} stay for the client. */
export function panelOndaBCopy(l: "en" | "pt" | "es", anchor: boolean, moments: readonly string[]) {
  const m = ONDA_B_APP[l].moments;
  const w = (x: string) => withPrices(x, l, anchor);
  return {
    moments: [...moments],
    pct: { title: m.pct.title, body: w(m.pct.body) },
    prep: { title: m.prep.title, body: w(m.prep.body) },
    counter: m.counter,
    limit: m.limit,
    applyOut: m.applyOut,
    cta: m.cta,
  };
}
