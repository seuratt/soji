/** Removes contact details and ID numbers from a snippet before it is shown or sent anywhere. */
export function redact(s: string) {
  return s
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[EMAIL]")
    .replace(/\bhttps?:\/\/\S+|\bwww\.\S+/gi, "[URL]")
    .replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, "[ID]")
    // a phone number has at least 9 digits; "2019 - 2024" and similar date ranges must survive
    .replace(/(?:\+|00)?\d[\d\s().-]{7,}\d/g, (m) => (m.replace(/\D/g, "").length >= 9 ? "[PHONE]" : m));
}

/**
 * Text that leaves the server for the analysis runner: contact details, national IDs and street lines are replaced
 * by placeholders. The person's name stays (the rebuilt CV needs it); the email address of the request never goes along.
 */
export function redactForAgent(s: string) {
  return redact(s)
    // APP-556 B2: links without http/www and obfuscated e-mails too (same shapes as src/lib/cv/pii.ts).
    .replace(/\b[\w.+-]{2,}\s*[([]?\s*(?:at|arroba)\s*[)\]]?\s*[\w-]{2,}\s*[([]?\s*(?:dot|ponto|punto|point)\s*[)\]]?\s*[a-z]{2,6}\b/gi, "[EMAIL]")
    .replace(/\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|me|dev|app|ai|co|pt|es|br|uk|de|fr|it|eu|info|xyz)\b(?:\/\S*)?/gi, "[URL]")
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, "[ID]") // Aadhaar-style
    .replace(/\b\d{7,8}[-\s]?[A-Z]\b/g, "[ID]") // DNI / NIF-style
    .split("\n")
    .map((l) =>
      /\d/.test(l) && /\b(rua|av(?:enida|\.)?|calle|carrer|street|st\.|road|rd\.|avenue|lane|plot no|flat|apt)\b/i.test(l) && l.length < 120 ? "[ADDRESS]" : l,
    )
    .join("\n");
}
