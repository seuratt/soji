import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { isStatus } from "@/lib/app/applications";
import { createHash } from "node:crypto";
import { FREE_ACTIVE_APPLICATIONS } from "@/lib/app/entitlements";
import { PLATFORMS_COPY } from "@/lib/app/copy-platforms";
import { ApplicationsScreen } from "@/components/app/v2/screens/applications/applications-screen";
import type { AppRowData } from "@/components/app/v2/screens/applications/application-row";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APPLICATIONS_COPY[appLocale((await params).locale)].title };
}

/** Candidaturas (APP-071/072, v2 APP-519/520). The free plan tracks up to FREE_ACTIVE_APPLICATIONS active ones. */
export default async function ApplicationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const l = appLocale(locale);
  const c = APPLICATIONS_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null; // the shell layout already redirects

  // APP-519: the grouped list, with the preparation and next-event fields for the status note.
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
