import type { AppLocale } from "./copy";

/** CV check copy (APP-062). Parity tested in copy.test.ts. */
type C = {
  title: string;
  intro: string;
  /** Paid plans: link to the CV versions page (spec CV IA §10.3). */
  versions: string;
  left: string;
  unlimited: string;
  upload: string;
  useProfile: string;
  run: string;
  running: string;
  score: string;
  outOf: string;
  categories: Record<string, string>;
  issues: string;
  why: string;
  fix: string;
  severity: { critical: string; warning: string; info: string };
  none: string;
  limitTitle: string;
  limitBody: string;
  upgrade: string;
  privacy: string;
  errors: Record<"signed_out" | "limit" | "no_file" | "rate_limited" | "file_too_large" | "invalid_file_type" | "file_unreadable" | "file_encrypted", string>;
};

export const CVCHECK_COPY: Record<AppLocale, C> = {
  en: {
    title: "CV check",
    intro: "A rule-based check of format, structure, contact details, impact and language, with what to fix first.",
    versions: "Keep your CV and make versions of it",
    left: "{n} of 3 free checks left this month",
    unlimited: "Unlimited checks with SOJI Pro",
    upload: "PDF or Word, up to 5 MB",
    useProfile: "Use the CV saved in my profile",
    run: "Check my CV",
    running: "Checking…",
    score: "CV readiness score",
    outOf: "/100",
    categories: { format: "Format and readability", structure: "Structure", contact: "Contact and private data", impact: "Impact and results", language: "Language and clarity" },
    issues: "What to fix first",
    why: "Why it matters",
    fix: "How to fix it",
    severity: { critical: "Critical", warning: "Important", info: "Tip" },
    none: "No issues found by the rules. Read it once more before sending.",
    limitTitle: "You used your 3 free checks this month",
    limitBody: "They come back on the 1st. With SOJI Pro the check is unlimited.",
    upgrade: "Start 7 days free",
    privacy: "The result is not stored. Only the number of checks this month is counted.",
    errors: { signed_out: "Sign in again.", limit: "You used your free checks this month.", no_file: "Choose a file first.", rate_limited: "Too many checks in a row. Try again later.", file_too_large: "The file is larger than 5 MB.", invalid_file_type: "Use a PDF or a Word (.docx) file.", file_unreadable: "We could not read this file.", file_encrypted: "The file is password-protected." },
  },
  pt: {
    title: "CV check",
    intro: "Verificação por regras do formato, estrutura, contactos, impacto e língua, com o que corrigir primeiro.",
    versions: "Guarda o teu CV e cria versões",
    left: "Restam {n} de 3 verificações grátis este mês",
    unlimited: "Verificações ilimitadas com o SOJI Pro",
    upload: "PDF ou Word, até 5 MB",
    useProfile: "Usar o CV guardado no meu perfil",
    run: "Verificar o meu CV",
    running: "A verificar…",
    score: "Pontuação de prontidão do CV",
    outOf: "/100",
    categories: { format: "Formato e legibilidade", structure: "Estrutura", contact: "Contactos e dados privados", impact: "Impacto e resultados", language: "Língua e clareza" },
    issues: "O que corrigir primeiro",
    why: "Porque importa",
    fix: "Como corrigir",
    severity: { critical: "Crítico", warning: "Importante", info: "Dica" },
    none: "As regras não encontraram problemas. Relê uma vez antes de enviar.",
    limitTitle: "Usaste as 3 verificações grátis deste mês",
    limitBody: "Voltam no dia 1. Com o SOJI Pro a verificação é ilimitada.",
    upgrade: "Experimentar 7 dias grátis",
    privacy: "O resultado não fica guardado. Só contamos quantas verificações fizeste este mês.",
    errors: { signed_out: "Entra outra vez.", limit: "Usaste as verificações grátis deste mês.", no_file: "Escolhe um ficheiro primeiro.", rate_limited: "Demasiadas verificações seguidas. Tenta mais tarde.", file_too_large: "O ficheiro tem mais de 5 MB.", invalid_file_type: "Usa um PDF ou um Word (.docx).", file_unreadable: "Não conseguimos ler este ficheiro.", file_encrypted: "O ficheiro está protegido com password." },
  },
  es: {
    title: "CV check",
    intro: "Revisión por reglas del formato, estructura, contacto, impacto e idioma, con lo que corregir primero.",
    versions: "Guarda tu CV y crea versiones",
    left: "Te quedan {n} de 3 revisiones gratis este mes",
    unlimited: "Revisiones ilimitadas con SOJI Pro",
    upload: "PDF o Word, hasta 5 MB",
    useProfile: "Usar el CV guardado en mi perfil",
    run: "Revisar mi CV",
    running: "Revisando…",
    score: "Puntuación de preparación del CV",
    outOf: "/100",
    categories: { format: "Formato y legibilidad", structure: "Estructura", contact: "Contacto y datos privados", impact: "Impacto y resultados", language: "Idioma y claridad" },
    issues: "Qué corregir primero",
    why: "Por qué importa",
    fix: "Cómo corregirlo",
    severity: { critical: "Crítico", warning: "Importante", info: "Consejo" },
    none: "Las reglas no encontraron problemas. Reléelo una vez antes de enviarlo.",
    limitTitle: "Usaste tus 3 revisiones gratis de este mes",
    limitBody: "Vuelven el día 1. Con SOJI Pro la revisión es ilimitada.",
    upgrade: "Probar 7 días gratis",
    privacy: "El resultado no se guarda. Solo contamos cuántas revisiones hiciste este mes.",
    errors: { signed_out: "Vuelve a entrar.", limit: "Usaste tus revisiones gratis de este mes.", no_file: "Elige un archivo primero.", rate_limited: "Demasiadas revisiones seguidas. Inténtalo más tarde.", file_too_large: "El archivo tiene más de 5 MB.", invalid_file_type: "Usa un PDF o un Word (.docx).", file_unreadable: "No pudimos leer este archivo.", file_encrypted: "El archivo está protegido con contraseña." },
  },
};
