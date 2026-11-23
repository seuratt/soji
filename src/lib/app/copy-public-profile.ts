import type { AppLocale } from "./copy";

/** Public expert profile (spec 2026-11-18 §8). Settings in the app (EN/PT/ES); the public page uses `page` in the same languages. */
const en = {
  title: "Public profile",
  body: "A page you can share with platforms and clients: your title, skills, languages, Academy certificate and the platforms you work on. Never your e-mail, earnings or exact country.",
  on: "Show my public profile",
  slug: "Address",
  name: "Name shown",
  full: "Full name",
  initials: "First name and initial",
  index: "Let search engines show it",
  indexHint: "Off: only people with the link can find it.",
  save: "Save",
  saved: "Saved.",
  open: "Open my profile",
  errors: { off: "Not available yet.", forbidden: "Available with SOJI Pro.", slug: "Use 3–40 letters, numbers or hyphens.", taken: "That address is taken." },
  page: { skills: "Skills", languages: "Languages", platforms: "Works on", certificate: "SOJI Academy certificate", verify: "Verify", foot: "Profile on SOJI · hiring.sojistudio.com" },
};
type C = typeof en;
const pt: C = {
  title: "Perfil público",
  body: "Uma página que podes partilhar com plataformas e clientes: o teu título, competências, línguas, certificado da Academy e as plataformas onde trabalhas. Nunca o teu email, ganhos ou país exato.",
  on: "Mostrar o meu perfil público",
  slug: "Endereço",
  name: "Nome visível",
  full: "Nome completo",
  initials: "Primeiro nome e inicial",
  index: "Deixar os motores de busca mostrá-lo",
  indexHint: "Desligado: só quem tem o link o encontra.",
  save: "Guardar",
  saved: "Guardado.",
  open: "Abrir o meu perfil",
  errors: { off: "Ainda não disponível.", forbidden: "Disponível com o SOJI Pro.", slug: "Usa 3 a 40 letras, números ou hífenes.", taken: "Esse endereço já está ocupado." },
  page: { skills: "Competências", languages: "Línguas", platforms: "Trabalha em", certificate: "Certificado SOJI Academy", verify: "Verificar", foot: "Perfil na SOJI · hiring.sojistudio.com" },
};
const es: C = {
  title: "Perfil público",
  body: "Una página que puedes compartir con plataformas y clientes: tu título, habilidades, idiomas, certificado de la Academy y las plataformas donde trabajas. Nunca tu correo, ingresos ni país exacto.",
  on: "Mostrar mi perfil público",
  slug: "Dirección",
  name: "Nombre visible",
  full: "Nombre completo",
  initials: "Nombre e inicial",
  index: "Dejar que los buscadores lo muestren",
  indexHint: "Desactivado: solo quien tiene el enlace lo encuentra.",
  save: "Guardar",
  saved: "Guardado.",
  open: "Abrir mi perfil",
  errors: { off: "Aún no disponible.", forbidden: "Disponible con SOJI Pro.", slug: "Usa de 3 a 40 letras, números o guiones.", taken: "Esa dirección ya está ocupada." },
  page: { skills: "Habilidades", languages: "Idiomas", platforms: "Trabaja en", certificate: "Certificado SOJI Academy", verify: "Verificar", foot: "Perfil en SOJI · hiring.sojistudio.com" },
};
export const PUBLIC_PROFILE_COPY: Record<AppLocale, C> = { en, pt, es };
