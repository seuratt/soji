/** Email texts per language. Placeholders: {n} first name, {t} job title, {p} platform, {where} places. */
export type EmailTemplates = {
  hi: string;
  confSubjectOne: string;
  confSubjectMany: string;
  thanksOne: string;
  thanksMany: string;
  askOne: string;
  askMany: string;
  apply: string;
  done: string;
  doneOne: string;
  note: string;
  alreadyDone: string;
  questions: string;
  regards: string;
  remSubjectOneFirst: string;
  remSubjectOneLast: string;
  remSubjectManyFirst: string;
  remSubjectManyLast: string;
  remOne: string;
  remMany: string;
  cont: string;
  footer: string;
  /** A short line inviting the reader to the free CV check, and its link text. */
  cvLine: string;
  cvCta: string;
  stop: string;
};

export const EMAIL_TEMPLATES: Record<string, EmailTemplates> = {
  "en": {
    "hi": "Hi {n},",
    "confSubjectOne": "Next step for your {t} application",
    "confSubjectMany": "Next step for your applications",
    "thanksOne": "Thanks for applying to {t} through SOJI.",
    "thanksMany": "Thanks for applying to the following roles through SOJI:",
    "askOne": "To move forward, please complete your application directly on {p} using the button below — this is the final step to be considered:",
    "askMany": "To move forward, please complete your applications directly on {p} using the links below — this is the final step to be considered:",
    "apply": "Apply on {p}",
    "done": "I've completed my application",
    "doneOne": "I've completed this one",
    "note": "Note: this role is only open to candidates in {where}.",
    "alreadyDone": "Already finished?",
    "questions": "If you have any questions in the meantime, feel free to reply to this email.",
    "regards": "Regards,",
    "remSubjectOneFirst": "Reminder: finish your {t} application",
    "remSubjectOneLast": "Last reminder: finish your {t} application",
    "remSubjectManyFirst": "Reminder: finish your applications",
    "remSubjectManyLast": "Last reminder: finish your applications",
    "remOne": "A quick reminder: your application to {t} is not finished yet on {p}. It only takes a few minutes:",
    "remMany": "A quick reminder: these applications are not finished yet. It only takes a few minutes:",
    "cont": "Continue on {p}",
    "footer": "You are receiving this email because you applied through SOJI. We may send up to two reminders about unfinished applications.",
    "cvLine": "Is your CV ready for applications? Check it for free:",
    "cvCta": "Check my CV",
    "stop": "Stop reminders"
  },
  "pt": {
    "hi": "Olá {n},",
    "confSubjectOne": "Próximo passo da tua candidatura a {t}",
    "confSubjectMany": "Próximo passo das tuas candidaturas",
    "thanksOne": "Obrigado por te candidatares a {t} através da SOJI.",
    "thanksMany": "Obrigado por te candidatares às seguintes vagas através da SOJI:",
    "askOne": "Para avançares, completa a candidatura diretamente na {p} através do botão abaixo — é o último passo para seres considerado:",
    "askMany": "Para avançares, completa as candidaturas diretamente na {p} através das ligações abaixo — é o último passo para seres considerado:",
    "apply": "Candidatar na {p}",
    "done": "Já completei a candidatura",
    "doneOne": "Já completei esta",
    "note": "Nota: esta vaga só está aberta a candidatos em {where}.",
    "alreadyDone": "Já terminaste?",
    "questions": "Se tiveres alguma dúvida, responde a este email.",
    "regards": "Cumprimentos,",
    "remSubjectOneFirst": "Lembrete: termina a tua candidatura a {t}",
    "remSubjectOneLast": "Último lembrete: termina a tua candidatura a {t}",
    "remSubjectManyFirst": "Lembrete: termina as tuas candidaturas",
    "remSubjectManyLast": "Último lembrete: termina as tuas candidaturas",
    "remOne": "Um lembrete rápido: a tua candidatura a {t} ainda não está concluída na {p}. Demora só alguns minutos:",
    "remMany": "Um lembrete rápido: estas candidaturas ainda não estão concluídas. Demora só alguns minutos:",
    "cont": "Continuar na {p}",
    "footer": "Recebes este email porque te candidataste através da SOJI. Podemos enviar até dois lembretes sobre candidaturas por concluir.",
    "cvLine": "O teu CV está pronto para candidaturas? Verifica-o grátis:",
    "cvCta": "Verificar o meu CV",
    "stop": "Deixar de receber lembretes"
  },
  "es": {
    "hi": "Hola {n},",
    "confSubjectOne": "Siguiente paso de tu postulación a {t}",
    "confSubjectMany": "Siguiente paso de tus postulaciones",
    "thanksOne": "Gracias por postularte a {t} a través de SOJI.",
    "thanksMany": "Gracias por postularte a las siguientes ofertas a través de SOJI:",
    "askOne": "Para avanzar, completa tu postulación directamente en {p} con el botón de abajo — es el último paso para ser considerado:",
    "askMany": "Para avanzar, completa tus postulaciones directamente en {p} con los enlaces de abajo — es el último paso para ser considerado:",
    "apply": "Postular en {p}",
    "done": "Ya completé mi postulación",
    "doneOne": "Ya completé esta",
    "note": "Nota: esta oferta solo está abierta a candidatos en {where}.",
    "alreadyDone": "¿Ya terminaste?",
    "questions": "Si tienes alguna duda, responde a este correo.",
    "regards": "Saludos,",
    "remSubjectOneFirst": "Recordatorio: termina tu postulación a {t}",
    "remSubjectOneLast": "Último recordatorio: termina tu postulación a {t}",
    "remSubjectManyFirst": "Recordatorio: termina tus postulaciones",
    "remSubjectManyLast": "Último recordatorio: termina tus postulaciones",
    "remOne": "Un recordatorio rápido: tu postulación a {t} aún no está terminada en {p}. Solo lleva unos minutos:",
    "remMany": "Un recordatorio rápido: estas postulaciones aún no están terminadas. Solo lleva unos minutos:",
    "cont": "Continuar en {p}",
    "footer": "Recibes este correo porque te postulaste a través de SOJI. Podemos enviar hasta dos recordatorios sobre postulaciones sin terminar.",
    "cvLine": "¿Tu CV está listo para tus candidaturas? Revísalo gratis:",
    "cvCta": "Revisar mi CV",
    "stop": "Dejar de recibir recordatorios"
  },
  "fr": {
    "hi": "Bonjour {n},",
    "confSubjectOne": "Prochaine étape pour votre candidature {t}",
    "confSubjectMany": "Prochaine étape pour vos candidatures",
    "thanksOne": "Merci d'avoir postulé à {t} via SOJI.",
    "thanksMany": "Merci d'avoir postulé aux postes suivants via SOJI :",
    "askOne": "Pour poursuivre, veuillez finaliser votre candidature directement sur {p} à l'aide du bouton ci-dessous — c'est l'ultime étape pour être pris en considération :",
    "askMany": "Pour poursuivre, veuillez finaliser vos candidatures directement sur {p} à l'aide des liens ci-dessous — c'est l'ultime étape pour être pris en considération :",
    "apply": "Postuler sur {p}",
    "done": "J'ai terminé ma candidature",
    "doneOne": "J'ai terminé celle-ci",
    "note": "Remarque : ce poste n'est ouvert qu'aux candidats résidant en {where}.",
    "alreadyDone": "Déjà terminé ?",
    "questions": "Si vous avez des questions d'ici là, n'hésitez pas à répondre à cet e-mail.",
    "regards": "Cordialement,",
    "remSubjectOneFirst": "Rappel : finalisez votre candidature {t}",
    "remSubjectOneLast": "Dernier rappel : finalisez votre candidature {t}",
    "remSubjectManyFirst": "Rappel : finalisez vos candidatures",
    "remSubjectManyLast": "Dernier rappel : finalisez vos candidatures",
    "remOne": "Un petit rappel : votre candidature à {t} n'est pas encore terminée sur {p}. Cela ne prend que quelques minutes :",
    "remMany": "Un petit rappel : ces candidatures ne sont pas encore terminées. Cela ne prend que quelques minutes :",
    "cont": "Continuer sur {p}",
    "footer": "Vous recevez cet e-mail parce que vous avez postulé via SOJI. Nous pouvons vous envoyer jusqu'à deux rappels concernant les candidatures non terminées.",
    "cvLine": "Votre CV est-il prêt pour vos candidatures ? Vérifiez-le gratuitement :",
    "cvCta": "Vérifier mon CV",
    "stop": "Arrêter les rappels"
  },
  "de": {
    "hi": "Guten Tag {n},",
    "confSubjectOne": "Nächster Schritt für Ihre Bewerbung als {t}",
    "confSubjectMany": "Nächster Schritt für Ihre Bewerbungen",
    "thanksOne": "Vielen Dank für Ihre Bewerbung auf {t} über SOJI.",
    "thanksMany": "Vielen Dank für Ihre Bewerbung auf die folgenden Rollen über SOJI:",
    "askOne": "Um fortzufahren, schließen Sie Ihre Bewerbung bitte direkt bei {p} über die Schaltfläche unten ab – dies ist der letzte Schritt, damit Sie berücksichtigt werden:",
    "askMany": "Um fortzufahren, schließen Sie Ihre Bewerbungen bitte direkt bei {p} über die Links unten ab – dies ist der letzte Schritt, damit Sie berücksichtigt werden:",
    "apply": "Bei {p} bewerben",
    "done": "Ich habe meine Bewerbung abgeschlossen",
    "doneOne": "Diese habe ich abgeschlossen",
    "note": "Hinweis: Diese Rolle steht nur Kandidaten in folgenden Ländern offen: {where}.",
    "alreadyDone": "Bereits abgeschlossen?",
    "questions": "Wenn Sie in der Zwischenzeit Fragen haben, antworten Sie gerne auf diese E-Mail.",
    "regards": "Mit freundlichen Grüßen",
    "remSubjectOneFirst": "Erinnerung: Schließen Sie Ihre Bewerbung als {t} ab",
    "remSubjectOneLast": "Letzte Erinnerung: Schließen Sie Ihre Bewerbung als {t} ab",
    "remSubjectManyFirst": "Erinnerung: Schließen Sie Ihre Bewerbungen ab",
    "remSubjectManyLast": "Letzte Erinnerung: Schließen Sie Ihre Bewerbungen ab",
    "remOne": "Eine kurze Erinnerung: Ihre Bewerbung auf {t} ist bei {p} noch nicht abgeschlossen. Es dauert nur wenige Minuten:",
    "remMany": "Eine kurze Erinnerung: Diese Bewerbungen sind noch nicht abgeschlossen. Es dauert nur wenige Minuten:",
    "cont": "Bei {p} fortfahren",
    "footer": "Sie erhalten diese E-Mail, weil Sie sich über SOJI beworben haben. Wir können Ihnen bis zu zwei Erinnerungen zu unvollständigen Bewerbungen senden.",
    "cvLine": "Ist Ihr Lebenslauf bereit für Bewerbungen? Prüfen Sie ihn kostenlos:",
    "cvCta": "Meinen CV prüfen",
    "stop": "Erinnerungen beenden"
  },
  "it": {
    "hi": "Ciao {n},",
    "confSubjectOne": "Il prossimo passo per la tua candidatura a {t}",
    "confSubjectMany": "Il prossimo passo per le tue candidature",
    "thanksOne": "Grazie per esserti candidato a {t} tramite SOJI.",
    "thanksMany": "Grazie per esserti candidato ai seguenti ruoli tramite SOJI:",
    "askOne": "Per andare avanti, completa la candidatura direttamente su {p} con il pulsante qui sotto: è l'ultimo passaggio per essere preso in considerazione:",
    "askMany": "Per andare avanti, completa le candidature direttamente su {p} con i link qui sotto: è l'ultimo passaggio per essere preso in considerazione:",
    "apply": "Candidati su {p}",
    "done": "Ho completato la mia candidatura",
    "doneOne": "Ho completato questa",
    "note": "Nota: questo ruolo è aperto solo a candidati in {where}.",
    "alreadyDone": "Hai già finito?",
    "questions": "Se nel frattempo hai domande, rispondi pure a questa email.",
    "regards": "Un saluto,",
    "remSubjectOneFirst": "Promemoria: completa la tua candidatura a {t}",
    "remSubjectOneLast": "Ultimo promemoria: completa la tua candidatura a {t}",
    "remSubjectManyFirst": "Promemoria: completa le tue candidature",
    "remSubjectManyLast": "Ultimo promemoria: completa le tue candidature",
    "remOne": "Un breve promemoria: la tua candidatura a {t} non è ancora completata su {p}. Bastano pochi minuti:",
    "remMany": "Un breve promemoria: queste candidature non sono ancora completate. Bastano pochi minuti:",
    "cont": "Continua su {p}",
    "footer": "Ricevi questa email perché ti sei candidato tramite SOJI. Potremmo inviarti fino a due promemoria sulle candidature non completate.",
    "cvLine": "Il tuo CV è pronto per le candidature? Verificalo gratis:",
    "cvCta": "Verifica il mio CV",
    "stop": "Interrompi i promemoria"
  },
  "hi": {
    "hi": "नमस्ते {n},",
    "confSubjectOne": "आपके {t} आवेदन का अगला चरण",
    "confSubjectMany": "आपके आवेदनों का अगला चरण",
    "thanksOne": "SOJI के ज़रिए {t} के लिए आवेदन करने के लिए धन्यवाद।",
    "thanksMany": "SOJI के ज़रिए इन भूमिकाओं के लिए आवेदन करने के लिए धन्यवाद:",
    "askOne": "आगे बढ़ने के लिए, कृपया नीचे दिए गए बटन से अपना आवेदन सीधे {p} पर पूरा करें — विचार किए जाने के लिए यह अंतिम चरण है:",
    "askMany": "आगे बढ़ने के लिए, कृपया नीचे दिए गए लिंक से अपने आवेदन सीधे {p} पर पूरे करें — विचार किए जाने के लिए यह अंतिम चरण है:",
    "apply": "{p} पर आवेदन करें",
    "done": "मैंने अपना आवेदन पूरा कर लिया है",
    "doneOne": "मैंने यह वाला पूरा कर लिया है",
    "note": "नोट: यह भूमिका केवल {where} के उम्मीदवारों के लिए खुली है।",
    "alreadyDone": "पहले ही पूरा कर चुके हैं?",
    "questions": "इस बीच कोई प्रश्न हो, तो बेझिझक इस ईमेल का उत्तर दें।",
    "regards": "सादर,",
    "remSubjectOneFirst": "रिमाइंडर: अपना {t} आवेदन पूरा करें",
    "remSubjectOneLast": "अंतिम रिमाइंडर: अपना {t} आवेदन पूरा करें",
    "remSubjectManyFirst": "रिमाइंडर: अपने आवेदन पूरे करें",
    "remSubjectManyLast": "अंतिम रिमाइंडर: अपने आवेदन पूरे करें",
    "remOne": "एक छोटा-सा रिमाइंडर: {t} के लिए आपका आवेदन {p} पर अभी अधूरा है। इसमें बस कुछ ही मिनट लगते हैं:",
    "remMany": "एक छोटा-सा रिमाइंडर: ये आवेदन अभी अधूरे हैं। इनमें बस कुछ ही मिनट लगते हैं:",
    "cont": "{p} पर जारी रखें",
    "footer": "आपको यह ईमेल इसलिए मिल रहा है क्योंकि आपने SOJI के ज़रिए आवेदन किया था। हम अधूरे आवेदनों के बारे में अधिकतम दो रिमाइंडर भेज सकते हैं।",
    "cvLine": "क्या आपका सीवी आवेदनों के लिए तैयार है? इसे मुफ़्त जाँचें:",
    "cvCta": "मेरा सीवी जाँचें",
    "stop": "रिमाइंडर बंद करें"
  }
};
