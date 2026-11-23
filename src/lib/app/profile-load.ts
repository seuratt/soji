import { appDb } from "@/lib/app/db";
import { completeness } from "./profile";
import type { ProfileData } from "@/components/app/profile-editor";

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/**
 * SOJI Academy certificates appear in the profile automatically (spec §7.2): every valid certificate of the account gets one
 * ProCertificate row (academyCertId set), revoked ones are removed. Idempotent; called when the profile is loaded.
 */
export async function syncAcademyCertificates(accountId: string, title: string) {
  const certs = await appDb().academyCertificate.findMany({ where: { learnerId: accountId, revokedAt: null }, select: { id: true, code: true, issuedAt: true } });
  const have = await appDb().proCertificate.findMany({ where: { accountId, academyCertId: { not: null } }, select: { id: true, academyCertId: true } });
  const valid = new Set(certs.map((c) => c.id));
  const stale = have.filter((h) => !valid.has(h.academyCertId!)).map((h) => h.id);
  if (stale.length) await appDb().proCertificate.deleteMany({ where: { id: { in: stale } } });
  const known = new Set(have.map((h) => h.academyCertId));
  for (const c of certs.filter((c) => !known.has(c.id))) {
    await appDb().proCertificate.create({
      data: { accountId, name: title, issuer: "SOJI Academy", date: c.issuedAt.toISOString().slice(0, 10), url: `https://hiring.sojistudio.com/verify/${c.code}`, academyCertId: c.id },
    });
  }
}

/** Everything the profile screen needs, plus the completeness percentage. */
export async function loadProfile(accountId: string): Promise<{ data: ProfileData; percent: number }> {
  const [p, exps, edus, skills, certs] = await Promise.all([
    appDb().proProfile.findUnique({ where: { accountId } }),
    appDb().proExperience.findMany({ where: { accountId }, orderBy: { order: "asc" } }),
    appDb().proEducation.findMany({ where: { accountId }, orderBy: { order: "asc" } }),
    appDb().proSkill.findMany({ where: { accountId }, orderBy: { name: "asc" } }),
    appDb().proCertificate.findMany({ where: { accountId }, orderBy: { date: "desc" } }),
  ]);
  const data: ProfileData = {
    about: { headline: p?.headline ?? "", summary: p?.summary ?? "" },
    experiences: exps.map((e) => ({ title: e.title, company: e.company ?? "", startDate: e.startDate, endDate: e.endDate, current: e.current, bullets: arr<string>(e.bullets) })),
    education: edus.map((e) => ({ school: e.school, degree: e.degree ?? "", field: e.field ?? "", startDate: e.startDate, endDate: e.endDate })),
    skills: skills.map((s) => s.name),
    certificates: certs.map((c) => ({ name: c.name, issuer: c.issuer ?? "", date: c.date ?? "", url: c.url ?? "", academy: !!c.academyCertId })),
    preferences: {
      targetRoles: arr<string>(p?.targetRoles),
      targetField: p?.targetField ?? null,
      minHourlyUsd: p?.minHourlyUsd ?? null,
      hoursPerWeek: p?.hoursPerWeek ?? null,
      timezones: arr<string>(p?.timezones),
      excludedPlatforms: arr<string>(p?.excludedPlatforms),
    },
    eligibility: {
      country: p?.country ?? "",
      languages: arr<{ code: string; level: string }>(p?.languages),
      workAuth: arr<{ country: string; status: string }>(p?.workAuth),
      paymentMethods: arr<string>(p?.paymentMethods),
    },
    links: arr<{ type: string; url: string }>(p?.links),
  };
  const percent = completeness({
    headline: p?.headline,
    country: p?.country,
    targetRoles: p?.targetRoles,
    languages: p?.languages,
    paymentMethods: p?.paymentMethods,
    minHourlyUsd: p?.minHourlyUsd,
    experiences: exps.length,
    skills: skills.length,
    education: edus.length,
    links: p?.links,
  });
  return { data, percent };
}
