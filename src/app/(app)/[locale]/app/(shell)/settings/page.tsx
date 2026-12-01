import { SupportLink } from "@/components/app/support-link";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { SETTINGS_COPY } from "@/lib/app/copy-settings";
import { readEmailPrefs } from "@/lib/app/account-data";
import { SettingsForm } from "@/components/app/settings-form";

import { getAppSettings } from "@/lib/app/settings";
import { PublicProfileCard } from "@/components/app/public-profile-card";
import { PUBLIC_PROFILE_COPY } from "@/lib/app/copy-public-profile";
import { slugify } from "@/lib/app/public-profile";
import { SITE_URL } from "@/lib/site";
import { SettingsScreen } from "@/components/app/v2/screens/settings/settings-screen";
import { APPLY_V2_COPY } from "@/lib/app/copy-apply-v2";
import { hasJobPrepConsent } from "@/lib/app/job-prep/core";
import { SECONDARY_V2_COPY } from "@/lib/app/copy-secondary-v2";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";
import { gameSwitchOn } from "@/lib/app/gamification/service";
import { appDb } from "@/lib/app/db";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: SETTINGS_COPY[appLocale((await params).locale)].title };
}

/** Settings (APP-130): name, language, time zone, e-mail choices, download data, delete account. Any plan. */
export default async function SettingsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const prefs = readEmailPrefs(account.emailPrefs);
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : ["Europe/Lisbon", "UTC"];
  // Public expert profile (spec 2026-11-18 §8): only while its switch is on and the plan is paid.
  const pp = (await getAppSettings()).publicProfileEnabled && ent.paid;
  const timezones = zones.includes(account.timezone) ? zones : [account.timezone, ...zones];
  const initial = { name: account.name, locale: appLocale(account.locale), timezone: account.timezone, reminders: prefs.reminders, weeklyMatch: prefs.weeklyMatch, newsletter: account.newsletterOptIn };
  const publicInitial = { on: account.publicOn, slug: account.publicSlug ?? slugify(account.name), name: account.publicName === "FULL" ? ("FULL" as const) : ("INITIALS" as const), index: account.publicIndex };

  // APP-532 A: Definições v2 for v2 accounts (V2_PAGES.settings; development: `?v2ready=settings`). Same data and actions.
  if ((await currentUiVersion()) === "v2" && pageReady("settings", toSearchParams(await searchParams))) {
    return (
      <SettingsScreen
        c={SETTINGS_COPY[l]}
        pp={PUBLIC_PROFILE_COPY[l]}
        v={SECONDARY_V2_COPY[l].settings}
        initial={initial}
        email={account.email}
        timezones={timezones}
        exportHref={appPath(l, "/settings/export")}
        helpHref={appPath(l, "/help")}
        basePathFor={{ en: appPath("en"), pt: appPath("pt"), es: appPath("es") }}
        proFeatures={ent.paid}
        publicProfile={pp ? { initial: publicInitial, siteBase: SITE_URL } : null}
        game={
          (await gameSwitchOn(account))
            ? await appDb()
                .proGameState.findUnique({ where: { accountId: account.id }, select: { hidden: true, sound: true, reminderHour: true } })
                .then((st) => ({ prefs: { hidden: st?.hidden ?? false, sound: st?.sound ?? false, reminderHour: st?.reminderHour ?? null }, locale: l }))
            : null
        }
        aiConsent={
          ent.paid || hasJobPrepConsent(account)
            ? { at: hasJobPrepConsent(account) ? account.jobPrepConsentAt!.toISOString() : null, t: APPLY_V2_COPY[l].consent, locale: l }
            : null
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-6">
    <SettingsForm
      c={SETTINGS_COPY[l]}
      email={account.email}
      initial={initial}
      timezones={timezones}
      exportHref={appPath(l, "/settings/export")}
      basePathFor={{ en: appPath("en"), pt: appPath("pt"), es: appPath("es") }}
      proFeatures={ent.paid}
    />
    <SupportLink locale={l} />
    {pp && (
      <PublicProfileCard
        c={PUBLIC_PROFILE_COPY[l]}
        initial={publicInitial}
        siteBase={SITE_URL}
      />
    )}
    </div>
  );
}
