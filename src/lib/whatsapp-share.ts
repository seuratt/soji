/**
 * "Send to a friend" by WhatsApp (traffic plan P2): a pre-written message in the page's language with the role,
 * its pay and who can apply, and a link tagged so the visit counter shows it as share:whatsapp.
 */
type Where = { remote: boolean; worldwide: boolean; label: string };

type Copy = { button: string; hint: string; message: (title: string, pay: string | null, where: string) => string; anywhere: string; inList: (l: string) => string; onsite: (l: string) => string };

const COPY: Record<string, Copy> = {
  en: { button: "Send on WhatsApp", hint: "Know someone who fits? Send them this role.", message: (t, p, w) => `Remote job: ${t}${p ? `, ${p}` : ""}, ${w}.`, anywhere: "open to applicants in any country", inList: (l) => `open to applicants in ${l}`, onsite: (l) => `on-site in ${l}` },
  pt: { button: "Enviar por WhatsApp", hint: "Conheces alguém que encaixa? Envia-lhe esta vaga.", message: (t, p, w) => `Vaga remota: ${t}${p ? `, ${p}` : ""}, ${w}.`, anywhere: "aberta a candidatos de qualquer país", inList: (l) => `aberta a candidatos de: ${l}`, onsite: (l) => `presencial em ${l}` },
  es: { button: "Enviar por WhatsApp", hint: "¿Conoces a alguien que encaje? Envíale esta oferta.", message: (t, p, w) => `Oferta remota: ${t}${p ? `, ${p}` : ""}, ${w}.`, anywhere: "abierta a candidatos de cualquier país", inList: (l) => `abierta a candidatos de: ${l}`, onsite: (l) => `presencial en ${l}` },
  fr: { button: "Envoyer sur WhatsApp", hint: "Vous connaissez quelqu'un pour ce poste ? Envoyez-lui l'offre.", message: (t, p, w) => `Offre à distance : ${t}${p ? `, ${p}` : ""}, ${w}.`, anywhere: "ouverte aux candidats de tous les pays", inList: (l) => `ouverte aux candidats de : ${l}`, onsite: (l) => `sur site à ${l}` },
  de: { button: "Per WhatsApp senden", hint: "Kennst du jemanden, der passt? Schick die Stelle weiter.", message: (t, p, w) => `Remote-Job: ${t}${p ? `, ${p}` : ""}, ${w}.`, anywhere: "offen für Bewerbungen aus allen Ländern", inList: (l) => `offen für Bewerbungen aus: ${l}`, onsite: (l) => `vor Ort in ${l}` },
  it: { button: "Invia su WhatsApp", hint: "Conosci qualcuno adatto? Inoltra questa offerta.", message: (t, p, w) => `Lavoro da remoto: ${t}${p ? `, ${p}` : ""}, ${w}.`, anywhere: "aperto a candidati di qualsiasi paese", inList: (l) => `aperto a candidati da: ${l}`, onsite: (l) => `in sede a ${l}` },
  hi: { button: "WhatsApp पर भेजें", hint: "कोई जानकार इस भूमिका के लिए सही है? उसे यह नौकरी भेजें।", message: (t, p, w) => `रिमोट नौकरी: ${t}${p ? `, ${p}` : ""}, ${w}।`, anywhere: "किसी भी देश के उम्मीदवारों के लिए खुली", inList: (l) => `इन देशों के उम्मीदवारों के लिए खुली: ${l}`, onsite: (l) => `${l} में ऑन-साइट` },
};

export const whatsappCopy = (locale: string) => COPY[locale] ?? COPY.en;

/** Who can apply, in the page's language (describeLocation's label is already localized). */
export function whereText(locale: string, w: Where) {
  const c = whatsappCopy(locale);
  if (!w.remote) return c.onsite(w.label);
  return w.worldwide ? c.anywhere : c.inList(w.label);
}

/** wa.me link with the message and the tagged role URL. `content` says where the button was (job-page, apply-page). */
export function whatsappHref(opts: { locale: string; url: string; title: string; pay: string | null; where: Where; content: string }) {
  const u = new URL(opts.url);
  u.searchParams.set("utm_source", "whatsapp");
  u.searchParams.set("utm_medium", "share");
  u.searchParams.set("utm_campaign", "job-whatsapp");
  u.searchParams.set("utm_content", opts.content);
  const text = `${whatsappCopy(opts.locale).message(opts.title, opts.pay, whereText(opts.locale, opts.where))} ${u.toString()}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
