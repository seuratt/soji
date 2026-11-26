import { getAppSettings } from "@/lib/app/settings";
import { redirect } from "next/navigation";
import { localizedPath } from "@/lib/seo";
import { headers } from "next/headers";
import { safeNext } from "@/lib/app/auth-helpers";
import { carryUtm } from "@/lib/utm-carry";
import { AppShell } from "@/components/app/app-shell";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { currentAccess } from "@/lib/app/entitlements-server";
import { FEATURES } from "@/lib/app/entitlements";
import { appLogout } from "@/app/actions/app-auth";
import { academyVisible } from "@/lib/academy/gate";
import { TopBanner } from "@/components/app/top-banner";
import { incidentBannerFor } from "@/lib/admin/incidents";

/** Whole days left until `end` (request time; a server component renders once per request). */
const daysUntil = (end: Date | null) => (end ? Math.max(0, Math.ceil((end.getTime() - Date.now()) / 86_400_000)) : null);

/** Signed-in area with the sidebar (APP-021). Signed out → the app sign-in page. */
export default async function ShellLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const { account, ent } = await currentAccess();
  // QA B-08: the proxy passes the requested path (x-app-path), so a deep link (e.g. from a reminder e-mail) survives the sign-in.
  if (!account) {
    const next = safeNext((await headers()).get("x-app-path"));
    // Spec SOJI Pro promo §1: someone signed out opening the app's home sees the public SOJI Pro page (with a sign-in link);
    // deep links (from e-mails) still go to the sign-in page and come back after it.
    // The app home with a query (e.g. a newsletter link with utm_*) is still the home: /pro, keeping the utm_* (traffic plan P0).
    if (!next || /^\/(?:(?:pt|es)\/)?app\/?$/.test(next.split(/[?#]/)[0])) redirect(carryUtm(localizedPath(locale, "pro"), next));
    redirect(appPath(locale, next ? `/login?next=${encodeURIComponent(next)}` : "/login"));
  }
  const copy = APP_COPY[appLocale(locale)];
  // APP-145: only people with a ticket linked to an open incident see its public message. Never blocks the page.
  const incident = await incidentBannerFor(account).catch(() => null);
  const dismiss = { pt: "Fechar aviso", es: "Cerrar aviso", en: "Dismiss notice" }[appLocale(locale)];
  return (
    <AppShell
      locale={locale}
      base={appPath(locale)}
      copy={copy}
      user={{ name: account.name, email: account.email }}
      plan={ent.plan}
      paid={ent.paid}
      granted={ent.granted}
      readOnly={ent.readOnly}
      trialDaysLeft={daysUntil(account.trialEndsAt)}
      locked={FEATURES.filter((f) => !ent.can(f, "view"))}
      hidden={[...((await academyVisible()) ? [] : ["academy"]), ...((await getAppSettings()).interviewEnabled ? [] : ["interview"]), ...((await getAppSettings()).plusEnabled || (await getAppSettings()).packsEnabled ? [] : ["human-review"])]}
      signOut={appLogout}
    >
      {incident && <div className="mb-4"><TopBanner tone="info" dismissKey={incident.key} dismissLabel={dismiss}>{incident.message}</TopBanner></div>}
      {children}
    </AppShell>
  );
}
