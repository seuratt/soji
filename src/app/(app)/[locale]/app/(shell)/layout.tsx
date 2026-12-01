import { moneyToolKey, pageReady, readyOverride, screenReady, V2_SCREENS } from "@/lib/app/v2-screens";
import { BackLink } from "@/components/app/v2/ui/page-header";
import { MONEY_V2_COPY } from "@/lib/app/copy-money-v2";
import { redirect } from "next/navigation";
import { localizedPath } from "@/lib/seo";
import { headers } from "next/headers";
import { safeNext } from "@/lib/app/auth-helpers";
import { carryUtm } from "@/lib/utm-carry";
import { AppShell } from "@/components/app/app-shell";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { currentAccess } from "@/lib/app/entitlements-server";
import { createHash } from "node:crypto";
import { readUiTips } from "@/lib/app/ui-tips";
import { FEATURES } from "@/lib/app/entitlements";
import { appLogout } from "@/app/actions/app-auth";
import { academyVisible } from "@/lib/academy/gate";
import { TopBanner } from "@/components/app/top-banner";
import { incidentBannerFor } from "@/lib/admin/incidents";
import { uiQueryFromPath, uiVersion } from "@/lib/app/ui-version";
import { ShellV2Bridge } from "@/components/app/shell-v2-bridge";
import { SHELL_COPY } from "@/lib/app/copy-shell";
import { fmtDate } from "@/lib/app/format";
import { jobPrepUsage } from "@/lib/app/job-prep/service";
import { appDb } from "@/lib/app/db";
import { CLOSED_APPLICATION_STATUSES } from "@/lib/app/entitlements";
import type { ShellNote } from "@/components/app/v2/shell/app-shell-v2";
import { TOOL_FEATURE } from "@/components/app/v2/shell/palette-items";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { BILLING_COPY } from "@/lib/app/copy-billing";
import { appSettingsCached, gameBar, gameView } from "@/lib/app/gamification/service";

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
  const settings = await appSettingsCached();
  const hidden = [...((await academyVisible()) ? [] : ["academy"]), ...(settings.interviewEnabled ? [] : ["interview"]), ...(settings.plusEnabled || settings.packsEnabled ? [] : ["human-review"])];
  const banner = incident && <div className="mb-4"><TopBanner tone="info" dismissKey={incident.key} dismissLabel={dismiss}>{incident.message}</TopBanner></div>;

  // APP-511: the v2 shell when the account sees v2 (same decision as the App root layout).
  if (uiVersion(settings, account, { query: uiQueryFromPath((await headers()).get("x-app-path")) }) === "v2") {
    const lc = appLocale(locale);
    const sc = SHELL_COPY[lc];
    // APP-512: destinations whose v2 screen is live (development: `?v2ready=` override for QA).
    const xPath = (await headers()).get("x-app-path") ?? "";
    const appPathQuery = xPath.includes("?") ? xPath.slice(xPath.indexOf("?") + 1) : "";
    const ready = readyOverride(appPathQuery) ?? V2_SCREENS;
    // APP-525: the Ferramentas pages of Dinheiro get "← Dinheiro" once the v2 Dinheiro page is live. APP-532 B: a tool page
    // whose v2 screen is ready draws its own header with the back link, so the shell adds it only to the ones still in v1.
    const toolKey = moneyToolKey(xPath.split("?")[0] ?? "");
    const moneyBack = screenReady("money", ready) && toolKey != null && !pageReady(toolKey, appPathQuery);
    const tz = account.timezone || undefined;
    const days = daysUntil(account.trialEndsAt);
    const endsAt = ent.granted ? ent.grantEndsAt : account.currentPeriodEnd;
    const planLabel = ent.granted
      ? sc.plan.granted.replace("{date}", endsAt ? fmtDate(endsAt, "list", lc, { timeZone: tz }) : "")
      : ent.plan === "TRIAL"
        ? days === 1 ? sc.plan.trialOne : sc.plan.trial.replace("{days}", String(days ?? 0))
        : ent.paid
          ? endsAt ? sc.plan.pro.replace("{date}", fmtDate(endsAt, "list", lc, { timeZone: tz })) : sc.plan.proNoDate
          : ent.readOnly ? sc.plan.readOnly : sc.plan.free;
    const [active, quota] = await Promise.all([
      appDb().proApplication.count({ where: { accountId: account.id, status: { notIn: CLOSED_APPLICATION_STATUSES } } }).catch(() => 0),
      ent.paid ? jobPrepUsage(account.id, ent, new Date()).catch(() => null) : Promise.resolve(null),
    ]);
    const billing = appPath(locale, "/billing");
    const note: ShellNote = ent.paid
      ? quota && quota.limit ? { kind: "quota", left: quota.left, limit: quota.limit, trial: quota.trial } : { kind: "none" }
      : ent.readOnly
        ? { kind: "readOnly", href: billing }
        // While the set-up banner shows on Today (onboarding not done), the sidebar does not repeat the trial invite (§7).
        : { kind: "free", href: billing, hidden: (account.onboardingStep ?? 0) < 5 };
    return (
      <ShellV2Bridge
        locale={locale}
        base={appPath(locale)}
        copy={copy}
        user={{ name: account.name, email: account.email }}
        planLabel={planLabel}
        note={note}
        upgrade={
          ent.paid
            ? null
            : {
                trialAvailable: !account.trialUsedAt,
                billingHref: billing,
                t: JOBS_COPY[lc].v2.panel.trial,
                errors: BILLING_COPY[lc].errors,
                lockedTools: (Object.keys(TOOL_FEATURE) as (keyof typeof TOOL_FEATURE)[]).filter((k) => !ent.can(TOOL_FEATURE[k]!, "view")),
              }
        }
        counts={{ applications: active, jobsNew: ent.can("alerts", "view") }}
        tips={{ seen: readUiTips(account.uiTips).seen, accountKey: createHash("sha256").update(account.id).digest("hex").slice(0, 16) }}
        hidden={hidden}
        hiddenTabs={hidden}
        ready={ready}
        game={gameBar(await gameView(account.id, account.email, account.timezone, appPath(locale)).catch(() => null))}
        signOut={appLogout}
      >
        {banner}
        {moneyBack && <BackLink href={appPath(locale, "/finance")} label={MONEY_V2_COPY[lc].back} className="v2-money-back" />}
        {children}
      </ShellV2Bridge>
    );
  }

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
      hidden={hidden}
      signOut={appLogout}
    >
      {banner}
      {children}
    </AppShell>
  );
}
