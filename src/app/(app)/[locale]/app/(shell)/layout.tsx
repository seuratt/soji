import { touchLastSeen } from "@/lib/app/onda-c-server";
import { redirect } from "next/navigation";
import { ondaBFor, trialOfferedFor } from "@/lib/pro/onda-b-server";
import { ONDA_B_APP, withPrices } from "@/lib/pro/onda-b-copy";
import { localizedPath } from "@/lib/seo";
import { headers } from "next/headers";
import { safeNext } from "@/lib/app/auth-helpers";
import { carryUtm } from "@/lib/utm-carry";
import { appLocale, appPath } from "@/lib/app/copy";
import { currentAccess } from "@/lib/app/entitlements-server";
import { createHash } from "node:crypto";
import { readUiTips } from "@/lib/app/ui-tips";
import { appLogout } from "@/app/actions/app-auth";
import { academyVisible } from "@/lib/academy/gate";
import { IncidentBanner } from "@/components/app/v2/shell/incident-banner";
import { incidentBannerFor } from "@/lib/admin/incidents";
import { SHELL_COPY } from "@/lib/app/copy-shell";
import { fmtDate } from "@/lib/app/format";
import { jobPrepUsage } from "@/lib/app/job-prep/service";
import { appDb } from "@/lib/app/db";
import { CLOSED_APPLICATION_STATUSES } from "@/lib/app/entitlements";
import { AppShellV2, type ShellNote } from "@/components/app/v2/shell/app-shell-v2";
import { appSettingsCached, gameBar, gameView } from "@/lib/app/gamification/service";
import { TOOL_FEATURE } from "@/components/app/v2/shell/palette-items";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { BILLING_COPY } from "@/lib/app/copy-billing";
import { BILLING_V2_COPY } from "@/lib/app/copy-billing-v2";
import { invitesModeNow } from "@/lib/app/invites/service";
import { appV3For } from "@/lib/app/ui-v3";
import { CvDraftImport } from "@/components/app/v2/screens/profile/cv-editor/cv-draft-import";
import { AviDraftImport } from "@/components/app/v2/screens/avi/avi-draft-import";
import { AviFlagsProvider } from "@/components/app/v2/screens/avi/avi-flags";
import { pushReady, vapidConfig } from "@/lib/app/avi/push-server";
import { AVI_COPY } from "@/lib/app/copy-avi";
import { PUBLIC_STUDIO_COPY } from "@/lib/app/copy-cv-studio-public";

/** Whole days left until `end` (request time; a server component renders once per request). */
const daysUntil = (end: Date | null) => (end ? Math.max(0, Math.ceil((end.getTime() - Date.now()) / 86_400_000)) : null);

/** Signed-in area with the sidebar (APP-021). Signed out → the app sign-in page. */
/** Onda B: an account without the free week sees "SOJI Pro from 6,90 €" in the side note, not "7 days of Pro for free". */
async function freeNoteOndaB(account: Parameters<typeof ondaBFor>[0], loc: string) {
  const locale = loc === "pt" || loc === "es" ? loc : "en";
  const b = await ondaBFor(account);
  if (!b.on || (await trialOfferedFor(account))) return {};
  const lock = ONDA_B_APP[locale].lock;
  return { title: withPrices(lock.title, locale, b.settings.ondaBAnchor), link: lock.cta };
}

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
  // APP-145: only people with a ticket linked to an open incident see its public message. Never blocks the page.
  // Onda C retention funnel: when the App was last opened (throttled to once an hour, never blocks).
  await touchLastSeen(account.id);
  const incident = await incidentBannerFor(account).catch(() => null);
  const dismiss = { pt: "Fechar aviso", es: "Cerrar aviso", en: "Dismiss notice" }[appLocale(locale)];
  // One AppSetting read per request, shared with the game (APP-554).
  const settings = await appSettingsCached();
  const hidden = [...((await academyVisible()) ? [] : ["academy"]), ...(settings.interviewEnabled ? [] : ["interview"]), ...(settings.plusEnabled || settings.packsEnabled ? [] : ["human-review"]), ...((await invitesModeNow(settings)) === "off" ? ["invites"] : [])];
  const banner = incident && <IncidentBanner tone="info" dismissKey={incident.key} dismissLabel={dismiss}>{incident.message}</IncidentBanner>;

  // APP-511: the v2 shell (since APP-539 the only App UI).
  const lc = appLocale(locale);
  const sc = SHELL_COPY[lc];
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
      : { kind: "free", href: billing, hidden: (account.onboardingStep ?? 0) < 5, ...(await freeNoteOndaB(account, locale)) };
  return (
    <AppShellV2
      locale={locale}
      base={appPath(locale)}
      user={{ name: account.name, email: account.email }}
      planLabel={planLabel}
      note={note}
      paid={ent.paid}
      upgrade={
        ent.paid
          ? null
          : {
              trialAvailable: !account.trialUsedAt && (await trialOfferedFor(account)),
              billingHref: billing,
              t: JOBS_COPY[lc].v2.panel.trial,
              errors: BILLING_COPY[lc].errors,
              startedAuto: BILLING_V2_COPY[lc].startedAuto,
              dateLocale: lc,
              lockedTools: (Object.keys(TOOL_FEATURE) as (keyof typeof TOOL_FEATURE)[]).filter((k) => !ent.can(TOOL_FEATURE[k]!, "view")),
            }
      }
      counts={{ applications: active, jobsNew: ent.can("alerts", "view") }}
      // App v3 (Pedro, 2026-12-13): no first-visit tips at all; the shell mounts no TipsProvider.
      v3={appV3For(settings, account.email)}
      tips={{ seen: readUiTips(account.uiTips).seen, accountKey: createHash("sha256").update(account.id).digest("hex").slice(0, 16) }}
      hidden={hidden}
      // APP-554: flame + XP in the top bar and Progresso in the sidebar (null with the switch off or hidden).
      game={gameBar(await gameView(account.id, account.email, account.timezone, appPath(locale)).catch(() => null))}
      signOut={appLogout}
    >
      {banner}
      {/* Public CV Studio (2026-12-14): a CV written before signing up comes in once. */}
      <CvDraftImport locale={lc} imported={PUBLIC_STUDIO_COPY[lc].imported} failed={PUBLIC_STUDIO_COPY[lc].importFailed} />
      {/* Avi fase 1 (2026-12-15): the public first flight comes in once after sign-up. */}
      {settings.aviOnboarding || process.env.NODE_ENV === "development" ? <AviDraftImport locale={lc} failed={AVI_COPY[lc].import.failed} /> : null}
      {/* Avi fase 3: flags for client screens deep in the App (apply dialog, ceremony). */}
      <AviFlagsProvider flags={{ lesson: settings.aviLesson || process.env.NODE_ENV === "development", pushKey: pushReady(settings) ? vapidConfig()!.publicKey : null, social: settings.aviSocial || process.env.NODE_ENV === "development" }}>{children}</AviFlagsProvider>
    </AppShellV2>
  );
}
