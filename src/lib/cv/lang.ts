/** Cheap language guess from stopword frequency; no dependency. Good enough to tell a CV's language, not to translate. */
const STOP: Record<string, string[]> = {
  en: ["the", "and", "of", "to", "in", "for", "with", "on", "at", "by", "from", "as", "is", "was", "led", "managed"],
  pt: ["de", "do", "da", "dos", "das", "em", "para", "com", "por", "uma", "um", "os", "as", "que", "na", "no", "experiência", "formação"],
  es: ["de", "del", "la", "los", "las", "en", "para", "con", "por", "una", "un", "que", "el", "y", "experiencia", "formación"],
  fr: ["de", "du", "des", "la", "le", "les", "en", "pour", "avec", "par", "une", "un", "et", "au", "expérience", "formation"],
  de: ["der", "die", "das", "und", "mit", "für", "von", "in", "im", "zu", "den", "auf", "berufserfahrung", "ausbildung"],
  it: ["di", "del", "della", "il", "la", "le", "e", "per", "con", "in", "un", "una", "che", "esperienza", "formazione"],
};

export function detectLanguage(text: string): string {
  const devanagari = (text.match(/[ऀ-ॿ]/g) ?? []).length;
  const letters = (text.match(/\p{L}/gu) ?? []).length || 1;
  if (devanagari / letters > 0.3) return "hi";
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  if (words.length < 20) return "en";
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) ?? 0) + 1);
  let best = "en";
  let bestScore = -1;
  for (const [lang, list] of Object.entries(STOP)) {
    const uniq = [...new Set(list)];
    // the common words weigh more, but a language also scores on how many different stopwords it hits
    const score = uniq.reduce((n, w) => n + Math.min(freq.get(w) ?? 0, 30), 0) + uniq.filter((w) => freq.has(w)).length * 3;
    if (score > bestScore) {
      bestScore = score;
      best = lang;
    }
  }
  return best;
}
