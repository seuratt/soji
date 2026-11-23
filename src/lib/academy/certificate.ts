import { appDb } from "@/lib/app/db";
import { newCertificateCode } from "./crypto";

export const COURSE_VERSION = "1.0";
export const COURSE_NAME = "SOJI Certified AI Evaluator, Fundamentals";

/** Issues a certificate with a fresh random code (retries on the rare collision). One valid certificate per learner. */
export async function issueCertificate(learner: { id: string; name: string; locale: string }) {
  const existing = await appDb().academyCertificate.findFirst({ where: { learnerId: learner.id, revokedAt: null } });
  if (existing) return existing;
  for (let i = 0; i < 5; i++) {
    try {
      return await appDb().academyCertificate.create({ data: { learnerId: learner.id, code: newCertificateCode(), displayName: learner.name, courseVersion: COURSE_VERSION, locale: learner.locale } });
    } catch (e) {
      if (i === 4) throw e; // unique code collision: try another
    }
  }
  throw new Error("unreachable");
}

/** Revokes the learner's valid certificate(s). `reason`: refund | name_correction | admin. */
export async function revokeCertificates(learnerId: string, reason: "refund" | "name_correction" | "admin", replacedById?: string) {
  await appDb().academyCertificate.updateMany({ where: { learnerId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: reason, replacedById: replacedById ?? null } });
}

/** Initials for the public page: "Maria da Silva Costa" -> "M. S. C." (small words such as da/de are skipped). */
export function initials(name: string | null | undefined): string {
  const skip = new Set(["da", "de", "do", "das", "dos", "e", "van", "von", "del", "la", "le"]);
  const parts = (name ?? "").trim().split(/\s+/).filter((p) => p && !skip.has(p.toLowerCase()));
  return parts.map((p) => `${p[0].toUpperCase()}.`).join(" ");
}

/** What /verify shows as the holder: full name only when the learner chose it; "anonymous holder" after account deletion. */
export function publicName(c: { displayName: string | null }, showFullName: boolean): string | null {
  if (!c.displayName) return null;
  return showFullName ? c.displayName : initials(c.displayName);
}

export const LINKEDIN_ORG_ID = "130364299"; // the SOJI company page on LinkedIn

/** The "Add to profile" form of LinkedIn, pre-filled. LinkedIn does not verify anything: credibility comes from the public /verify page. */
export function linkedinAddUrl(c: { code: string; issuedAt: Date }, verifyUrl: string) {
  const q = new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name: COURSE_NAME,
    organizationId: LINKEDIN_ORG_ID,
    issueYear: String(c.issuedAt.getUTCFullYear()),
    issueMonth: String(c.issuedAt.getUTCMonth() + 1),
    certUrl: verifyUrl,
    certId: c.code,
  });
  return `https://www.linkedin.com/profile/add?${q.toString()}`;
}
