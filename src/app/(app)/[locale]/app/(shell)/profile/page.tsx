import { asAreas } from "@/lib/app/profile-profession";
import { ESCO_ATTRIBUTION, escoLocale } from "@/lib/app/esco-search";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { ondaBFor } from "@/lib/pro/onda-b-server";
import { ONDA_B_APP } from "@/lib/pro/onda-b-copy";
import { PROFILE_COPY } from "@/lib/app/copy-profile";
import { loadProfile, syncAcademyCertificates } from "@/lib/app/profile-load";
import { ROLE_TYPES, TARGET_FIELDS } from "@/lib/cv/constants";
import { roleLabels } from "@/lib/app/role-labels";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { intlLocale } from "@/lib/app/money";
import { appDb } from "@/lib/app/db";
import { getAppSettings } from "@/lib/app/settings";
import { creditBalance } from "@/lib/app/plus";
import { PROFILE_V2_COPY } from "@/lib/app/copy-profile-v2";
import { accountToday } from "@/lib/app/date-guards";
import { ProfileScreen } from "@/components/app/v2/screens/profile/profile-screen";
import { WIZARD_V2_COPY } from "@/lib/app/copy-wizard-v2";
import { asCompanySizes, asEducation, asExperience, asNotice, asSearching, asSectors, asSeniority, asSituation, asStart, asTitles, asWorkTypes, equipmentAnswer, goalsOf, mainGoal, mainWorkType, schedulesAnswer, WORK_TYPES } from "@/lib/app/profile-wizard";
import { asMinPay } from "@/lib/app/wizard-pay";
import { firstStepOf } from "@/lib/app/wizard-graph";
import { asCities, asCountries, asDistance, asRelocate, asRelocateWhen, asScope, asTzRange, asVisaNeed, asWorkCountries, asWorkplaces } from "@/lib/app/wizard-where";
import { regionName } from "@/lib/app/job-row";
import { loadCvVersions } from "@/lib/app/cv-rows-load";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";
import { buildBaseDoc } from "@/lib/app/base-cv";
import type { CreatePrefill } from "@/components/app/v2/screens/profile/cv-ai-parts";

export const dynamic = "force-dynamic";

const LANGUAGE_CODES = ["en", "pt", "es", "fr", "de", "it", "nl", "pl", "ro", "ru", "uk", "tr", "ar", "he", "hi", "bn", "ur", "zh", "ja", "ko", "id", "vi", "th", "sv", "da", "no", "fi", "el", "cs", "hu", "ca", "tl", "sw"];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  return { title: PROFILE_V2_COPY[l].title };
}

/** Professional profile (APP-061). Free plan: edits country and languages only; the rest is shown read-only. */
export default async function ProfilePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const search = toSearchParams(await searchParams);
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const c = PROFILE_COPY[l];
  await syncAcademyCertificates(account.id, c.skills.academy).catch(() => {});
  const { data, percent } = await loadProfile(account.id);
  const ondaB = await ondaBFor(account);

  const country = new Intl.DisplayNames([intlLocale(l)], { type: "region" });
  const lang = new Intl.DisplayNames([intlLocale(l)], { type: "language" });
  const coll = new Intl.Collator(intlLocale(l));
  const countries = COUNTRY_CODES.map((code) => ({ code, name: country.of(code) ?? code })).sort((a, b) => coll.compare(a.name, b.name));
  const languages = LANGUAGE_CODES.map((code) => ({ code, name: lang.of(code) ?? code })).sort((a, b) => coll.compare(a.name, b.name));
  const labels = roleLabels(l);
  const roles = ROLE_TYPES.map((slug) => ({ slug, label: labels.roles[slug] ?? slug }));
  const fields = TARGET_FIELDS.map((slug) => ({ slug, label: labels.fields[slug] ?? slug }));

  // APP-529/530: Perfil v2 (with the CV versions at #cvs).
  const viewable = ent.can("cvVersions", "view");
  const [kept, settings, credits, cv, answers, skillRows] = await Promise.all([
    appDb().proCvFile.findUnique({ where: { accountId: account.id }, select: { id: true } }),
    getAppSettings(),
    ent.paid ? creditBalance(account.id) : Promise.resolve(null),
    viewable ? loadCvVersions(account, ent, l) : Promise.resolve(null),
    appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { goal: true, goals: true, goalMain: true, workTypes: true, workTypeMain: true, targetTitles: true, sectorsSeek: true, sectorsAvoid: true, startWhen: true, experience: true, equipment: true, country: true, workplaces: true, remoteScope: true, tzRange: true, cities: true, maxDistanceKm: true, nationalities: true, workCountries: true, relocate: true, relocateCountries: true, relocateWhen: true, visaNeed: true, remoteAbroad: true, seniority: true, profession: true, secondaryAreas: true, educationLevel: true, situation: true, searchingFor: true, minPay: true, noticePeriod: true, schedules: true, companySizes: true, inclusiveHints: true } }),
    appDb().proSkill.findMany({ where: { accountId: account.id }, select: { name: true }, orderBy: { id: "asc" } }),
  ]);
  const skillNames = skillRows.map((x) => x.name);
  // APP-558 (A5): "Criar o meu CV" starts from what the profile and the wizard already know (only when there is no CV yet).
  let createPrefill: CreatePrefill | null = null;
  if (cv && cv.rows.length === 0) {
    const base = await buildBaseDoc(account.id, l).catch(() => null);
    const role = data.preferences.targetRoles[0];
    createPrefill = {
      targetRole: base?.headline || (role ? (labels.roles[role] ?? role) : "") || (answers?.profession ?? ""),
      experience: (base?.experience ?? []).slice(0, 8).map((e) => ({ company: e.company, title: e.title, start: e.start, end: e.end, did: e.bullets.join("\n") })),
      education: (base?.education ?? []).slice(0, 4).map((e) => ({ school: e.institution, course: e.degree, year: e.year ?? "" })),
      skills: (base?.skills ?? skillNames).join(", "),
      languages: (base?.languages ?? []).map((x) => `${x.language} ${x.level}`.trim()).join(", "),
    };
  }
  // Same rule as the human review page: Pro+ with the feature on, or a one-off review credit.
  const review = ent.paid && ((ent.plus && settings.plusEnabled) || (credits?.HUMAN_REVIEW ?? 0) > 0);
  return (
    <ProfileScreen
      importAnswers={{ workTypes: asWorkTypes(answers?.workTypes), workplaces: asWorkplaces(answers?.workplaces), startWhen: asStart(answers?.startWhen ?? null), seniority: asSeniority(answers?.seniority) }}
      data={data}
      percent={percent}
      paid={ent.can("profile", "edit")}
      checkCut={!ent.paid && ondaB.on && ondaB.settings.ondaBMoments.includes("cvcheck") ? { n: 3, text: ONDA_B_APP[l].moments.cvcheck, cta: ONDA_B_APP[l].moments.cta, href: appPath(l, "/billing") } : null}
      name={account.name ?? ""}
      email={account.email}
      roles={roles}
      fields={fields}
      countries={countries}
      languages={languages}
      cvChecksLeft={ent.cvChecksLeft}
      hasProfileCv={!!kept}
      humanReviewHref={review ? appPath(l, "/human-review") : null}
      cvs={{
        viewable,
        canEdit: ent.can("cvVersions", "edit"),
        rows: cv?.rows ?? [],
        ai: cv?.ai ?? { visible: false, enabled: false, can: false, trialBlocked: false, quotaLeft: 0, quotaLimit: 0, consented: false },
        timeZone: account.timezone,
        exportBase: appPath(l, "/cv"),
        jobsHref: appPath(l, "/jobs"),
        billingHref: appPath(l, "/billing"),
        contact: { name: account.name || undefined, email: account.email },
        createPrefill,
        accountKey: account.id,
      }}
      openCheck={search.get("check") === "1"}
      wizard={wizardRows(l, answers ?? { goal: null, startWhen: null, experience: null, equipment: null }, skillNames, {
        roles: data.preferences.targetRoles.map((s) => labels.roles[s] ?? s),
        field: data.preferences.targetField ? (labels.fields[data.preferences.targetField] ?? data.preferences.targetField) : null,
        minHourlyUsd: data.preferences.minHourlyUsd,
        hoursPerWeek: data.preferences.hoursPerWeek,
        timezones: data.preferences.timezones,
        workAuth: data.eligibility.workAuth.map((x) => x.country).filter(Boolean),
      })}
      currentMonth={accountToday(account.timezone).slice(0, 7)}
    />
  );
}

/** Profile fields that the wizard also covers (kept for older accounts and the editor): shown merged, never twice. */
type LegacyPrefs = { roles: string[]; field: string | null; minHourlyUsd: number | null; hoursPerWeek: number | null; timezones: string[]; workAuth: string[] };

/**
 * APP-544/546 · Perfil › O que procuras: one view grouped like the wizard sections, each with its "Rever" link (QA I4).
 * Older profile fields are merged into their wizard equivalents (role types + free titles → Funções; the old hourly rate →
 * the hourly minimum when no new one was given; old work permits → Podes trabalhar em), so no label appears twice.
 */
function wizardRows(
  l: ReturnType<typeof appLocale>,
  a: { goal: string | null; goals?: unknown; goalMain?: string | null; workTypes?: unknown; workTypeMain?: string | null; targetTitles?: unknown; sectorsSeek?: unknown; sectorsAvoid?: unknown; startWhen: string | null; experience: string | null; equipment: unknown; country?: string | null; workplaces?: unknown; remoteScope?: unknown; tzRange?: unknown; cities?: unknown; maxDistanceKm?: unknown; nationalities?: unknown; workCountries?: unknown; relocate?: unknown; relocateCountries?: unknown; relocateWhen?: unknown; visaNeed?: unknown; remoteAbroad?: unknown; seniority?: unknown; profession?: string | null; secondaryAreas?: unknown; educationLevel?: unknown; situation?: unknown; searchingFor?: unknown; minPay?: unknown; noticePeriod?: unknown; schedules?: unknown; companySizes?: unknown; inclusiveHints?: unknown },
  skills: string[] = [],
  legacy: LegacyPrefs = { roles: [], field: null, minHourlyUsd: null, hoursPerWeek: null, timezones: [], workAuth: [] },
) {
  const w = WIZARD_V2_COPY[l];
  const pv = PROFILE_V2_COPY[l];
  const pc = PROFILE_COPY[l];
  const goals = goalsOf(a);
  const main = mainGoal(a);
  const types = asWorkTypes(a.workTypes);
  const typeMain = mainWorkType(a);
  const titles = asTitles(a.targetTitles);
  const seek = asSectors(a.sectorsSeek);
  const avoid = asSectors(a.sectorsAvoid);
  const start = asStart(a.startWhen);
  const exp = asExperience(a.experience);
  const equip = equipmentAnswer(a.equipment);
  const withMain = <T extends string>(list: T[], m: T | null, label: (x: T) => string) =>
    list.length ? list.map((x) => (list.length > 1 && x === m ? `${label(x)} (${w.summary.main})` : label(x))).join(", ") : null;
  const places = asWorkplaces(a.workplaces);
  const scope = asScope(a.remoteScope);
  const tz = asTzRange(a.tzRange);
  const cities = asCities(a.cities);
  const dist = asDistance(a.maxDistanceKm);
  const nats = asCountries(a.nationalities);
  const work = [...new Set([...asWorkCountries(a.workCountries), ...legacy.workAuth.map((x) => x.toUpperCase())])];
  const reloc = asRelocate(a.relocate);
  const relocTo = asCountries(a.relocateCountries);
  const relocWhen = asRelocateWhen(a.relocateWhen);
  const visa = asVisaNeed(a.visaNeed);
  const region = (x: string) => (x === "worldwide" ? w.where.remote.worldwide : x === "EU" || x === "EEA" || x === "SCHENGEN" ? w.where.workAuth.regions[x] : (regionName(x, l) ?? x));
  const list = (xs: string[]) => (xs.length ? xs.map(region).join(", ") : null);
  const graph = { goals, workTypes: types, workplaces: places, cities, country: a.country ?? null, nationalities: nats, workCountries: work, remoteScope: scope };
  const level = asSeniority(a.seniority);
  const areaList = asAreas(a.secondaryAreas);
  const edu = asEducation(a.educationLevel);
  const sit = asSituation(a.situation);
  const searching = asSearching(a.searchingFor);
  const notice = asNotice(a.noticePeriod);
  const sched = schedulesAnswer(a.schedules);
  const sizes = asCompanySizes(a.companySizes);
  const mins = asMinPay(a.minPay);
  // The old hourly rate (US$/h) is the hourly minimum when the wizard's one was not given.
  if (!mins.hourly && legacy.minHourlyUsd != null) mins.hourly = { amount: legacy.minHourlyUsd, period: "HOUR", currency: "USD" };
  const money = (n: number, cur: string) => new Intl.NumberFormat(l === "en" ? "en-GB" : l === "pt" ? "pt-PT" : "es-ES", { style: "currency", currency: cur, maximumFractionDigits: 2 }).format(n);
  const payParts = WORK_TYPES.filter((k) => mins[k]).map((k) => {
    const m = mins[k]!;
    return `${w.workTypes.options[k]}: ${m === "undisclosed" ? w.summary.undisclosed : `${money(m.amount, m.currency)}/${w.pay.period[m.period]}`}`;
  });
  const at = (section: "search" | "where" | "experience" | "conditions" | "result") => appPath(l, `/onboarding?step=${(section === "result" ? "access" : firstStepOf(section, graph)) ?? "goals"}`);
  const roleText = [...legacy.roles, ...titles].join(", ");
  type R = { label: string; value: string | null };
  const groups: { title: string; href: string; rows: R[] }[] = [
    {
      // Not "O que procuras" again: that is the title of the whole block.
      title: w.summary.searchGroup,
      href: at("search"),
      rows: [
        { label: w.summary.goals, value: withMain(goals, main, (g) => w.goal.options[g]) },
        { label: w.summary.workTypes, value: withMain(types, typeMain, (t) => w.workTypes.options[t]) },
        { label: w.summary.titles, value: roleText || null },
        ...(legacy.field ? [{ label: pv.wants.field, value: legacy.field }] : []),
        { label: w.summary.sectorsSeek, value: seek.length ? seek.map((x) => w.sectors.options[x]).join(", ") : null },
        { label: w.summary.sectorsAvoid, value: avoid.length ? avoid.map((x) => w.sectors.options[x]).join(", ") : null },
      ],
    },
    {
      title: w.sections.where,
      href: at("where"),
      rows: [
        { label: pc.elig.country, value: a.country ? (regionName(a.country, l) ?? a.country) : null },
        { label: w.summary.workplaces, value: places.length ? places.map((x) => w.where.workplace.options[x]).join(", ") : null },
        { label: w.summary.remoteScope, value: list(scope) },
        // The wizard's time-zone answer replaces the old free list; the old list shows only without it.
        { label: w.summary.tz, value: tz ? w.where.remote.tz[tz] : legacy.timezones.length ? legacy.timezones.join(", ") : null },
        { label: w.summary.cities, value: cities.length ? `${cities.map((x) => (x.country ? `${x.city} (${regionName(x.country, l) ?? x.country})` : x.city)).join(", ")}${dist ? ` · ${w.where.cities.distance[String(dist) as "10"]}` : ""}` : null },
        { label: w.summary.nationalities, value: list(nats) },
        { label: w.summary.workCountries, value: list(work) },
        { label: w.summary.move, value: reloc ? `${w.where.move.relocate[reloc]}${reloc === "countries" && relocTo.length ? `: ${list(relocTo)}` : ""}${reloc !== "no" && relocWhen ? ` · ${w.where.move.when[relocWhen]}` : ""}` : null },
        { label: w.summary.visa, value: visa ? w.where.move.visa[visa] : null },
        { label: w.summary.remoteAbroad, value: typeof a.remoteAbroad === "boolean" ? (a.remoteAbroad ? w.summary.yes : w.summary.no) : null },
      ],
    },
    {
      title: w.sections.experience,
      href: at("experience"),
      rows: [
        { label: w.summary.profession, value: a.profession?.trim() || null },
        { label: w.summary.seniority, value: level ? w.seniority.options[level] : null },
        { label: w.summary.areas, value: areaList.length ? areaList.map((x) => `${x.label} · ${w.areas.levels[x.level]}`).join(", ") : null },
        { label: w.summary.experience, value: exp ? w.exp.options[exp] : null },
        { label: w.summary.education, value: edu ? w.education.options[edu] : null },
        { label: w.summary.skills, value: skills.length ? skills.join(", ") : null },
        { label: w.summary.situation, value: sit ? `${w.situation.options[sit]}${searching ? ` · ${w.summary.searching} ${w.situation.searching[searching].toLowerCase()}` : ""}` : null },
        { label: w.summary.start, value: start ? w.avail.start[start] : null },
        ...(sit === "employed" ? [{ label: w.summary.notice, value: notice ? w.avail.notice[notice] : null }] : []),
      ],
    },
    {
      title: w.sections.conditions,
      href: at("conditions"),
      rows: [
        { label: w.summary.pay, value: payParts.length ? payParts.join(" · ") : null },
        { label: pv.wants.hours, value: legacy.hoursPerWeek != null ? pv.wants.hoursValue.replace("{n}", String(legacy.hoursPerWeek)) : null },
        { label: w.summary.schedules, value: sched == null ? null : sched.length ? sched.map((x) => w.avail.schedules[x]).join(", ") : w.summary.schedulesNone },
        { label: w.summary.equipment, value: equip == null ? null : equip.length ? equip.map((e) => w.equip.options[e]).join(", ") : w.summary.equipNone },
        { label: w.summary.companySizes, value: sizes.length ? sizes.map((x) => w.company.options[x]).join(", ") : null },
      ],
    },
    {
      title: w.stepTitles.access,
      href: at("result"),
      rows: [{ label: w.summary.inclusive, value: typeof a.inclusiveHints === "boolean" ? (a.inclusiveHints ? w.summary.yes : w.summary.no) : null }],
    },
  ];
  // APP-550: CC BY 4.0 attribution when the profession or an area came from ESCO.
  // V9 QA M5: skills can be ESCO-derived too, so any skill also shows it.
  const escoNote = a.profession || areaList.length || skills.length ? ESCO_ATTRIBUTION[escoLocale(l)] : null;
  const profession = typeof a.profession === "string" && a.profession.trim() ? a.profession.trim() : null;
  return { groups, reviewLabel: w.summary.review, experience: exp ? w.exp.options[exp] : null, none: w.summary.none, escoNote, profession };
}
