import { appDb } from "@/lib/app/db";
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
import { initialStep } from "@/lib/app/onboarding-v2";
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
    // Kept as they are: the onboarding does not ask about them, so saving step 3 must not erase them.
    timezones: arr<string>(p?.timezones),
    excludedPlatforms: arr<string>(p?.excludedPlatforms),
    workAuth: arr<unknown>(p?.workAuth),
    paymentMethods: arr<unknown>(p?.paymentMethods),
  };
  if ((await currentUiVersion()) === "v2" && pageReady("onboarding", search)) {
    // APP-533: v2 flow. Same steps and actions; the trial wording only when the free week can really start (as on Plano).
    const trialAvailable = settings.appAdmissionsOpen && ent.plan === "FREE" && !ent.granted && !account.trialUsedAt;
    return (
      <OnboardingScreen
        c={ONBOARDING_COPY[l]}
        v={ONBOARDING_V2_COPY[l]}
        pc={PROFILE_COPY[l]}
        stored={account.onboardingStep}
        startStep={initialStep(search.toString(), account.onboardingStep)}
        paid={ent.can("profile", "edit")}
        trialAvailable={trialAvailable}
        locale={l}
        homeHref={appPath(l)}
        billingHref={appPath(l, "/billing")}
        aiNote={settings.cvAiEnabled}
        roles={roleOpts}
        fields={fieldOpts}
        countries={countryOpts}
        languages={languageOpts}
        initial={initialData}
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
        timezones: arr<string>(p?.timezones),
        excludedPlatforms: arr<string>(p?.excludedPlatforms),
        workAuth: arr<unknown>(p?.workAuth),
        paymentMethods: arr<unknown>(p?.paymentMethods),
      }}
    /></>
  );
}
