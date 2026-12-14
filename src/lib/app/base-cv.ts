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

/**
 * CV Studio (Pedro 2026-12-14): a person whose CV only lives in the profile (uploaded or pasted, or typed in the wizard)
 * gets one editable "CV base" version, so the Studio, the downloads and "Partir de" have a CV to work with. Only when
 * the account has no version at all and the profile has at least one role; returns the new id or null. Never throws.
 */
export async function ensureCvFromProfile(account: { id: string; name: string | null; email: string; locale?: string | null }, docLocale = "en"): Promise<string | null> {
  try {
    if ((await appDb().cvVersion.count({ where: { accountId: account.id } })) > 0) return null;
    if ((await appDb().proExperience.count({ where: { accountId: account.id } })) === 0) return null;
    const loc = isCvDocLocale(docLocale) ? docLocale : "en";
    const doc = await buildBaseDoc(account.id, loc);
    const { scoreFields } = await import("@/lib/app/cv-score-ctx");
    const { CV_COPY } = await import("@/lib/app/copy-cv");
    const { appLocale } = await import("@/lib/app/copy");
    const label = `${CV_COPY[appLocale(account.locale ?? "en")].baseLabel} · ${loc.toUpperCase()}`.slice(0, 80);
    const row = await appDb().cvVersion.create({ data: { accountId: account.id, label, source: "BASE", locale: loc, doc, ...(await scoreFields(account, doc, loc)) } });
    return row.id;
  } catch (e) {
    console.error("[cv] ensureCvFromProfile failed", e instanceof Error ? e.message : e);
    return null;
  }
}
