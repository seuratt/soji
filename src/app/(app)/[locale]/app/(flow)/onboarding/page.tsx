import { appDb } from "@/lib/app/db";
import { asAreas } from "@/lib/app/profile-profession";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PREP } from "@/lib/app/copy-preparation";
import { currentAccess } from "@/lib/app/entitlements-server";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { ONBOARDING_COPY } from "@/lib/app/copy-onboarding";
import { PROFILE_COPY } from "@/lib/app/copy-profile";
import { OnboardingFlow } from "@/components/app/onboarding-flow";
import { ROLE_TYPES, TARGET_FIELDS } from "@/lib/cv/constants";
import { roleLabels } from "@/lib/app/role-labels";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { intlLocale } from "@/lib/app/money";
import { getAppSettings } from "@/lib/app/settings";
import { ONBOARDING_V2_COPY } from "@/lib/app/copy-onboarding-v2";
import { OnboardingScreen } from "@/components/app/v2/screens/onboarding/onboarding-screen";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { WIZARD_V2_COPY } from "@/lib/app/copy-wizard-v2";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { BILLING_COPY } from "@/lib/app/copy-billing";
import { asCompanySizes, asEducation, asExperience, asNotice, asSearching, asSectors, asSeniority, asSituation, asStart, asTitles, asWorkType, asWorkTypes, equipmentAnswer, goalsOf, mainGoal, schedulesAnswer } from "@/lib/app/profile-wizard";
import { asMinPay } from "@/lib/app/wizard-pay";
import { initialStep, storedProgress } from "@/lib/app/wizard-graph";
import { asCities, asCountries, asDistance, asRelocate, asRelocateWhen, asScope, asTzRange, asVisaNeed, asWorkCountries, asWorkplaces } from "@/lib/app/wizard-where";
import { CITIES } from "@/lib/jobs/cities";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";

export const dynamic = "force-dynamic";
const LANGUAGE_CODES = ["en", "pt", "es", "fr", "de", "it", "nl", "pl", "ro", "ru", "uk", "tr", "ar", "hi", "zh", "ja", "ko", "id", "vi", "sv"];
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  return { title: (await currentUiVersion()) === "v2" ? ONBOARDING_V2_COPY[l].docTitle : ONBOARDING_COPY[l].steps[0] };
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
  if ((await currentUiVersion()) === "v2" && pageReady("onboarding", search)) {
    // APP-546: the adaptive profile wizard. The trial wording only when the free week can really start (as on Plano).
    const trialAvailable = settings.appAdmissionsOpen && ent.plan === "FREE" && !ent.granted && !account.trialUsedAt;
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
        homeHref={appPath(l)}
        jobsHref={appPath(l, "/jobs")}
        billingHref={appPath(l, "/billing")}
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
  return (
    <><Link className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline" href={appPath(l,"/prepare")}>{PREP[l].viewEligible}<ArrowRight className="size-4" aria-hidden /></Link><OnboardingFlow
      c={ONBOARDING_COPY[l]}
      pc={PROFILE_COPY[l]}
      start={account.onboardingStep >= 5 ? 0 : account.onboardingStep}
      paid={ent.can("profile", "edit")}
      locale={l}
      homeHref={appPath(l)}
      file={APP_COPY[l].file}
      billingHref={appPath(l, "/billing")}
      aiNote={(await getAppSettings()).cvAiEnabled}
      roles={ROLE_TYPES.map((slug) => ({ slug, label: labels.roles[slug] ?? slug }))}
      fields={TARGET_FIELDS.map((slug) => ({ slug, label: labels.fields[slug] ?? slug }))}
      countries={COUNTRY_CODES.map((code) => ({ code, name: country.of(code) ?? code })).sort((a, b) => coll.compare(a.name, b.name))}
      languages={LANGUAGE_CODES.map((code) => ({ code, name: lang.of(code) ?? code })).sort((a, b) => coll.compare(a.name, b.name))}
      initial={{
        targetRoles: arr<string>(p?.targetRoles),
        targetField: p?.targetField ?? null,
        minHourlyUsd: p?.minHourlyUsd ?? null,
        hoursPerWeek: p?.hoursPerWeek ?? null,
        country: p?.country ?? "",
        languages: arr<{ code: string; level: string }>(p?.languages),
      }}
    /></>
  );
}
