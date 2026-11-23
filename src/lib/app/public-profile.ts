import { appDb } from "@/lib/app/db";

/**
 * Public expert profile (spec docs/ESPECIFICACAO_FEATURES_LANCAMENTO_2026-11-18.md §8). Opt-in, off by default, noindex until the
 * person chooses. Shows only professional facts: no e-mail, earnings or exact country.
 */
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

export const validSlug = (s: string) => /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(s);
const RESERVED = new Set(["admin", "app", "api", "soji", "pro", "jobs", "about", "help", "support", "settings"]);
export const reservedSlug = (s: string) => RESERVED.has(s);

export const displayName = (name: string, mode: string) => {
  const n = name.trim();
  if (!n) return "SOJI member";
  if (mode === "FULL") return n;
  const parts = n.split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]![0]!.toUpperCase()}.` : parts[0]!;
};

export type PublicProfile = { name: string; headline: string | null; skills: string[]; languages: { code: string; level: string }[]; platforms: string[]; certificate: { code: string } | null; index: boolean };

export async function loadPublicProfile(slug: string): Promise<PublicProfile | null> {
  const acc = await appDb().academyLearner.findUnique({ where: { publicSlug: slug } });
  if (!acc || !acc.publicOn || acc.deletedAt) return null;
  const [profile, skills, platforms, cert] = await Promise.all([
    appDb().proProfile.findUnique({ where: { accountId: acc.id }, select: { headline: true, languages: true } }),
    appDb().proSkill.findMany({ where: { accountId: acc.id }, take: 20, select: { name: true } }),
    appDb().proPlatform.findMany({ where: { accountId: acc.id, stage: { in: ["ACTIVE", "PAUSED", "ENDED"] } }, select: { name: true }, take: 10 }),
    appDb().academyCertificate.findFirst({ where: { learnerId: acc.id }, orderBy: { issuedAt: "desc" }, select: { code: true } }),
  ]);
  const works = await appDb().proWork.findMany({ where: { accountId: acc.id }, select: { company: true }, take: 20 });
  const plats = [...new Set([...platforms.map((p) => p.name), ...works.map((w) => w.company).filter((x): x is string => !!x)])].slice(0, 10);
  return {
    name: displayName(acc.name, acc.publicName),
    headline: profile?.headline ?? null,
    skills: skills.map((s) => s.name),
    languages: Array.isArray(profile?.languages) ? (profile!.languages as { code: string; level: string }[]).slice(0, 8) : [],
    platforms: plats,
    certificate: cert,
    index: acc.publicIndex,
  };
}
