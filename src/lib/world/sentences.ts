/**
 * Splits a stored description (paragraphs, "• " list items) into sentences, so the signal extractors (visa, salary, office
 * days) judge each claim on its own: "We sponsor visas." and "We cannot sponsor visas." in two sentences of one posting are
 * two claims. Abbreviations such as "U.S." and "e.g." do not end a sentence (2026-11-29: splitting there cut "may not be able
 * to employ … U.S. visa categories" in half and made the second half look like a positive claim).
 */
const DOT = "\u0000";
const ABBREV = /\b(e\.g|i\.e|etc|vs|approx|incl|Inc|Ltd|Co|Corp|Dr|Mr|Mrs|Ms|Jr|Sr|St|No|Nr|ca|bzw|z\.B|u\.a|p\.ex|ex|Sr\.a|aprox)\./gi;

export function sentencesOf(text: string): string[] {
  const protectedText = text
    // Initialisms: U.S., U.K., U.A.E.
    .replace(/\b(?:[A-Z]\.){2,}/g, (m) => m.replace(/\./g, DOT))
    .replace(ABBREV, (m) => m.replace(/\./g, DOT))
    // Decimal and thousand separators: $40.34, €70.000
    .replace(/(\d)\.(\d)/g, `$1${DOT}$2`);
  return protectedText
    .split(/\n+|\s*•\s+|(?<=[.!?;])\s+(?=[\p{Lu}\p{N}¿¡"“(*])/u)
    .map((s) => s.replaceAll(DOT, ".").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}
