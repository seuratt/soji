import { prisma } from "@/lib/prisma";
import { appDb } from "@/lib/app/db";
import { accountsWhere } from "@/lib/admin/app-accounts";
import { parseAccountsParams, type AccountsFilters } from "@/lib/admin/app-accounts-config";

/**
 * APP-142 · App segments for Newsletter campaigns. A segment is the Accounts table filter, saved with a version. It only
 * narrows the campaign audience: people still need an active newsletter subscription (and marketing consent for
 * promotional campaigns), so an App account or an invited person never becomes eligible by default. The segment is
 * evaluated again on every send run, so withdrawn consent, bounces (unsubscribed) and erased accounts drop out.
 */
export type AppSegment = {
  filters: Pick<AccountsFilters, "scope" | "q" | "state" | "origin" | "verification">;
  label: string;
  version: number;
  createdAt: string;
  createdBy: string;
};

export function parseAppSegment(raw: unknown): AppSegment | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const s = raw as Record<string, unknown>;
  const f = s.filters && typeof s.filters === "object" ? (s.filters as Record<string, string | undefined>) : {};
  const parsed = parseAccountsParams({ scope: f.scope, q: f.q, state: f.state, origin: f.origin, verification: f.verification });
  if (parsed.scope !== "app" && parsed.scope !== "academy") return undefined;
  return {
    filters: { scope: parsed.scope, q: parsed.q, state: parsed.state, origin: parsed.origin, verification: parsed.verification },
    label: typeof s.label === "string" ? s.label.slice(0, 120) : "Segmento App",
    version: Number.isInteger(s.version) ? (s.version as number) : 1,
    createdAt: typeof s.createdAt === "string" ? s.createdAt : "",
    createdBy: typeof s.createdBy === "string" ? s.createdBy.slice(0, 191) : "",
  };
}

/** Lower-cased e-mails of live accounts in the segment right now. Erased accounts are never included. */
export async function appSegmentEmails(segment: AppSegment, now = new Date()) {
  const filters = { ...parseAccountsParams({}), ...segment.filters };
  const rows = await appDb().academyLearner.findMany({ where: { AND: [accountsWhere(filters, now, true), { deletedAt: null }] }, select: { email: true } });
  return new Set(rows.map((r) => r.email.trim().toLowerCase()));
}

/** Auditable count: who in the segment receives the campaign, and why the others do not. */
export async function appSegmentReport(segment: AppSegment, promotional: boolean, now = new Date()) {
  const emails = await appSegmentEmails(segment, now);
  const subs = emails.size ? await prisma.newsletterSubscriber.findMany({
    where: { email: { in: [...emails] } }, select: { email: true, locale: true, unsubscribedAt: true, marketingConsentAt: true },
  }) : [];
  const byEmail = new Map(subs.map((s) => [s.email.trim().toLowerCase(), s]));
  const report = { accounts: emails.size, eligible: 0, notSubscribed: 0, unsubscribed: 0, noConsent: 0, byLocale: {} as Record<string, number>, computedAt: now.toISOString() };
  for (const email of emails) {
    const s = byEmail.get(email);
    if (!s) report.notSubscribed++;
    else if (s.unsubscribedAt) report.unsubscribed++;
    else if (promotional && !s.marketingConsentAt) report.noConsent++;
    else { report.eligible++; report.byLocale[s.locale || "en"] = (report.byLocale[s.locale || "en"] ?? 0) + 1; }
  }
  return report;
}
