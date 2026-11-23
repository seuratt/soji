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

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: SETTINGS_COPY[appLocale((await params).locale)].title };
}

/** Settings (APP-130): name, language, time zone, e-mail choices, download data, delete account. Any plan. */
export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const prefs = readEmailPrefs(account.emailPrefs);
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : ["Europe/Lisbon", "UTC"];
  // Public expert profile (spec 2026-11-18 §8): only while its switch is on and the plan is paid.
  const pp = (await getAppSettings()).publicProfileEnabled && ent.paid;
  return (
    <div className="flex flex-col gap-6">
    <SettingsForm
      c={SETTINGS_COPY[l]}
      email={account.email}
      initial={{ name: account.name, locale: appLocale(account.locale), timezone: account.timezone, reminders: prefs.reminders, weeklyMatch: prefs.weeklyMatch, newsletter: account.newsletterOptIn }}
      timezones={zones.includes(account.timezone) ? zones : [account.timezone, ...zones]}
      exportHref={appPath(l, "/settings/export")}
      basePathFor={{ en: appPath("en"), pt: appPath("pt"), es: appPath("es") }}
      proFeatures={ent.paid}
    />
    <SupportLink locale={l} />
    {pp && (
      <PublicProfileCard
        c={PUBLIC_PROFILE_COPY[l]}
        initial={{ on: account.publicOn, slug: account.publicSlug ?? slugify(account.name), name: account.publicName === "FULL" ? "FULL" : "INITIALS", index: account.publicIndex }}
        siteBase={SITE_URL}
      />
    )}
    </div>
  );
}
