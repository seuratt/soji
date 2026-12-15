import type { AppLocale } from "@/lib/app/copy";

/**
 * Avi fase 5 · Avi's voice outside the App (EN/PT/ES): the streak reminder (bell + push), the pre-ask for notifications, and
 * one opening line for each e-mail Pedro chose (Onda C, 7-day reminder, job alerts). First person, "tu", warm, never guilt,
 * never a promise of a job. The e-mails stay signed as they are; Avi only opens them.
 */
export type AviVoiceCopy = {
  reminder: { title: string; lines: string[]; back: { title: string; body: string } };
  ask: { say: string; yes: string; no: string; done: string; denied: string; failed: string; settingsTitle: string; settingsOn: string; settingsOff: string; turnOff: string };
  mail: { act: string; followup: string; renew: string; checkout: string; reminder7: string; alerts: string; alt: string };
};

export const AVI_VOICE_COPY: Record<AppLocale, AviVoiceCopy> = {
  pt: {
    reminder: {
      title: "O Avi tem uma missão para ti",
      lines: [
        "Dois minutos chegam: guarda uma vaga ou faz a lição do dia.",
        "Uma candidatura de qualidade vale mais do que dez à pressa. Vamos a uma?",
        "Ontem fizeste progresso. Hoje continuamos?",
        "Tenho vagas novas à tua espera. Espreitamos juntos?",
        "Um seguimento curto pode ser o que falta. Eu ajudo-te a escrevê-lo.",
        "Pequenos passos todos os dias. Já sabes onde me encontrar.",
        "Faz parte, há dias mais lentos. Um passo pequeno já conta.",
      ],
      back: { title: "Bem-vindo de volta!", body: "A tua pausa acabou. Quando quiseres, recomeçamos com calma." },
    },
    ask: {
      say: "Queres que te lembre das tuas missões? Uma vez por dia no máximo, à hora que escolheste, e nunca à noite.",
      yes: "Sim, lembra-me",
      no: "Agora não",
      done: "Combinado! Vou lembrar-te uma vez por dia.",
      denied: "As notificações estão bloqueadas neste browser. Podes ligá-las nas definições do browser.",
      failed: "Não deu para ligar as notificações. Tenta outra vez mais tarde.",
      settingsTitle: "Notificações no telemóvel",
      settingsOn: "Ligadas neste dispositivo",
      settingsOff: "Desligadas neste dispositivo",
      turnOff: "Desligar neste dispositivo",
    },
    mail: {
      act: "Olá, sou o Avi! Guardei um passo simples para começares.",
      followup: "Sou o Avi. Passaram uns dias: vamos ver como estão as tuas candidaturas?",
      renew: "Sou o Avi. Antes da renovação, aqui fica o resumo do que fizemos juntos.",
      checkout: "Sou o Avi. Ficou um passo a meio, sem pressa.",
      reminder7: "Sou o Avi. Uma resposta pode estar a um seguimento de distância.",
      alerts: "Sou o Avi. Encontrei vagas novas que combinam contigo.",
      alt: "Avi, a mascote da SOJI",
    },
  },
  en: {
    reminder: {
      title: "Avi has a mission for you",
      lines: [
        "Two minutes is enough: save a job or do today's lesson.",
        "One quality application beats ten rushed ones. Shall we do one?",
        "You made progress yesterday. Shall we keep going today?",
        "I've got new jobs waiting for you. Want to take a look together?",
        "A short follow-up might be what's missing. I'll help you write it.",
        "Small steps every day. You know where to find me.",
        "Slow days happen. A small step still counts.",
      ],
      back: { title: "Welcome back!", body: "Your break is over. Whenever you're ready, we'll start again gently." },
    },
    ask: {
      say: "Want me to remind you of your missions? Once a day at most, at the time you chose, and never at night.",
      yes: "Yes, remind me",
      no: "Not now",
      done: "Deal! I'll remind you once a day.",
      denied: "Notifications are blocked in this browser. You can turn them on in the browser settings.",
      failed: "Couldn't turn notifications on. Please try again later.",
      settingsTitle: "Phone notifications",
      settingsOn: "On for this device",
      settingsOff: "Off for this device",
      turnOff: "Turn off for this device",
    },
    mail: {
      act: "Hi, I'm Avi! I saved one simple step for you to start with.",
      followup: "Avi here. It's been a few days: shall we check on your applications?",
      renew: "Avi here. Before the renewal, here's what we've done together.",
      checkout: "Avi here. One step was left halfway, no rush.",
      reminder7: "Avi here. A reply might be one follow-up away.",
      alerts: "Avi here. I found new jobs that match you.",
      alt: "Avi, the SOJI mascot",
    },
  },
  es: {
    reminder: {
      title: "Avi tiene una misión para ti",
      lines: [
        "Dos minutos bastan: guarda una oferta o haz la lección del día.",
        "Una candidatura de calidad vale más que diez con prisa. ¿Vamos a por una?",
        "Ayer avanzaste. ¿Seguimos hoy?",
        "Tengo ofertas nuevas esperándote. ¿Las miramos juntos?",
        "Un seguimiento corto puede ser lo que falta. Te ayudo a escribirlo.",
        "Pequeños pasos cada día. Ya sabes dónde encontrarme.",
        "Hay días más lentos. Un paso pequeño también cuenta.",
      ],
      back: { title: "¡Bienvenido de nuevo!", body: "Tu pausa terminó. Cuando quieras, empezamos con calma." },
    },
    ask: {
      say: "¿Quieres que te recuerde tus misiones? Como mucho una vez al día, a la hora que elegiste, y nunca de noche.",
      yes: "Sí, recuérdamelo",
      no: "Ahora no",
      done: "¡Hecho! Te lo recordaré una vez al día.",
      denied: "Las notificaciones están bloqueadas en este navegador. Puedes activarlas en sus ajustes.",
      failed: "No se pudieron activar las notificaciones. Inténtalo más tarde.",
      settingsTitle: "Notificaciones en el móvil",
      settingsOn: "Activadas en este dispositivo",
      settingsOff: "Desactivadas en este dispositivo",
      turnOff: "Desactivar en este dispositivo",
    },
    mail: {
      act: "¡Hola, soy Avi! Te guardé un paso sencillo para empezar.",
      followup: "Soy Avi. Han pasado unos días: ¿vemos cómo van tus candidaturas?",
      renew: "Soy Avi. Antes de la renovación, aquí tienes lo que hicimos juntos.",
      checkout: "Soy Avi. Quedó un paso a medias, sin prisa.",
      reminder7: "Soy Avi. Una respuesta puede estar a un seguimiento de distancia.",
      alerts: "Soy Avi. Encontré ofertas nuevas que encajan contigo.",
      alt: "Avi, la mascota de SOJI",
    },
  },
};
