import { ondaCFor } from "@/lib/app/onda-c-server";
import { ONDA_C_COPY } from "@/lib/app/copy-onda-c";
import { appDb } from "@/lib/app/db";
import { trialOfferedFor } from "@/lib/pro/onda-b-server";
import { asAreas } from "@/lib/app/profile-profession";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { ONBOARDING_COPY } from "@/lib/app/copy-onboarding";
import { PROFILE_COPY } from "@/lib/app/copy-profile";
import { ROLE_TYPES, TARGET_FIELDS } from "@/lib/cv/constants";
import { roleLabels } from "@/lib/app/role-labels";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { intlLocale } from "@/lib/app/money";
import { getAppSettings } from "@/lib/app/settings";
import { ONBOARDING_V2_COPY } from "@/lib/app/copy-onboarding-v2";
import { OnboardingScreen } from "@/components/app/v2/screens/onboarding/onboarding-screen";
import { WIZARD_V2_COPY } from "@/lib/app/copy-wizard-v2";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { BILLING_COPY } from "@/lib/app/copy-billing";
import { asCompanySizes, asEducation, asExperience, asNotice, asSearching, asSectors, asSeniority, asSituation, asStart, asTitles, asWorkType, asWorkTypes, equipmentAnswer, goalsOf, mainGoal, schedulesAnswer } from "@/lib/app/profile-wizard";
import { asMinPay } from "@/lib/app/wizard-pay";
import { initialStep, storedProgress } from "@/lib/app/wizard-graph";
import { asCities, asCountries, asDistance, asRelocate, asRelocateWhen, asScope, asTzRange, asVisaNeed, asWorkCountries, asWorkplaces } from "@/lib/app/wizard-where";
import { CITIES } from "@/lib/jobs/cities";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";
import { ondaAFor } from "@/lib/app/onda-a-server";
import { improveList, isQuickStep, quickStart } from "@/lib/app/onda-a";
import { ONDA_A_COPY } from "@/lib/app/copy-onda-a";
import { QuickStartScreen } from "@/components/app/v2/screens/onboarding/quick-start-screen";
import { wizardJobDonePath } from "@/lib/app/apply-app-entry";

export const dynamic = "force-dynamic";
const LANGUAGE_CODES = ["en", "pt", "es", "fr", "de", "it", "nl", "pl", "ro", "ru", "uk", "tr", "ar", "hi", "zh", "ja", "ko", "id", "vi", "sv"];
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  return { title: ONBOARDING_V2_COPY[l].docTitle };

}

/** Onboarding (APP-060). Reached after sign-up; can be reopened any time from the home page. */
export default async function OnboardingPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const search = toSearchParams(await searchParams);
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const p = await appDb().proProfile.findUnique({ where: { accountId: account.id } });
  const country = new Intl.DisplayNames([intlLocale(l)], { type: "region" });
  const lang = new Intl.DisplayNames([intlLocale(l)], { type: "language" });
  const coll = new Intl.Collator(intlLocale(l));
  const labels = roleLabels(l);
  const settings = await getAppSettings();
  // Opened for a job (sign-up from "apply through the App", plan phase 2): finishing or leaving the wizard opens that job's panel.
  const jobDone = wizardJobDonePath(search.get("job"));
  const homeHref = appPath(l, jobDone ?? "");
  // Onda A (Pedro 2026-12-13): the 3-step wizard. The full wizard stays one link away ("Melhora o teu match", `?full=1`) and
  // for direct links to its other steps (Perfil "Rever respostas", the visa invite).
  const rawStep = search.get("step");
  if ((await ondaAFor(account)) && search.get("full") !== "1" && (!rawStep || isQuickStep(rawStep))) {
    const [cvFile, skillCount] = await Promise.all([
      appDb().proCvFile.findUnique({ where: { accountId: account.id }, select: { accountId: true } }).catch(() => null),
      appDb().proSkill.count({ where: { accountId: account.id } }),
    ]);
    const roles = arr<string>(p?.targetRoles);
    const workplaces = asWorkplaces(p?.workplaces);
    const has = { cv: !!cvFile, basics: !!p?.country && (roles.length > 0 || !!p?.profession) && workplaces.length > 0 };
    const coll2 = new Intl.Collator(intlLocale(l));
    return (
      <QuickStartScreen
        t={ONDA_A_COPY[l]}
        pc={PROFILE_COPY[l]}
        locale={l}
        startStep={quickStart(search.toString(), has)}
        initial={{ country: p?.country ?? "", profession: p?.profession ?? asTitles(p?.targetTitles)[0] ?? "", roles, workplaces }}
        countries={COUNTRY_CODES.map((code) => ({ code, name: country.of(code) ?? code })).sort((a, b) => coll2.compare(a.name, b.name))}
        roles={ROLE_TYPES.map((slug) => ({ slug, label: labels.roles[slug] ?? slug }))}
        improve={improveList({ languages: p?.languages, skills: skillCount, seniority: p?.seniority, nationalities: p?.nationalities, workCountries: p?.workCountries, remoteScope: p?.remoteScope, minPay: p?.minPay, startWhen: p?.startWhen, sectorsSeek: p?.sectorsSeek, sectorsAvoid: p?.sectorsAvoid })}
        homeHref={homeHref}
        jobsHref={appPath(l, "/jobs")}
        doneHref={jobDone ? homeHref : undefined}
        billingHref={appPath(l, "/billing")}
        fullWizardHref={appPath(l, `/onboarding?full=1${jobDone ? `&job=${encodeURIComponent(search.get("job") ?? "")}` : ""}&step=`)}
        ondaC={(await ondaCFor(account)) ? ONDA_C_COPY[l].wizard : null}
      />
    );
  }
  const roleOpts = ROLE_TYPES.map((slug) => ({ slug, label: labels.roles[slug] ?? slug }));
  const fieldOpts = TARGET_FIELDS.map((slug) => ({ slug, label: labels.fields[slug] ?? slug }));
  const countryOpts = COUNTRY_CODES.map((code) => ({ code, name: country.of(code) ?? code })).sort((a, b) => coll.compare(a.name, b.name));
  const languageOpts = LANGUAGE_CODES.map((code) => ({ code, name: lang.of(code) ?? code })).sort((a, b) => coll.compare(a.name, b.name));
  const initialData = {
    targetRoles: arr<string>(p?.targetRoles),
    targetField: p?.targetField ?? null,
    minHourlyUsd: p?.minHourlyUsd ?? null,
    hoursPerWeek: p?.hoursPerWeek ?? null,
    country: p?.country ?? "",
    languages: arr<{ code: string; level: string }>(p?.languages),
  };
  // APP-546: the adaptive profile wizard. The trial wording only when the free week can really start (as on Plano).
  const trialAvailable = settings.appAdmissionsOpen && ent.plan === "FREE" && !ent.granted && !account.trialUsedAt && (await trialOfferedFor(account));
  const stored = storedProgress(account);
  const goals = goalsOf(p);
  const workTypes = asWorkTypes(p?.workTypes);
  const goalMain = goals.length > 1 ? mainGoal(p) : null;
  const workTypeMain = asWorkType(p?.workTypeMain);
  const where = {
    workplaces: asWorkplaces(p?.workplaces),
    remoteScope: asScope(p?.remoteScope),
    tzRange: asTzRange(p?.tzRange),
    cities: asCities(p?.cities),
    maxDistanceKm: asDistance(p?.maxDistanceKm),
    nationalities: asCountries(p?.nationalities),
    workCountries: asWorkCountries(p?.workCountries),
    relocate: asRelocate(p?.relocate),
    relocateCountries: asCountries(p?.relocateCountries),
    relocateWhen: asRelocateWhen(p?.relocateWhen),
    visaNeed: asVisaNeed(p?.visaNeed),
    remoteAbroad: typeof p?.remoteAbroad === "boolean" ? p.remoteAbroad : null,
  };
  const skillRows = await appDb().proSkill.findMany({ where: { accountId: account.id }, select: { name: true }, orderBy: { id: "asc" } });
  const cityOptions = CITIES.map((x) => ({ city: x.name, country: x.country, label: `${x.name}, ${country.of(x.country) ?? x.country}` })).sort((a, b) => coll.compare(a.label, b.label));
  return (
    <OnboardingScreen
      c={ONBOARDING_COPY[l]}
      v={ONBOARDING_V2_COPY[l]}
      w={WIZARD_V2_COPY[l]}
      pc={PROFILE_COPY[l]}
      stored={stored}
      startStep={initialStep(search.toString(), stored, { goals, workTypes, workplaces: where.workplaces, cities: where.cities, country: p?.country ?? null, nationalities: where.nationalities, workCountries: where.workCountries, remoteScope: where.remoteScope })}
      paid={ent.can("profile", "edit")}
      trialAvailable={trialAvailable}
      trial={JOBS_COPY[l].v2.panel.trial}
      trialErrors={BILLING_COPY[l].errors}
      locale={l}
      homeHref={homeHref}
      jobsHref={appPath(l, "/jobs")}
      billingHref={appPath(l, "/billing")}
      proFeatures={[BILLING_COPY[l].start.features.a, BILLING_COPY[l].start.features.b, BILLING_COPY[l].start.features.c, BILLING_COPY[l].start.features.d]}
      roles={roleOpts}
      fields={fieldOpts}
      countries={countryOpts}
      languages={languageOpts}
      cityOptions={cityOptions}
      initial={{
        ...initialData,
        ...where,
        goals,
        goalMain,
        workTypes,
        workTypeMain: workTypeMain && workTypes.includes(workTypeMain) ? workTypeMain : null,
        targetTitles: asTitles(p?.targetTitles),
        sectorsSeek: asSectors(p?.sectorsSeek),
        sectorsAvoid: asSectors(p?.sectorsAvoid),
        startWhen: asStart(p?.startWhen),
        experience: asExperience(p?.experience),
        equipment: equipmentAnswer(p?.equipment),
        seniority: asSeniority(p?.seniority),
        profession: p?.profession ?? null,
        professionEsco: p?.professionEsco ?? null,
        secondaryAreas: asAreas(p?.secondaryAreas),
        educationLevel: asEducation(p?.educationLevel),
        situation: asSituation(p?.situation),
        searchingFor: asSearching(p?.searchingFor),
        skills: skillRows.map((x) => x.name),
        minPay: asMinPay(p?.minPay),
        noticePeriod: asNotice(p?.noticePeriod),
        schedules: schedulesAnswer(p?.schedules),
        companySizes: asCompanySizes(p?.companySizes),
        inclusiveHints: typeof p?.inclusiveHints === "boolean" ? p.inclusiveHints : null,
      }}
    />
  );
}
