import { ondaCOn } from "@/lib/app/onda-c";
import { ONDA_C_COPY } from "@/lib/app/copy-onda-c";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { SETTINGS_COPY } from "@/lib/app/copy-settings";
import { readEmailPrefs } from "@/lib/app/account-data";
import { getAppSettings } from "@/lib/app/settings";
import { PUBLIC_PROFILE_COPY } from "@/lib/app/copy-public-profile";
import { slugify } from "@/lib/app/public-profile";
import { SITE_URL } from "@/lib/site";
import { SettingsScreen } from "@/components/app/v2/screens/settings/settings-screen";
import { applyCopyFor } from "@/lib/app/copy-apply-v2";
import { consentProviders, CV_AI_CONSENT_V2, JOB_PREP_CONSENT_V2 } from "@/lib/app/job-prep/core";
import { cvConsentSettingsFor } from "@/lib/app/copy-cv";
import { SECONDARY_V2_COPY } from "@/lib/app/copy-secondary-v2";
import { gameSwitchOn } from "@/lib/app/gamification/service";
import { appDb } from "@/lib/app/db";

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
  const settings = await getAppSettings();
  const pp = settings.publicProfileEnabled && ent.paid;
  // Codex provider (R2-m7) · any stored consent (either text) is shown with its date and keeps "Retirar consentimento".
  // The text names what that consent covers: the "2026-12-08" text with the switch on → Anthropic and OpenAI; an older
  // consent, or the switch off → the production text (Anthropic only).
  const consentAt = consentProviders(account, true).length ? account.jobPrepConsentAt : null;
  const consentCopy = applyCopyFor(l, settings.aiCodexConsent && (!consentAt || account.jobPrepConsentVersion === JOB_PREP_CONSENT_V2)).consent;
  // R4-M2 · the CV-AI consent (review / other language), shown the same way: its date, the text it covers, "Retirar".
  const cvConsentAt = account.cvAiConsentAt ?? null;
  const cvConsentCopy = cvConsentSettingsFor(l, settings.aiCodexConsent && (!cvConsentAt || account.cvAiConsentVersion === CV_AI_CONSENT_V2));
  const timezones = zones.includes(account.timezone) ? zones : [account.timezone, ...zones];
  const initial = { name: account.name, locale: appLocale(account.locale), timezone: account.timezone, reminders: prefs.reminders, weeklyMatch: prefs.weeklyMatch, tips: prefs.tips, newsletter: account.newsletterOptIn };
  const publicInitial = { on: account.publicOn, slug: account.publicSlug ?? slugify(account.name), name: account.publicName === "FULL" ? ("FULL" as const) : ("INITIALS" as const), index: account.publicIndex };

  // APP-532 A: Definições v2.
  return (
    <SettingsScreen
      c={SETTINGS_COPY[l]}
      locale={l}
      tipsCopy={ondaCOn(settings, account) ? { label: ONDA_C_COPY[l].prefs.tips, hint: ONDA_C_COPY[l].prefs.tipsHint } : null}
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
        ent.paid || consentAt
          ? { at: consentAt ? consentAt.toISOString() : null, t: consentCopy, locale: l }
          : null
      }
      cvAiConsent={ent.paid || cvConsentAt ? { at: cvConsentAt ? cvConsentAt.toISOString() : null, t: cvConsentCopy, locale: l } : null}
    />
  );
}
