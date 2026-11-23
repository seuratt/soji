import type { AppLocale } from "./copy";

/** Onboarding copy (APP-060). Parity tested in copy.test.ts. */
type C = {
  stepOf: string;
  steps: [string, string, string, string, string];
  back: string;
  next: string;
  skip: string;
  finish: string;
  s1: { title: string; body: string; choose: string; reading: string; noCv: string; privacy: string };
  s2: { title: string; body: string; roles: string; skills: string; languages: string; nothing: string; save: string };
  s3: { title: string; body: string };
  s4: { title: string; body: string };
  s5: { title: string; body: string; none: string; score: string; open: string; next: string };
  locked: { title: string; body: string; aiNote: string; cta: string; later: string };
};

export const ONBOARDING_COPY: Record<AppLocale, C> = {
  en: {
    stepOf: "Step {n} of 5",
    steps: ["Your CV", "Check your data", "What you are looking for", "Where you can work", "First matches"],
    back: "Back",
    next: "Continue",
    skip: "Skip for now",
    finish: "Go to SOJI",
    s1: { title: "Start with your CV", body: "PDF or Word, up to 5 MB. We read it to fill in your profile; you check everything in the next step.", choose: "Read my CV", reading: "Reading your CV…", noCv: "I will fill it in by hand (3 minutes)", privacy: "Your CV is only used to fill in your profile. We do not share it with companies, and you can delete it at any time." },
    s2: { title: "Is this right?", body: "This is what we read. You can change any of it later in your profile.", roles: "Roles", skills: "Skills", languages: "Languages", nothing: "Nothing found yet. You can add it in your profile.", save: "Looks right" },
    s3: { title: "What are you looking for?", body: "Pick up to 5 kinds of work, your field, and your minimum rate." },
    s4: { title: "Where can you work?", body: "Your country and languages decide which jobs you can apply to." },
    s5: { title: "Your first matches", body: "Open roles on SOJI that fit your profile now. Your full weekly Market Match arrives on Monday at 08:00 (Lisbon).", none: "No open role fits your profile right now. We check again every day.", score: "fit", open: "View job", next: "Next weekly Market Match: Monday 08:00" },
    locked: { title: "Your profile is ready", body: "SOJI Pro · Up to 10 jobs a week, depending on the matching opportunities available. Tailored CV and message available after validation. 7 days free, no card.", aiNote: "The AI review of your CV comes with Pro, not with the 7 free days.", cta: "Start 7 days free", later: "Go to the home page" },
  },
  pt: {
    stepOf: "Passo {n} de 5",
    steps: ["O teu CV", "Confirma os dados", "O que procuras", "Onde podes trabalhar", "Primeiros matches"],
    back: "Voltar",
    next: "Continuar",
    skip: "Saltar por agora",
    finish: "Ir para a SOJI",
    s1: { title: "Começa pelo teu CV", body: "PDF ou Word, até 5 MB. Lemos o CV para preencher o teu perfil; confirmas tudo no passo seguinte.", choose: "Ler o meu CV", reading: "A ler o teu CV…", noCv: "Preencho à mão (3 minutos)", privacy: "O teu CV só serve para preencher o perfil. Não o partilhamos com empresas e podes apagá-lo quando quiseres." },
    s2: { title: "Está certo?", body: "Isto é o que lemos. Podes mudar qualquer coisa mais tarde no perfil.", roles: "Funções", skills: "Skills", languages: "Línguas", nothing: "Ainda não encontrámos nada. Podes adicionar no perfil.", save: "Está certo" },
    s3: { title: "O que procuras?", body: "Escolhe até 5 tipos de trabalho, a tua área e a tarifa mínima." },
    s4: { title: "Onde podes trabalhar?", body: "O teu país e as tuas línguas decidem a que vagas te podes candidatar." },
    s5: { title: "Os teus primeiros matches", body: "Vagas abertas na SOJI que servem ao teu perfil agora. O Market Match semanal completo chega à segunda às 08:00 (Lisboa).", none: "Nenhuma vaga aberta serve ao teu perfil neste momento. Voltamos a ver todos os dias.", score: "compatibilidade", open: "Ver vaga", next: "Próximo Market Match semanal: segunda às 08:00" },
    locked: { title: "O teu perfil está pronto", body: "SOJI Pro · Até 10 vagas por semana, conforme as oportunidades compatíveis disponíveis. CV e mensagem disponíveis após validação. 7 dias grátis, sem cartão.", aiNote: "A revisão IA do CV vem com o Pro, não está nos 7 dias grátis.", cta: "Experimentar 7 dias grátis", later: "Ir para o início" },
  },
  es: {
    stepOf: "Paso {n} de 5",
    steps: ["Tu CV", "Revisa tus datos", "Qué buscas", "Dónde puedes trabajar", "Primeros matches"],
    back: "Atrás",
    next: "Continuar",
    skip: "Saltar por ahora",
    finish: "Ir a SOJI",
    s1: { title: "Empieza por tu CV", body: "PDF o Word, hasta 5 MB. Lo leemos para rellenar tu perfil; lo revisas todo en el paso siguiente.", choose: "Leer mi CV", reading: "Leyendo tu CV…", noCv: "Lo relleno a mano (3 minutos)", privacy: "Tu CV solo sirve para rellenar tu perfil. No lo compartimos con empresas y puedes borrarlo cuando quieras." },
    s2: { title: "¿Es correcto?", body: "Esto es lo que leímos. Puedes cambiar cualquier cosa después en tu perfil.", roles: "Puestos", skills: "Skills", languages: "Idiomas", nothing: "Aún no encontramos nada. Puedes añadirlo en tu perfil.", save: "Es correcto" },
    s3: { title: "¿Qué buscas?", body: "Elige hasta 5 tipos de trabajo, tu área y tu tarifa mínima." },
    s4: { title: "¿Dónde puedes trabajar?", body: "Tu país y tus idiomas deciden a qué ofertas puedes presentarte." },
    s5: { title: "Tus primeros matches", body: "Ofertas abiertas en SOJI que encajan con tu perfil ahora. Tu Market Match semanal completo llega el lunes a las 08:00 (Lisboa).", none: "Ninguna oferta abierta encaja con tu perfil ahora. Volvemos a mirar cada día.", score: "encaje", open: "Ver oferta", next: "Próximo Market Match semanal: lunes 08:00" },
    locked: { title: "Tu perfil está listo", body: "SOJI Pro · Hasta 10 ofertas semanales, según las oportunidades compatibles disponibles. CV y mensaje adaptados disponibles tras su validación. 7 días gratis, sin tarjeta.", aiNote: "La revisión IA del CV viene con Pro, no está en los 7 días gratis.", cta: "Probar 7 días gratis", later: "Ir al inicio" },
  },
};
