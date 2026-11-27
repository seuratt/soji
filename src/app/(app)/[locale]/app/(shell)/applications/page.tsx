import { trialPreviewPrice } from "@/lib/pro/account-price";
import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { WORK_COPY } from "@/lib/app/copy-work";
import { ApplicationsBoard, STATUS_TONE, type AppRow } from "@/components/app/applications-board";
import { LockedPreview, Pill } from "@/components/app/states";
import { CardShell } from "@/components/app/card-shell";
import { isStatus } from "@/lib/app/applications";
import { createHash } from "node:crypto";
import { FREE_ACTIVE_APPLICATIONS } from "@/lib/app/entitlements";
import { PLATFORMS_COPY } from "@/lib/app/copy-platforms";
import { ApplicationsScreen } from "@/components/app/v2/screens/applications/applications-screen";
import type { AppRowData } from "@/components/app/v2/screens/applications/application-row";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { readyOverride, screenReady, V2_SCREENS } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APPLICATIONS_COPY[appLocale((await params).locale)].title };
}

/** Applications board (APP-071/072). Free plan: locked preview with sample rows marked as examples. */
export default async function ApplicationsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput & { cv?: string }> }) {
  const { locale } = await params;
  const search = await searchParams;
  const cvParam = typeof search.cv === "string" ? search.cv : undefined;
  const l = appLocale(locale);
  const c = APPLICATIONS_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null; // the shell layout already redirects

  if (!ent.can("applications", "view")) {
    const previewPrice = await trialPreviewPrice(account, l);
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="text-muted-foreground">{c.intro}</p>
        </div>
        <LockedPreview title={c.locked.title} body={c.locked.body} {...previewPrice} href={appPath(l, "/billing")}>
          <CardShell title={c.funnel} bodyClassName="p-0">
            {c.sample.map((t, i) => {
              const s = (["INTERVIEW", "TEST", "NO_REPLY", "OFFER"] as const)[i]!;
              return (
                <div key={t} className="flex items-center gap-3 border-b px-5 py-3.5 last:border-0">
                  <span className="grid size-10 place-items-center rounded-lg bg-muted">–</span>
                  <span className="flex-1">{t}</span>
                  <Pill tone={STATUS_TONE[s]}>{c.status[s]}</Pill>
                </div>
              );
            })}
          </CardShell>
        </LockedPreview>
      </div>
    );
  }

  // APP-519: the v2 grouped list once Candidaturas is marked ready (APP-520 flips V2_SCREENS.applications; development:
  // `?v2ready=applications`). Same data as v1, plus the preparation and next-event fields for the status note.
  if ((await currentUiVersion()) === "v2" && screenReady("applications", readyOverride(toSearchParams(search)) ?? V2_SCREENS)) {
    const apps = await appDb().proApplication.findMany({ where: { accountId: account.id }, orderBy: { lastChangeAt: "desc" }, take: 500 });
    const rows: AppRowData[] = apps
      .filter((a) => isStatus(a.status))
      .map((a) => {
        const internal = a.jobSlug ? `${appPath(l, "/jobs")}?job=${encodeURIComponent(a.jobSlug).replace(/%3A/gi, ":")}` : null;
        return {
          id: a.id,
          title: a.title,
          company: a.company,
          status: a.status as AppRowData["status"],
          lastChangeAt: a.lastChangeAt.toISOString(),
          appliedAt: a.appliedAt?.toISOString() ?? null,
          eventAt: a.eventAt?.toISOString() ?? null,
          eventKind: a.eventKind,
          preparedAt: a.preparedAt?.toISOString() ?? null,
          notes: a.notes,
          href: internal ?? a.externalUrl,
          external: !internal && !!a.externalUrl,
        };
      });
    return (
      <ApplicationsScreen
        rows={rows}
        c={c}
        locale={l}
        now={new Date().toISOString()}
        timeZone={account.timezone}
        free={ent.paid ? null : { max: FREE_ACTIVE_APPLICATIONS }}
        accountKey={createHash("sha256").update(account.id).digest("hex").slice(0, 16)}
        links={{ jobs: appPath(l, "/jobs"), calendar: appPath(l, "/calendar"), interview: ent.paid ? appPath(l, "/interview") : null, exportCsv: appPath(l, "/applications/export"), cvBase: appPath(l, "/cv"), finance: ent.can("finance", "view") ? appPath(l, "/finance") : null }}
        cadences={PLATFORMS_COPY[l].cadences}
      />
    );
  }

  const [apps, versions] = await Promise.all([
    appDb().proApplication.findMany({ where: { accountId: account.id }, orderBy: { lastChangeAt: "desc" }, take: 500 }),
    appDb().cvVersion.findMany({ where: { accountId: account.id }, orderBy: { updatedAt: "desc" }, select: { id: true, label: true } }),
  ]);
  const versionIds = new Set(versions.map((v) => v.id));
  const events = apps.length
    ? await appDb().proApplicationEvent.findMany({ where: { applicationId: { in: apps.map((a) => a.id) } }, orderBy: { at: "asc" } })
    : [];
  const jobPath = (slug: string) => `${l === "en" ? "" : `/${l}`}/jobs/${slug}`;
  const rows: AppRow[] = apps
    .filter((a) => isStatus(a.status))
    .map((a) => ({
      id: a.id,
      title: a.title,
      company: a.company,
      status: a.status as AppRow["status"],
      jobHref: a.jobSlug ? jobPath(a.jobSlug) : a.externalUrl,
      appliedAt: a.appliedAt?.toISOString() ?? null,
      remindAt: a.remindAt?.toISOString() ?? null,
      lastChangeAt: a.lastChangeAt.toISOString(),
      eventAt: a.eventAt?.toISOString() ?? null,
      eventKind: a.eventKind,
      notes: a.notes,
      events: events.filter((e) => e.applicationId === a.id && isStatus(e.to)).map((e) => ({ id: e.id, to: e.to as AppRow["status"], at: e.at.toISOString() })),
      cvVersionId: a.cvVersionId,
      cvMissing: !!a.cvVersionId && !versionIds.has(a.cvVersionId),
    }));

  const cvFilter = typeof cvParam === "string" && cvParam.length <= 40 ? cvParam : null;
  return (
    <ApplicationsBoard
      rows={rows}
      c={c}
      locale={l}
      readOnly={!ent.can("applications", "edit")}
      exportHref={appPath(l, "/applications/export")}
      cvs={versions}
      cvFilter={cvFilter}
      cvHref={appPath(l, "/cv")}
      clearFilterHref={appPath(l, "/applications")}
    />
  );
}
