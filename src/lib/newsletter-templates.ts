import { absoluteUrl } from "@/lib/site";
import { localizedPath } from "@/lib/seo";
import type { StoryLocale } from "@/lib/newsletter-stories";
import { body, footer, hero, p, pill } from "@/lib/mail/apple-layout";
import { ACCENT, FINE, GREY, INK, appleDoc, darkPromo, footLink, heading, jobCard, kicker, link, softCard } from "@/lib/mail/apple-extra";

export type DigestJob = {
  slug: string;
  /** When the job went public (Telegram alerts send only what is newer than the last message). */
  addedAt?: Date;
  title: string;
  company: string;
  pay: string | null;
  where: string;
};

type T = {
  subject: (n: number) => string;
  preheader: string;
  intro: string;
  cta: string;
  payNote: string;
  referral: string;
  why: string;
  unsubscribe: string;
  manage: string;
  alertLabel: string;
  privacy: string;
  /** A quiet line inviting the reader to the free CV check, and its link text. */
  cvLine: string;
  cvCta: string;
  /** Digest labels: edition pill, CV card kicker and default lead, jobs kicker, next-read label, job link. */
  weekly: string;
  cvKicker: string;
  cvLeadDefault: string;
  newKicker: string;
  /** Same kicker when the list is ordered by reach (reader without a country, T2). */
  newKickerReach: string;
  /** Invitation to set field and country, for readers without preferences (T4). */
  setPrefs: string;
  nextReadLabel: string;
  viewRole: string;
  /** SOJI Pro card, shown instead of the CV card every other week (spec SOJI Pro promo §4). */
  proKicker: string;
  proLead: string;
  proCta: string;
};

export const TEXTS: Record<string, T> = {
  en: {
    subject: (n) => `${n} new remote AI ${n === 1 ? "role" : "roles"} this week`,
    preheader: "The best-paid new roles added to SOJI, with pay and where you can apply from.",
    intro: "Here are the new remote AI-training and expert roles added to SOJI, highest-paid first.",
    cta: "See all new roles",
    payNote: "Listed rates are what each listing shows, not guaranteed earnings.",
    referral: "Apply buttons are referral links to the platforms. They cost you nothing; SOJI may earn a referral reward if you are hired.",
    why: "You get this email because you subscribed on hiring.sojistudio.com.",
    unsubscribe: "Unsubscribe",
    manage: "Manage your alerts",
    alertLabel: "Your alert",
    privacy: "Privacy policy",
    cvLine: "Is your CV ready for applications? Check it for free:",
    cvCta: "Check my CV",
    weekly: "Weekly",
    cvKicker: "Free · 3 minutes",
    cvLeadDefault: "Is your CV ready for your next application?",
    newKicker: "New this week · highest pay first",
    newKickerReach: "New this week · open to most countries first",
    setPrefs: "Get only roles in your field and your country",
    nextReadLabel: "Next to read",
    viewRole: "View role",
    proKicker: "New · SOJI Pro",
    proLead: "Track every application and get a tailored CV for the best new jobs every Monday.",
    proCta: "See SOJI Pro",
  },
  pt: {
    subject: (n) => `${n} ${n === 1 ? "nova vaga remota" : "novas vagas remotas"} de IA esta semana`,
    preheader: "As novas vagas mais bem pagas da SOJI, com pagamento e países elegíveis.",
    intro: "Estas são as novas vagas remotas de treino de IA e revisão por especialistas na SOJI, das mais bem pagas para as menos.",
    cta: "Ver todas as novas vagas",
    payNote: "Os valores são os que cada anúncio mostra, não rendimentos garantidos.",
    referral: "Os botões de candidatura são links de referral para as plataformas. Não te custam nada; a SOJI pode receber uma recompensa se fores contratado.",
    why: "Recebes este email porque subscreveste em hiring.sojistudio.com.",
    unsubscribe: "Cancelar subscrição",
    manage: "Gerir os teus alertas",
    alertLabel: "O teu alerta",
    privacy: "Política de privacidade",
    cvLine: "O teu CV está pronto para candidaturas? Verifica-o grátis:",
    cvCta: "Verificar o meu CV",
    weekly: "Semanal",
    cvKicker: "Grátis · 3 minutos",
    cvLeadDefault: "O teu CV está pronto para a próxima candidatura?",
    newKicker: "Novas esta semana · mais bem pagas primeiro",
    newKickerReach: "Novas esta semana · abertas a mais países primeiro",
    setPrefs: "Recebe só vagas da tua área e do teu país",
    nextReadLabel: "A seguir, lê",
    viewRole: "Ver vaga",
    proKicker: "Novo · SOJI Pro",
    proLead: "Acompanha cada candidatura e recebe um CV ajustado para as melhores vagas novas todas as segundas.",
    proCta: "Ver o SOJI Pro",
  },
  es: {
    subject: (n) => `${n} ${n === 1 ? "nueva vacante remota" : "nuevas vacantes remotas"} de IA esta semana`,
    preheader: "Las vacantes nuevas mejor pagadas de SOJI, con pago y países elegibles.",
    intro: "Estas son las nuevas vacantes remotas de entrenamiento de IA y revisión experta en SOJI, de la mejor a la peor pagada.",
    cta: "Ver todas las vacantes nuevas",
    payNote: "Las tarifas son las que muestra cada anuncio, no ingresos garantizados.",
    referral: "Los botones de solicitud son enlaces de referido a las plataformas. No te cuestan nada; SOJI puede recibir una recompensa si te contratan.",
    why: "Recibes este email porque te suscribiste en hiring.sojistudio.com.",
    unsubscribe: "Cancelar suscripción",
    manage: "Gestionar tus alertas",
    alertLabel: "Tu alerta",
    privacy: "Política de privacidad",
    cvLine: "¿Tu CV está listo para tus candidaturas? Revísalo gratis:",
    cvCta: "Revisar mi CV",
    weekly: "Semanal",
    cvKicker: "Gratis · 3 minutos",
    cvLeadDefault: "¿Tu CV está listo para tu próxima candidatura?",
    newKicker: "Nuevas esta semana · mejor pagadas primero",
    newKickerReach: "Nuevas esta semana · abiertas a más países primero",
    setPrefs: "Recibe solo vacantes de tu área y tu país",
    nextReadLabel: "Para leer después",
    viewRole: "Ver vacante",
    proKicker: "Nuevo · SOJI Pro",
    proLead: "Sigue cada candidatura y recibe un CV ajustado para las mejores ofertas nuevas cada lunes.",
    proCta: "Ver SOJI Pro",
  },
  fr: {
    subject: (n) => `${n} ${n === 1 ? "nouvelle offre IA à distance" : "nouvelles offres IA à distance"} cette semaine`,
    preheader: "Les nouvelles offres les mieux payées de SOJI, avec rémunération et pays éligibles.",
    intro: "Voici les nouvelles offres à distance d'entraînement d'IA et d'expertise ajoutées à SOJI, des mieux payées aux moins bien payées.",
    cta: "Voir toutes les nouvelles offres",
    payNote: "Les tarifs sont ceux affichés par chaque annonce, pas des revenus garantis.",
    referral: "Les boutons de candidature sont des liens de parrainage vers les plateformes. Ils ne vous coûtent rien ; SOJI peut recevoir une récompense si vous êtes recruté.",
    why: "Vous recevez cet email car vous vous êtes inscrit sur hiring.sojistudio.com.",
    unsubscribe: "Se désinscrire",
    manage: "Gérer vos alertes",
    alertLabel: "Votre alerte",
    privacy: "Politique de confidentialité",
    cvLine: "Votre CV est-il prêt pour vos candidatures ? Vérifiez-le gratuitement :",
    cvCta: "Vérifier mon CV",
    weekly: "Hebdo",
    cvKicker: "Gratuit · 3 minutes",
    cvLeadDefault: "Votre CV est-il prêt pour votre prochaine candidature ?",
    newKicker: "Nouveautés de la semaine · les mieux payées d'abord",
    newKickerReach: "Nouveautés de la semaine · ouvertes au plus de pays d'abord",
    setPrefs: "Ne recevez que les offres de votre domaine et de votre pays",
    nextReadLabel: "À lire ensuite",
    viewRole: "Voir l'offre",
    proKicker: "Nouveau · SOJI Pro",
    proLead: "Suivez chaque candidature et recevez un CV adapté aux meilleures offres chaque lundi.",
    proCta: "Découvrir SOJI Pro",
  },
  de: {
    subject: (n) => `${n} ${n === 1 ? "neue Remote-KI-Stelle" : "neue Remote-KI-Stellen"} diese Woche`,
    preheader: "Die bestbezahlten neuen Stellen bei SOJI, mit Vergütung und möglichen Ländern.",
    intro: "Hier sind die neuen Remote-Stellen für KI-Training und Experten-Reviews bei SOJI, die bestbezahlten zuerst.",
    cta: "Alle neuen Stellen ansehen",
    payNote: "Die Sätze sind die in der jeweiligen Anzeige angegebenen, kein garantiertes Einkommen.",
    referral: "Die Bewerbungsbuttons sind Empfehlungslinks zu den Plattformen. Sie kosten Sie nichts; SOJI kann eine Prämie erhalten, wenn Sie eingestellt werden.",
    why: "Sie erhalten diese E-Mail, weil Sie sich auf hiring.sojistudio.com angemeldet haben.",
    unsubscribe: "Abbestellen",
    manage: "Ihre Alerts verwalten",
    alertLabel: "Ihr Alert",
    privacy: "Datenschutzerklärung",
    cvLine: "Ist Ihr Lebenslauf bereit für Bewerbungen? Prüfen Sie ihn kostenlos:",
    cvCta: "Meinen CV prüfen",
    weekly: "Wöchentlich",
    cvKicker: "Kostenlos · 3 Minuten",
    cvLeadDefault: "Ist Ihr Lebenslauf bereit für die nächste Bewerbung?",
    newKicker: "Neu diese Woche · bestbezahlte zuerst",
    newKickerReach: "Neu diese Woche · für die meisten Länder offene zuerst",
    setPrefs: "Nur Stellen aus deinem Bereich und deinem Land erhalten",
    nextReadLabel: "Als Nächstes lesen",
    viewRole: "Stelle ansehen",
    proKicker: "Neu · SOJI Pro",
    proLead: "Behalten Sie jede Bewerbung im Blick und erhalten Sie jeden Montag einen angepassten Lebenslauf für die besten neuen Stellen.",
    proCta: "SOJI Pro ansehen",
  },
  it: {
    subject: (n) => `${n} ${n === 1 ? "nuova offerta IA da remoto" : "nuove offerte IA da remoto"} questa settimana`,
    preheader: "Le nuove offerte meglio pagate su SOJI, con compenso e paesi ammessi.",
    intro: "Ecco le nuove offerte da remoto di addestramento IA e revisione esperta aggiunte a SOJI, dalle meglio pagate.",
    cta: "Vedi tutte le nuove offerte",
    payNote: "Le tariffe sono quelle mostrate da ogni annuncio, non guadagni garantiti.",
    referral: "I pulsanti di candidatura sono link di referral verso le piattaforme. Non ti costano nulla; SOJI può ricevere un premio se vieni assunto.",
    why: "Ricevi questa email perché ti sei iscritto su hiring.sojistudio.com.",
    unsubscribe: "Annulla l'iscrizione",
    manage: "Gestisci i tuoi avvisi",
    alertLabel: "Il tuo avviso",
    privacy: "Informativa sulla privacy",
    cvLine: "Il tuo CV è pronto per le candidature? Verificalo gratis:",
    cvCta: "Verifica il mio CV",
    weekly: "Settimanale",
    cvKicker: "Gratis · 3 minuti",
    cvLeadDefault: "Il tuo CV è pronto per la prossima candidatura?",
    newKicker: "Novità della settimana · prima le meglio pagate",
    newKickerReach: "Novità della settimana · prima quelle aperte a più paesi",
    setPrefs: "Ricevi solo ruoli del tuo settore e del tuo paese",
    nextReadLabel: "Da leggere dopo",
    viewRole: "Vedi offerta",
    proKicker: "Novità · SOJI Pro",
    proLead: "Segui ogni candidatura e ricevi ogni lunedì un CV adattato alle migliori offerte nuove.",
    proCta: "Scopri SOJI Pro",
  },
  hi: {
    subject: (n) => `इस हफ़्ते ${n} नई रिमोट AI भूमिकाएँ`,
    preheader: "SOJI पर जुड़ी सबसे अच्छे वेतन वाली नई भूमिकाएँ, वेतन और पात्र देशों के साथ।",
    intro: "SOJI में जुड़ी नई रिमोट AI-ट्रेनिंग और विशेषज्ञ-समीक्षा भूमिकाएँ यहाँ हैं, सबसे अधिक वेतन वाली पहले।",
    cta: "सभी नई भूमिकाएँ देखें",
    payNote: "दरें वही हैं जो हर लिस्टिंग दिखाती है, गारंटीशुदा कमाई नहीं।",
    referral: "आवेदन के बटन प्लेटफ़ॉर्म के रेफ़रल लिंक हैं। इनसे आपको कोई खर्च नहीं होता; आपके चयन पर SOJI को रेफ़रल इनाम मिल सकता है।",
    why: "आपको यह ईमेल इसलिए मिला क्योंकि आपने hiring.sojistudio.com पर सदस्यता ली थी।",
    unsubscribe: "सदस्यता रद्द करें",
    manage: "अपने अलर्ट प्रबंधित करें",
    alertLabel: "आपका अलर्ट",
    privacy: "गोपनीयता नीति",
    cvLine: "क्या आपका सीवी आवेदनों के लिए तैयार है? इसे मुफ़्त जाँचें:",
    cvCta: "मेरा सीवी जाँचें",
    weekly: "साप्ताहिक",
    cvKicker: "मुफ़्त · 3 मिनट",
    cvLeadDefault: "क्या आपका सीवी अगले आवेदन के लिए तैयार है?",
    newKicker: "इस हफ़्ते नई · सबसे अधिक वेतन पहले",
    newKickerReach: "इस हफ़्ते नई · ज़्यादा देशों के लिए खुली पहले",
    setPrefs: "सिर्फ़ अपने क्षेत्र और अपने देश की नौकरियाँ पाएँ",
    nextReadLabel: "आगे पढ़ें",
    viewRole: "भूमिका देखें",
    proKicker: "नया · SOJI Pro",
    proLead: "हर आवेदन पर नज़र रखें और हर सोमवार सबसे अच्छी नई नौकरियों के लिए अनुकूलित सीवी पाएँ।",
    proCta: "SOJI Pro देखें",
  },
};

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function utm(url: string, campaign = "weekly-digest", content?: string) {
  const u = new URL(url);
  u.searchParams.set("utm_source", "newsletter");
  u.searchParams.set("utm_medium", "email");
  u.searchParams.set("utm_campaign", campaign);
  if (content) u.searchParams.set("utm_content", content);
  return u.toString();
}

/** The quiet CV-check invitation under an email's main button: one line and a link, not a second button. */
export function cvBlock(loc: string, campaign: string) {
  const t = TEXTS[loc] ?? TEXTS.en;
  const url = utm(`${absoluteUrl(localizedPath(loc, "cv-review"))}?src=email-newsletter`, campaign);
  return {
    html: body(p(`${esc(t.cvLine)} ${link(url, `${esc(t.cvCta)} →`, { weight: 600 })}`, { size: 15, color: GREY, mb: 0 }), "16px 40px 0") + "\n",
    text: `${t.cvLine} ${url}`,
  };
}

/** ISO-8601 week number (UTC), used to alternate the product card week by week. */
export function isoWeek(d: Date) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - y.getTime()) / 86_400_000 + 1) / 7);
}

export function renderDigest(opts: {
  locale: string;
  jobs: DigestJob[];
  unsubscribeUrl: string;
  manageUrl?: string;
  /** Human label of the subscriber's alert (field, pay, country); omitted when there is no filter. */
  alertSummary?: string;
  /** The week's story in this language, if there is one (see newsletter-stories.ts). */
  story?: StoryLocale | null;
  /** The Tuesday of the edition, shown in the header. */
  edition?: Date;
  /** The list is ordered by reach (no country chosen): use the matching kicker. */
  byReach?: boolean;
  /** The reader has no preferences: invite them to set field and country (links to manageUrl). */
  askPrefs?: boolean;
  /** Which product card the edition carries. Default: SOJI Pro on odd ISO weeks of the edition, CV Review otherwise. */
  promo?: "cv" | "pro";
}) {
  const loc = TEXTS[opts.locale] ? opts.locale : "en";
  const t = TEXTS[loc];
  const story = opts.story ?? null;
  const jobUrl = (slug: string, n: number) => utm(absoluteUrl(localizedPath(loc, `jobs/${slug}`)), "weekly-digest", `job-${n}`);
  const allUrl = utm(absoluteUrl(localizedPath(loc, "jobs/new")), "weekly-digest", "all-jobs");
  const cvUrl = utm(`${absoluteUrl(localizedPath(loc, "cv-review"))}?src=email-newsletter`, "weekly-digest", "cv-card");
  const privacyUrl = absoluteUrl(localizedPath(loc, "privacy"));
  const storyLinkUrl = story?.link ? utm(absoluteUrl(localizedPath(loc, story.link.path)), "weekly-digest", "story") : null;
  const nextUrl = story?.nextRead ? utm(absoluteUrl(localizedPath(loc, `blog/${story.nextRead.slug}`)), "weekly-digest", "next-read") : null;
  const subject = story?.subject || t.subject(opts.jobs.length);
  const preheader = story?.preheader || t.preheader;
  const cvLead = story?.cvLead || t.cvLeadDefault;
  const promo = opts.promo ?? (opts.edition && isoWeek(opts.edition) % 2 === 1 ? "pro" : "cv");
  const proUrl = utm(`${absoluteUrl(localizedPath(loc, "pro"))}?src=newsletter`, "weekly-digest", "pro-card");
  const date = opts.edition ? new Intl.DateTimeFormat(loc, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(opts.edition) : "";
  const edition = [t.weekly, date].filter(Boolean).join(" · ");
  const listKicker = opts.byReach ? t.newKickerReach : t.newKicker;
  const prefsUrl = opts.askPrefs && opts.manageUrl ? utm(opts.manageUrl, "weekly-digest", "set-prefs") : null;

  const header = `<tr><td align="center" style="padding:0 24px 4px">${kicker(esc(edition), { align: "center", mb: 0 })}</td></tr>`;

  const storyRows = story
    ? hero(esc(story.kicker), esc(story.title))
      + body(
        p(esc(story.body), { mb: story.note || storyLinkUrl ? 14 : 0 })
          + (story.note ? p(esc(story.note), { size: 13, color: FINE, mb: storyLinkUrl ? 14 : 0 }) : "")
          + (storyLinkUrl && story.link ? p(link(storyLinkUrl, `${esc(story.link.label)} →`, { weight: 600 }), { mb: 0 }) : ""),
        "20px 40px 20px",
      )
    : "";

  const card = promo === "pro" ? { kicker: t.proKicker, lead: t.proLead, url: proUrl, cta: t.proCta } : { kicker: t.cvKicker, lead: cvLead, url: cvUrl, cta: t.cvCta };
  const cardRow = promo === "pro"
    ? darkPromo({ kicker: esc(card.kicker), leadHtml: esc(card.lead), href: card.url, ctaHtml: `${esc(card.cta)} →` })
    : softCard(kicker(esc(card.kicker), { color: ACCENT, align: "center", mb: 8 }) + heading(esc(card.lead), { align: "center", mb: 20 }) + pill(card.url, `${esc(card.cta)} →`), { inner: "30px 26px", align: "center" });

  const jobCards = opts.jobs
    .map((j, i) =>
      jobCard({
        href: jobUrl(j.slug, i + 1),
        titleHtml: esc(j.title),
        metaHtml: `${esc(j.company)}${j.where ? ` · ${esc(j.where)}` : ""}`,
        payHtml: j.pay ? esc(j.pay) : "",
        viewHtml: `${esc(t.viewRole)} →`,
      }),
    )
    .join("\n");

  const jobsHead = body(
    kicker(esc(listKicker), { mb: opts.alertSummary || prefsUrl ? 8 : 0 })
      + (opts.alertSummary ? p(`${esc(t.alertLabel)}: <strong style="color:${INK}">${esc(opts.alertSummary)}</strong>`, { size: 14, color: GREY, mb: prefsUrl ? 8 : 0 }) : "")
      + (prefsUrl ? p(link(prefsUrl, `${esc(t.setPrefs)} →`, { weight: 600 }), { size: 15, mb: 0 }) : ""),
    "28px 40px 8px",
  );

  const html = appleDoc({
    lang: loc,
    title: subject,
    preheader,
    rows: [
      header,
      storyRows,
      cardRow,
      jobsHead,
      jobCards,
      `<tr><td style="padding:20px 24px 8px">${pill(allUrl, esc(t.cta))}</td></tr>`,
      nextUrl && story?.nextRead ? softCard(p(`${esc(t.nextReadLabel)}: ${link(nextUrl, `${esc(story.nextRead.label)} →`, { weight: 600 })}`, { size: 15, mb: 0 }), { pad: "20px 24px 0" }) : "",
      footer([
        `${esc(t.payNote)} ${esc(t.referral)}`,
        `${esc(t.why)}<br>${opts.manageUrl ? `${footLink(opts.manageUrl, esc(t.manage))} · ` : ""}${footLink(opts.unsubscribeUrl, esc(t.unsubscribe))} · ${footLink(privacyUrl, esc(t.privacy))} · info@sojistudio.com`,
      ]),
    ],
  });

  const text = [
    ...(story ? [story.kicker.toUpperCase(), story.title, "", story.body, ...(story.note ? ["", story.note] : []), ...(storyLinkUrl && story.link ? ["", `${story.link.label}: ${storyLinkUrl}`] : []), ""] : []),
    `${t.cvKicker}: ${cvLead}`,
    `${t.cvCta}: ${cvUrl}`,
    "",
    listKicker,
    ...(opts.alertSummary ? [`${t.alertLabel}: ${opts.alertSummary}`] : []),
    ...(prefsUrl ? [`${t.setPrefs}: ${prefsUrl}`] : []),
    "",
    ...opts.jobs.map((j, i) => `- ${j.title} (${j.company})${j.pay ? ` — ${j.pay}` : ""}${j.where ? ` — ${j.where}` : ""}\n  ${jobUrl(j.slug, i + 1)}`),
    "",
    `${t.cta}: ${allUrl}`,
    ...(nextUrl && story?.nextRead ? ["", `${t.nextReadLabel}: ${story.nextRead.label}`, nextUrl] : []),
    "",
    t.payNote,
    t.referral,
    "",
    t.why,
    ...(opts.manageUrl ? [`${t.manage}: ${opts.manageUrl}`] : []),
    `${t.unsubscribe}: ${opts.unsubscribeUrl}`,
    `${t.privacy}: ${privacyUrl}`,
    "info@sojistudio.com",
  ].join("\n");

  return { subject, html, text };
}
