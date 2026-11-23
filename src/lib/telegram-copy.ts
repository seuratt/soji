/** Telegram bot and alerts-page copy (spec 2026-11-18 §2). Bot messages use Telegram HTML; {n} and {url} are filled in. */
type C = {
  linked: string;
  stopped: string;
  badCode: string;
  notLinked: string;
  help: string;
  header: string;
  manage: string;
  stopHint: string;
  card: { title: string; body: string; connect: string; linked: string; unlink: string; steps: string };
};

export const TELEGRAM_COPY: Record<"en" | "pt" | "es" | "fr" | "de" | "it" | "hi", C> = {
  en: {
    linked: "Done. You will get the new SOJI jobs that match your alerts here, once a day.",
    stopped: "Telegram alerts are off. Your e-mail alerts are not affected.",
    badCode: "This link has expired or was already used. Open your alerts page on SOJI and press “Connect Telegram” again.",
    notLinked: "To get job alerts here, open your alerts page on SOJI and press “Connect Telegram”.",
    help: "You get the new jobs that match your alerts once a day. Send /stop to turn this off.",
    header: "{n} new jobs for you on SOJI",
    manage: "Change your filters: {url}",
    stopHint: "Send /stop to turn off Telegram alerts.",
    card: { title: "Get alerts on Telegram", body: "The new jobs that match these filters, once a day, in a Telegram chat with the SOJI bot.", connect: "Connect Telegram", linked: "Telegram is connected.", unlink: "Turn off Telegram alerts", steps: "Open the link, press Start in Telegram and you are done." },
  },
  pt: {
    linked: "Feito. Vais receber aqui, uma vez por dia, as vagas novas da SOJI que servem aos teus alertas.",
    stopped: "Os alertas no Telegram estão desligados. Os alertas por email continuam iguais.",
    badCode: "Este link expirou ou já foi usado. Abre a página dos teus alertas na SOJI e carrega outra vez em “Ligar ao Telegram”.",
    notLinked: "Para receberes alertas aqui, abre a página dos teus alertas na SOJI e carrega em “Ligar ao Telegram”.",
    help: "Recebes uma vez por dia as vagas novas que servem aos teus alertas. Envia /stop para desligar.",
    header: "{n} vagas novas para ti na SOJI",
    manage: "Muda os teus filtros: {url}",
    stopHint: "Envia /stop para desligar os alertas no Telegram.",
    card: { title: "Receber alertas no Telegram", body: "As vagas novas que servem a estes filtros, uma vez por dia, numa conversa de Telegram com o bot da SOJI.", connect: "Ligar ao Telegram", linked: "O Telegram está ligado.", unlink: "Desligar alertas no Telegram", steps: "Abre o link, carrega em Iniciar no Telegram e está feito." },
  },
  es: {
    linked: "Listo. Recibirás aquí, una vez al día, las ofertas nuevas de SOJI que encajan con tus alertas.",
    stopped: "Las alertas de Telegram están desactivadas. Tus alertas por correo siguen igual.",
    badCode: "Este enlace ha caducado o ya se usó. Abre tu página de alertas en SOJI y pulsa otra vez “Conectar Telegram”.",
    notLinked: "Para recibir alertas aquí, abre tu página de alertas en SOJI y pulsa “Conectar Telegram”.",
    help: "Recibes una vez al día las ofertas nuevas que encajan con tus alertas. Envía /stop para desactivarlo.",
    header: "{n} ofertas nuevas para ti en SOJI",
    manage: "Cambia tus filtros: {url}",
    stopHint: "Envía /stop para desactivar las alertas de Telegram.",
    card: { title: "Recibir alertas en Telegram", body: "Las ofertas nuevas que encajan con estos filtros, una vez al día, en un chat de Telegram con el bot de SOJI.", connect: "Conectar Telegram", linked: "Telegram está conectado.", unlink: "Desactivar alertas de Telegram", steps: "Abre el enlace, pulsa Iniciar en Telegram y listo." },
  },
  fr: {
    linked: "C’est fait. Vous recevrez ici, une fois par jour, les nouvelles offres SOJI qui correspondent à vos alertes.",
    stopped: "Les alertes Telegram sont désactivées. Vos alertes par e-mail ne changent pas.",
    badCode: "Ce lien a expiré ou a déjà servi. Ouvrez votre page d’alertes sur SOJI et cliquez à nouveau sur « Connecter Telegram ».",
    notLinked: "Pour recevoir les alertes ici, ouvrez votre page d’alertes sur SOJI et cliquez sur « Connecter Telegram ».",
    help: "Vous recevez une fois par jour les nouvelles offres qui correspondent à vos alertes. Envoyez /stop pour arrêter.",
    header: "{n} nouvelles offres pour vous sur SOJI",
    manage: "Modifier vos filtres : {url}",
    stopHint: "Envoyez /stop pour désactiver les alertes Telegram.",
    card: { title: "Recevoir les alertes sur Telegram", body: "Les nouvelles offres qui correspondent à ces filtres, une fois par jour, dans une conversation Telegram avec le bot SOJI.", connect: "Connecter Telegram", linked: "Telegram est connecté.", unlink: "Désactiver les alertes Telegram", steps: "Ouvrez le lien, appuyez sur Démarrer dans Telegram et c’est fait." },
  },
  de: {
    linked: "Erledigt. Sie bekommen hier einmal am Tag die neuen SOJI-Jobs, die zu Ihren Alerts passen.",
    stopped: "Telegram-Alerts sind aus. Ihre E-Mail-Alerts bleiben unverändert.",
    badCode: "Dieser Link ist abgelaufen oder wurde schon benutzt. Öffnen Sie Ihre Alert-Seite bei SOJI und klicken Sie erneut auf „Telegram verbinden“.",
    notLinked: "Um hier Alerts zu bekommen, öffnen Sie Ihre Alert-Seite bei SOJI und klicken Sie auf „Telegram verbinden“.",
    help: "Sie bekommen einmal am Tag die neuen Jobs, die zu Ihren Alerts passen. Senden Sie /stop zum Abschalten.",
    header: "{n} neue Jobs für Sie auf SOJI",
    manage: "Filter ändern: {url}",
    stopHint: "Senden Sie /stop, um Telegram-Alerts abzuschalten.",
    card: { title: "Alerts auf Telegram erhalten", body: "Die neuen Jobs, die zu diesen Filtern passen, einmal am Tag in einem Telegram-Chat mit dem SOJI-Bot.", connect: "Telegram verbinden", linked: "Telegram ist verbunden.", unlink: "Telegram-Alerts abschalten", steps: "Link öffnen, in Telegram auf Starten tippen, fertig." },
  },
  it: {
    linked: "Fatto. Riceverai qui, una volta al giorno, le nuove offerte SOJI in linea con i tuoi avvisi.",
    stopped: "Gli avvisi su Telegram sono disattivati. Gli avvisi via email restano uguali.",
    badCode: "Questo link è scaduto o è già stato usato. Apri la pagina dei tuoi avvisi su SOJI e premi di nuovo “Collega Telegram”.",
    notLinked: "Per ricevere gli avvisi qui, apri la pagina dei tuoi avvisi su SOJI e premi “Collega Telegram”.",
    help: "Ricevi una volta al giorno le nuove offerte in linea con i tuoi avvisi. Invia /stop per disattivare.",
    header: "{n} nuove offerte per te su SOJI",
    manage: "Cambia i filtri: {url}",
    stopHint: "Invia /stop per disattivare gli avvisi su Telegram.",
    card: { title: "Ricevi gli avvisi su Telegram", body: "Le nuove offerte in linea con questi filtri, una volta al giorno, in una chat Telegram con il bot di SOJI.", connect: "Collega Telegram", linked: "Telegram è collegato.", unlink: "Disattiva gli avvisi su Telegram", steps: "Apri il link, premi Avvia su Telegram ed è fatto." },
  },
  hi: {
    linked: "हो गया। आपको यहाँ दिन में एक बार आपके अलर्ट से मेल खाने वाली नई SOJI जॉब्स मिलेंगी।",
    stopped: "Telegram अलर्ट बंद हैं। आपके ईमेल अलर्ट पहले जैसे हैं।",
    badCode: "यह लिंक एक्सपायर हो गया है या पहले इस्तेमाल हो चुका है। SOJI पर अपना अलर्ट पेज खोलें और फिर से “Telegram जोड़ें” दबाएँ।",
    notLinked: "यहाँ अलर्ट पाने के लिए SOJI पर अपना अलर्ट पेज खोलें और “Telegram जोड़ें” दबाएँ।",
    help: "आपको दिन में एक बार आपके अलर्ट से मेल खाने वाली नई जॉब्स मिलती हैं। बंद करने के लिए /stop भेजें।",
    header: "SOJI पर आपके लिए {n} नई जॉब्स",
    manage: "अपने फ़िल्टर बदलें: {url}",
    stopHint: "Telegram अलर्ट बंद करने के लिए /stop भेजें।",
    card: { title: "Telegram पर अलर्ट पाएँ", body: "इन फ़िल्टर से मेल खाने वाली नई जॉब्स, दिन में एक बार, SOJI बॉट के साथ Telegram चैट में।", connect: "Telegram जोड़ें", linked: "Telegram जुड़ा हुआ है।", unlink: "Telegram अलर्ट बंद करें", steps: "लिंक खोलें, Telegram में Start दबाएँ, बस।" },
  },
};

export const telegramLocale = (l?: string | null): keyof typeof TELEGRAM_COPY => (l && l in TELEGRAM_COPY ? (l as keyof typeof TELEGRAM_COPY) : "en");
