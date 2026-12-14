/** Copy of the public CV Studio (/cv-review/editor, Pedro 2026-12-14). EN/PT/ES like the App; other site languages use EN. */
export type PublicStudioCopy = {
  metaTitle: string;
  metaDescription: string;
  h1: string;
  sub: string;
  points: string[];
  upload: string;
  uploadHint: string;
  paste: string;
  pastePlaceholder: string;
  pasteGo: string;
  blank: string;
  reading: string;
  resume: string;
  resumeGo: string;
  resumeDrop: string;
  errors: Record<"off" | "busy" | "size" | "type" | "short" | "scanned" | "failed", string>;
  title: string;
  editorSub: string;
  saveLabel: string;
  footNote: string;
  lockedTitle: string;
  lockedCta: string;
  startOver: string;
  privacy: string;
  gateTitle: Record<"save" | "pdf" | "check", string>;
  gateBody: string;
  gateRegister: string;
  gateLogin: string;
  gateCancel: string;
  imported: string;
  importFailed: string;
  blankName: string;
};

const en: PublicStudioCopy = {
  metaTitle: "Free CV editor and checker · SOJI",
  metaDescription: "Upload your CV, fix it line by line with a live score, pick one of 10 models and see what an application system reads. Free.",
  h1: "Edit and check your CV, free",
  sub: "Upload your CV or start from scratch. You see the score change as you write, which issues cost you, and what an application system reads.",
  points: ["Score and the first 3 issues without an account", "10 models and 8 colours", "Your CV stays in this browser until you create an account"],
  upload: "Upload your CV (PDF or Word)",
  uploadHint: "Up to 5 MB. We read it here and do not keep the file.",
  paste: "Or paste the text",
  pastePlaceholder: "Paste the text of your CV here",
  pasteGo: "Open in the editor",
  blank: "Start from scratch",
  reading: "Reading your CV…",
  resume: "You have a CV in progress in this browser.",
  resumeGo: "Continue",
  resumeDrop: "Discard",
  errors: {
    off: "The editor is not open yet. Try again soon.",
    busy: "Too many attempts from this connection. Try again in an hour.",
    size: "That file is over 5 MB.",
    type: "Use a PDF or Word (.docx) file.",
    short: "We found too little text. Paste the text instead.",
    scanned: "This PDF is an image (scanned), so there is no text to read. Paste the text instead.",
    failed: "We could not read this CV. Paste the text instead.",
  },
  title: "CV editor",
  editorSub: "Free. Saved in this browser only.",
  saveLabel: "Save to my account",
  footNote: "Saving and the PDF need a free account. Your CV comes with you.",
  lockedTitle: "{n} more issues to see",
  lockedCta: "See them all, free",
  startOver: "Start over",
  privacy: "Privacy",
  gateTitle: { save: "Save your CV", pdf: "Download your PDF", check: "See every issue" },
  gateBody: "Create a free account and this CV goes into your SOJI App, ready to edit, check and download. No card.",
  gateRegister: "Create free account",
  gateLogin: "I already have an account",
  gateCancel: "Keep editing",
  imported: "Your CV from the editor is now in your CVs.",
  importFailed: "We could not bring in the CV from the editor. It is still in that browser.",
  blankName: "Your name",
};

const pt: PublicStudioCopy = {
  metaTitle: "Editor e verificador de CV grátis · SOJI",
  metaDescription: "Carrega o teu CV, corrige linha a linha com a pontuação ao vivo, escolhe um de 10 modelos e vê o que um sistema de candidaturas lê. Grátis.",
  h1: "Edita e verifica o teu CV, grátis",
  sub: "Carrega o teu CV ou começa do zero. Vês a pontuação mudar enquanto escreves, que problemas te custam e o que um sistema de candidaturas lê.",
  points: ["Pontuação e os 3 primeiros problemas sem conta", "10 modelos e 8 cores", "O teu CV fica neste navegador até criares conta"],
  upload: "Carrega o teu CV (PDF ou Word)",
  uploadHint: "Até 5 MB. Lemos aqui e não guardamos o ficheiro.",
  paste: "Ou cola o texto",
  pastePlaceholder: "Cola aqui o texto do teu CV",
  pasteGo: "Abrir no editor",
  blank: "Começar do zero",
  reading: "A ler o teu CV…",
  resume: "Tens um CV a meio neste navegador.",
  resumeGo: "Continuar",
  resumeDrop: "Descartar",
  errors: {
    off: "O editor ainda não está aberto. Tenta daqui a pouco.",
    busy: "Demasiadas tentativas desta ligação. Tenta daqui a uma hora.",
    size: "Esse ficheiro passa dos 5 MB.",
    type: "Usa um PDF ou um Word (.docx).",
    short: "Encontrámos pouco texto. Cola o texto em vez disso.",
    scanned: "Este PDF é uma imagem (digitalizado), por isso não há texto para ler. Cola o texto em vez disso.",
    failed: "Não deu para ler este CV. Cola o texto em vez disso.",
  },
  title: "Editor de CV",
  editorSub: "Grátis. Guardado só neste navegador.",
  saveLabel: "Guardar na minha conta",
  footNote: "Guardar e o PDF pedem uma conta grátis. O teu CV vai contigo.",
  lockedTitle: "Mais {n} problemas por ver",
  lockedCta: "Ver todos, grátis",
  startOver: "Recomeçar",
  privacy: "Privacidade",
  gateTitle: { save: "Guarda o teu CV", pdf: "Descarrega o teu PDF", check: "Vê todos os problemas" },
  gateBody: "Cria uma conta grátis e este CV entra na tua SOJI App, pronto a editar, verificar e descarregar. Sem cartão.",
  gateRegister: "Criar conta grátis",
  gateLogin: "Já tenho conta",
  gateCancel: "Continuar a editar",
  imported: "O CV do editor já está nos teus CVs.",
  importFailed: "Não deu para trazer o CV do editor. Continua guardado nesse navegador.",
  blankName: "O teu nome",
};

const es: PublicStudioCopy = {
  metaTitle: "Editor y verificador de CV gratis · SOJI",
  metaDescription: "Sube tu CV, corrígelo línea a línea con la puntuación en vivo, elige uno de 10 modelos y mira lo que lee un sistema de candidaturas. Gratis.",
  h1: "Edita y verifica tu CV, gratis",
  sub: "Sube tu CV o empieza de cero. Ves cambiar la puntuación mientras escribes, qué problemas te cuestan y lo que lee un sistema de candidaturas.",
  points: ["Puntuación y los 3 primeros problemas sin cuenta", "10 modelos y 8 colores", "Tu CV se queda en este navegador hasta que crees una cuenta"],
  upload: "Sube tu CV (PDF o Word)",
  uploadHint: "Hasta 5 MB. Lo leemos aquí y no guardamos el archivo.",
  paste: "O pega el texto",
  pastePlaceholder: "Pega aquí el texto de tu CV",
  pasteGo: "Abrir en el editor",
  blank: "Empezar de cero",
  reading: "Leyendo tu CV…",
  resume: "Tienes un CV a medias en este navegador.",
  resumeGo: "Continuar",
  resumeDrop: "Descartar",
  errors: {
    off: "El editor aún no está abierto. Inténtalo pronto.",
    busy: "Demasiados intentos desde esta conexión. Inténtalo dentro de una hora.",
    size: "Ese archivo pasa de 5 MB.",
    type: "Usa un PDF o un Word (.docx).",
    short: "Encontramos poco texto. Pega el texto en su lugar.",
    scanned: "Este PDF es una imagen (escaneado), así que no hay texto que leer. Pega el texto en su lugar.",
    failed: "No pudimos leer este CV. Pega el texto en su lugar.",
  },
  title: "Editor de CV",
  editorSub: "Gratis. Guardado solo en este navegador.",
  saveLabel: "Guardar en mi cuenta",
  footNote: "Guardar y el PDF piden una cuenta gratis. Tu CV va contigo.",
  lockedTitle: "{n} problemas más por ver",
  lockedCta: "Verlos todos, gratis",
  startOver: "Empezar de nuevo",
  privacy: "Privacidad",
  gateTitle: { save: "Guarda tu CV", pdf: "Descarga tu PDF", check: "Mira todos los problemas" },
  gateBody: "Crea una cuenta gratis y este CV entra en tu SOJI App, listo para editar, verificar y descargar. Sin tarjeta.",
  gateRegister: "Crear cuenta gratis",
  gateLogin: "Ya tengo cuenta",
  gateCancel: "Seguir editando",
  imported: "El CV del editor ya está en tus CV.",
  importFailed: "No pudimos traer el CV del editor. Sigue guardado en ese navegador.",
  blankName: "Tu nombre",
};

export const PUBLIC_STUDIO_COPY: Record<"en" | "pt" | "es", PublicStudioCopy> = { en, pt, es };
export const publicStudioCopy = (locale: string): PublicStudioCopy => PUBLIC_STUDIO_COPY[(locale in PUBLIC_STUDIO_COPY ? locale : "en") as "en" | "pt" | "es"];
