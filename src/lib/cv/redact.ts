import { redactPII } from "./pii";

/**
 * Removes contact details and ID numbers from a snippet before it is shown or sent anywhere: [EMAIL], [PHONE], [URL],
 * [PROFILE], [ADDRESS], [ID]. APP-556 round 2: the same conservative rules as src/lib/cv/pii.ts, so company names with a
 * TLD ("Booking.com", "Scale.ai"), tools ("Node.js", "ASP.NET"), dates and amounts are never touched.
 */
export function redact(s: string) {
  return redactPII(s, { mode: "tag" });
}

/**
 * Text that leaves the server for an agent (CV Review, interview practice, weekly digest): same rules, tagged. The person's
 * name stays (the rebuilt CV needs it); the email address of the request never goes along.
 */
export function redactForAgent(s: string) {
  return redactPII(s, { mode: "tag" });
}
