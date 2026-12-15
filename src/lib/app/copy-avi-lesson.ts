import type { AppLocale } from "@/lib/app/copy";
import type { ComboKey, LessonStep } from "@/lib/app/avi/lesson";

/** Avi fase 3 · candidatura-lição (EN/PT/ES). Avi's voice: short, warm, never guilt; the combo never scolds. */
export type AviLessonCopy = {
  bar: { label: string; step: string; names: Record<LessonStep, string>; say: Record<"cv" | "prepare" | "review", string> };
  ceremony: {
    title: string;
    say: Record<"top" | "good" | "start", string>;
    xp: string;
    combo: string;
    comboN: string;
    place: string;
    placeFirst: string;
    placeWeek: string;
    items: Record<ComboKey, string>;
    itemDone: string;
    itemTodo: string;
    next: string;
  };
};

export const AVI_LESSON_COPY: Record<AppLocale, AviLessonCopy> = {
  pt: {
    bar: {
      label: "Progresso da candidatura",
      step: "Passo {n} de 5 · {name}",
      names: { cv: "Escolher o CV", prepare: "Preparar", review: "Rever", send: "Enviar", confirm: "Confirmar" },
      say: {
        cv: "Escolhe o CV. Com o CV ligado, a candidatura conta mais.",
        prepare: "Estou a adaptar o teu CV a esta vaga. Demora uns minutos.",
        review: "Revê a mensagem e o CV. Depois é só abrir o anúncio.",
      },
    },
    ceremony: {
      title: "Candidatura feita!",
      say: {
        top: "Candidatura de qualidade, do princípio ao fim. Que orgulho!",
        good: "Boa candidatura! Cada uma destas aproxima-te da entrevista.",
        start: "Feito! Da próxima, liga o CV e abre o anúncio pela SOJI para valer ainda mais.",
      },
      xp: "XP ganho",
      combo: "Combo",
      comboN: "×{n}",
      place: "No caminho",
      placeFirst: "{n} de 5",
      placeWeek: "{done}/{goal} esta semana",
      items: { cv: "CV ligado", prepared: "CV adaptado ou mensagem", opened: "Anúncio aberto pela SOJI", confirmed: "Candidatura confirmada" },
      itemDone: "feito",
      itemTodo: "da próxima vez",
      next: "Continuar",
    },
  },
  en: {
    bar: {
      label: "Application progress",
      step: "Step {n} of 5 · {name}",
      names: { cv: "Choose the CV", prepare: "Prepare", review: "Review", send: "Send", confirm: "Confirm" },
      say: {
        cv: "Pick your CV. With a CV linked, the application counts more.",
        prepare: "I'm tailoring your CV to this job. It takes a few minutes.",
        review: "Review the message and the CV. Then just open the listing.",
      },
    },
    ceremony: {
      title: "Application done!",
      say: {
        top: "A quality application from start to finish. So proud!",
        good: "Good application! Each one like this brings you closer to the interview.",
        start: "Done! Next time, link your CV and open the listing from SOJI to make it count even more.",
      },
      xp: "XP earned",
      combo: "Combo",
      comboN: "×{n}",
      place: "On your path",
      placeFirst: "{n} of 5",
      placeWeek: "{done}/{goal} this week",
      items: { cv: "CV linked", prepared: "Tailored CV or message", opened: "Listing opened from SOJI", confirmed: "Application confirmed" },
      itemDone: "done",
      itemTodo: "next time",
      next: "Continue",
    },
  },
  es: {
    bar: {
      label: "Progreso de la candidatura",
      step: "Paso {n} de 5 · {name}",
      names: { cv: "Elegir el CV", prepare: "Preparar", review: "Revisar", send: "Enviar", confirm: "Confirmar" },
      say: {
        cv: "Elige el CV. Con el CV vinculado, la candidatura cuenta más.",
        prepare: "Estoy adaptando tu CV a esta oferta. Tarda unos minutos.",
        review: "Revisa el mensaje y el CV. Después solo abre el anuncio.",
      },
    },
    ceremony: {
      title: "¡Candidatura hecha!",
      say: {
        top: "Una candidatura de calidad de principio a fin. ¡Qué orgullo!",
        good: "¡Buena candidatura! Cada una así te acerca a la entrevista.",
        start: "¡Hecho! La próxima vez, vincula el CV y abre el anuncio desde SOJI para que cuente aún más.",
      },
      xp: "XP ganado",
      combo: "Combo",
      comboN: "×{n}",
      place: "En tu camino",
      placeFirst: "{n} de 5",
      placeWeek: "{done}/{goal} esta semana",
      items: { cv: "CV vinculado", prepared: "CV adaptado o mensaje", opened: "Anuncio abierto desde SOJI", confirmed: "Candidatura confirmada" },
      itemDone: "hecho",
      itemTodo: "la próxima vez",
      next: "Continuar",
    },
  },
};
