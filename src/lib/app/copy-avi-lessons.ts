import type { AppLocale } from "@/lib/app/copy";

/** Avi fase 4 · micro-lesson player (EN/PT/ES). Avi's voice: short, warm; a wrong answer is "quase", never a failure. */
export type AviLessonsCopy = {
  docTitle: string;
  minutes: string;
  start: string;
  exit: string;
  bar: string;
  step: string;
  pickOne: string;
  pickOrder: string;
  clear: string;
  check: string;
  next: string;
  right: string;
  wrong: string;
  answerWas: string;
  again: string;
  end: { title: string; say: string; sayTop: string; xp: string; xpToday: string; accuracy: string; exercises: string; back: string; saving: string; failed: string };
};

export const AVI_LESSONS_COPY: Record<AppLocale, AviLessonsCopy> = {
  pt: {
    docTitle: "Lição",
    minutes: "4 exercícios · 2 minutos",
    start: "Começar",
    exit: "Sair da lição",
    bar: "Progresso da lição",
    step: "Exercício {n} de {total}",
    pickOne: "Escolhe uma resposta.",
    pickOrder: "Toca nos cartões pela ordem certa.",
    clear: "Limpar",
    check: "Verificar",
    next: "Continuar",
    right: "Certo!",
    wrong: "Quase.",
    answerWas: "Resposta certa:",
    again: "Este volta no fim, para fixares.",
    end: {
      title: "Lição feita!",
      say: "Boa! Isto já te ajuda na próxima entrevista.",
      sayTop: "Tudo certo à primeira. Estás pronto para essa pergunta!",
      xp: "XP ganho",
      xpToday: "XP de hoje já ganho",
      accuracy: "À primeira",
      exercises: "Exercícios",
      back: "Voltar ao caminho",
      saving: "A guardar…",
      failed: "Não deu para guardar. Tenta outra vez.",
    },
  },
  en: {
    docTitle: "Lesson",
    minutes: "4 exercises · 2 minutes",
    start: "Start",
    exit: "Leave the lesson",
    bar: "Lesson progress",
    step: "Exercise {n} of {total}",
    pickOne: "Pick one answer.",
    pickOrder: "Tap the cards in the right order.",
    clear: "Clear",
    check: "Check",
    next: "Continue",
    right: "Right!",
    wrong: "Almost.",
    answerWas: "Right answer:",
    again: "This one comes back at the end, so it sticks.",
    end: {
      title: "Lesson done!",
      say: "Nice! This already helps in your next interview.",
      sayTop: "All right first time. You're ready for that question!",
      xp: "XP earned",
      xpToday: "Today's XP already earned",
      accuracy: "First try",
      exercises: "Exercises",
      back: "Back to the path",
      saving: "Saving…",
      failed: "Couldn't save. Try again.",
    },
  },
  es: {
    docTitle: "Lección",
    minutes: "4 ejercicios · 2 minutos",
    start: "Empezar",
    exit: "Salir de la lección",
    bar: "Progreso de la lección",
    step: "Ejercicio {n} de {total}",
    pickOne: "Elige una respuesta.",
    pickOrder: "Toca las tarjetas en el orden correcto.",
    clear: "Borrar",
    check: "Comprobar",
    next: "Continuar",
    right: "¡Correcto!",
    wrong: "Casi.",
    answerWas: "Respuesta correcta:",
    again: "Este vuelve al final, para que se te quede.",
    end: {
      title: "¡Lección hecha!",
      say: "¡Bien! Esto ya te ayuda en la próxima entrevista.",
      sayTop: "Todo bien a la primera. ¡Estás listo para esa pregunta!",
      xp: "XP ganado",
      xpToday: "XP de hoy ya ganado",
      accuracy: "A la primera",
      exercises: "Ejercicios",
      back: "Volver al camino",
      saving: "Guardando…",
      failed: "No se pudo guardar. Inténtalo de nuevo.",
    },
  },
};
