import { appDb } from "@/lib/app/db";
import { profileToDoc } from "./cv-doc";
import { CV_DOC_WORDS, isCvDocLocale } from "@/lib/cv/cv-options";
import type { CvDoc } from "@/lib/cv/render";

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/**
 * The person's base CV built from their profile only (APP-063 versions and the weekly Market Match reference, APP-203).
 * `locale` is the CV's own language (en, pt, es, fr, de, it): "Present", "Native" and language names come out in it.
 * The person's own words (headline, summary, bullets) stay as written.
 */
export async function buildBaseDoc(accountId: string, locale: string): Promise<CvDoc> {
  const l = isCvDocLocale(locale) ? locale : "en";
  const [p, experiences, education, skills, certificates] = await Promise.all([
    appDb().proProfile.findUnique({ where: { accountId } }),
    appDb().proExperience.findMany({ where: { accountId }, orderBy: { order: "asc" } }),
    appDb().proEducation.findMany({ where: { accountId }, orderBy: { order: "asc" } }),
    appDb().proSkill.findMany({ where: { accountId } }),
    appDb().proCertificate.findMany({ where: { accountId } }),
  ]);
  const names = new Intl.DisplayNames([l], { type: "language" });
  const c = CV_DOC_WORDS[l];
  return profileToDoc(
    { headline: p?.headline ?? null, summary: p?.summary ?? null, experiences, education, skills, languages: arr<{ code: string; level: string }>(p?.languages), certificates, links: arr<{ url: string }>(p?.links) },
    c.present,
    (code) => {
      const n = names.of(code) ?? code;
      return n.charAt(0).toLocaleUpperCase(l) + n.slice(1);
    },
    c.native,
  );
}
