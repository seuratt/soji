import "server-only";
import { allJobsForGuest, type GuestFeed, type SojiJob } from "@/lib/app/jobs-feed";
import { forYouCandidates } from "@/lib/app/for-you-pick";
import { fitPercent } from "@/lib/app/fit-band";
import { withListTexts } from "@/lib/app/job-list-texts";
import { appLocale } from "@/lib/app/copy";
import type { CvFirstAnswers, CvFirstProfile } from "./core";

/**
 * "Motor da App" (Pedro 16/12): the jobs of the CV-first wizard come from the same engine as Vagas › Para ti (SOJI, Tech,
 * Worldwide, match %, "porque tu", eligibility), run on the draft without an account.
 */
export function guestFeedOf(p: CvFirstProfile, a: CvFirstAnswers | null, timezone: string | null, now = new Date()): GuestFeed {
  const country = p.country ?? a?.countries[0] ?? null;
  const work = [...new Set([...(country ? [country] : []), ...(a?.countries ?? [])])];
  const profile = {
    id: "guest", accountId: "", headline: p.headline || null, summary: p.summary || null, country, workAuth: null, languages: p.languages, paymentMethods: null,
    targetRoles: a?.roles ?? [], targetField: null, minHourlyUsd: null, hoursPerWeek: null, timezones: null, excludedPlatforms: null, links: null, goal: null,
    startWhen: null, experience: p.experience, equipment: null, goals: null, goalMain: null, workTypes: null, workTypeMain: null, targetTitles: p.targetTitles,
    sectorsSeek: null, sectorsAvoid: null, workplaces: a?.workplaces.length ? a.workplaces : null, remoteScope: a?.anyRemote ? ["worldwide"] : null, tzRange: null, cities: null,
    maxDistanceKm: null, nationalities: null, workCountries: work.length ? work : null, relocate: null, relocateCountries: null, relocateWhen: null, visaNeed: null,
    remoteAbroad: a?.anyRemote ? true : null, seniority: p.seniority, educationLevel: p.educationLevel, situation: null, searchingFor: null, minPay: null, noticePeriod: null,
    schedules: null, companySizes: null, inclusiveHints: null, profession: p.profession, professionEsco: p.professionEsco, secondaryAreas: null, createdAt: now, updatedAt: now,
  } as GuestFeed["profile"];
  return { profile, experiences: p.experiences.map((e) => ({ title: e.title, bullets: e.bullets })), skills: p.skills, timezone };
}

export type GuestJob = { slug: string; title: string; company: string; where: string | null; percent: number | null; why: string[]; source: SojiJob["source"]; origin: boolean };
export type GuestMatch = { count: number; jobs: GuestJob[]; companies: string[]; seen: number };

/** The 3 best fits (the origin job first when it is open), how many fit in all, and companies for "agora {empresa}". */
export async function guestMatch(p: CvFirstProfile, a: CvFirstAnswers | null, locale: string, origin: string | null, timezone: string | null): Promise<GuestMatch> {
  const l = appLocale(locale);
  const rows = await allJobsForGuest(guestFeedOf(p, a, timezone), l);
  const fits = forYouCandidates(rows);
  const originRow = origin ? rows.find((r) => r.slug === origin) : undefined;
  const picked = [...(originRow ? [originRow] : []), ...fits.filter((j) => j.slug !== origin)].slice(0, 3);
  const texts = withListTexts(picked, l, true);
  const jobs = texts.map((j) => ({
    slug: j.slug,
    title: j.title,
    company: j.company,
    where: (j as { where?: { label?: string } }).where?.label ?? null,
    percent: fitPercent(j, true),
    why: ((j as { why?: string[] }).why ?? []).slice(0, 3),
    source: j.source,
    origin: j.slug === origin,
  }));
  return { count: fits.length + (originRow && !fits.some((f) => f.slug === origin) ? 1 : 0), jobs, companies: [...new Set(rows.slice(0, 40).map((r) => r.company))].slice(0, 12), seen: rows.length };
}
