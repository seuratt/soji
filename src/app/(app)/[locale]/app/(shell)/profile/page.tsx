import { createHash } from "node:crypto";
import { currentAccess } from "@/lib/app/entitlements-server";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { PROFILE_COPY } from "@/lib/app/copy-profile";
import { loadProfile, syncAcademyCertificates } from "@/lib/app/profile-load";
import { ProfileEditor } from "@/components/app/profile-editor";
import { ROLE_TYPES, TARGET_FIELDS } from "@/lib/cv/constants";
import { roleLabels } from "@/lib/app/role-labels";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { intlLocale } from "@/lib/app/money";

export const dynamic = "force-dynamic";

const LANGUAGE_CODES = ["en", "pt", "es", "fr", "de", "it", "nl", "pl", "ro", "ru", "uk", "tr", "ar", "he", "hi", "bn", "ur", "zh", "ja", "ko", "id", "vi", "th", "sv", "da", "no", "fi", "el", "cs", "hu", "ca", "tl", "sw"];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: PROFILE_COPY[appLocale((await params).locale)].title };
}

/** Professional profile (APP-061). Free plan: edits country and languages only; the rest is shown read-only. */
export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const c = PROFILE_COPY[l];
  await syncAcademyCertificates(account.id, c.skills.academy).catch(() => {});
  const { data, percent } = await loadProfile(account.id);

  const country = new Intl.DisplayNames([intlLocale(l)], { type: "region" });
  const lang = new Intl.DisplayNames([intlLocale(l)], { type: "language" });
  const coll = new Intl.Collator(intlLocale(l));
  const countries = COUNTRY_CODES.map((code) => ({ code, name: country.of(code) ?? code })).sort((a, b) => coll.compare(a.name, b.name));
  const languages = LANGUAGE_CODES.map((code) => ({ code, name: lang.of(code) ?? code })).sort((a, b) => coll.compare(a.name, b.name));
  const labels = roleLabels(l);
  const roles = ROLE_TYPES.map((slug) => ({ slug, label: labels.roles[slug] ?? slug }));
  const fields = TARGET_FIELDS.map((slug) => ({ slug, label: labels.fields[slug] ?? slug }));

  return (
    <ProfileEditor
      // QA B-02: new server data (after an import) remounts the editor, so every tab shows it and the dialog closes.
      key={createHash("sha1").update(JSON.stringify(data)).digest("hex")}
      data={data}
      c={c}
      paid={ent.can("profile", "edit")}
      percent={percent}
      roles={roles}
      fields={fields}
      countries={countries}
      languages={languages}
      billingHref={appPath(l, "/billing")}
      file={APP_COPY[l].file}
    />
  );
}
