import type { Prisma } from "@prisma/client";
import { notFound } from "next/navigation";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { appDb, usingAppPostgres } from "@/lib/app/db";
import { appAccountEvidence, academyOnlyAccount } from "@/lib/app/account-scope";
import { isAppAdmissionsOpen } from "@/lib/app/settings";
import { invitationState } from "@/lib/app/invitation-status";
import { invitationSummarySelect } from "./app-invitations";
import { effectivePlan, grantActive, WEBHOOK_GRACE_MS } from "@/lib/app/entitlements";
import { parseAccountsParams, type AccountsFilters, type AccountsParams, type accountStates } from "./app-accounts-config";

const paidPlans = ["ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"];
const plansByState = { trial: "TRIAL", active: "ACTIVE", late: "PAST_DUE", ending: "CANCELED_UNTIL_END" } as const;
type AccountState = keyof typeof accountStates;
type Where = Prisma.AcademyLearnerWhereInput;

function stateWhere(state: AccountState, now: Date): Where {
  const cutoff = new Date(now.getTime() - WEBHOOK_GRACE_MS);
  const stripeLive = { plan: { in: paidPlans }, OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gte: cutoff } }] };
  // APP-136: offered PRO is its own state; a live Stripe subscription still wins.
  if (state === "offered") return { proGrantEndsAt: { gt: now }, NOT: stripeLive };
  if (state === "trial") return { plan: "TRIAL", OR: [{ trialEndsAt: null }, { trialEndsAt: { gt: now } }] };
  if (state === "active" || state === "late" || state === "ending") {
    return { plan: plansByState[state], OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gte: cutoff } }] };
  }
  return {
    AND: [
      state === "readonly"
        ? { OR: [{ trialUsedAt: { not: null } }, { proGrantEndsAt: { lte: now } }] }
        : { trialUsedAt: null, proGrantEndsAt: null },
      { OR: [{ proGrantEndsAt: null }, { proGrantEndsAt: { lte: now } }] },
    ],
    OR: [
      { plan: { notIn: ["TRIAL", ...paidPlans] } },
      { plan: "TRIAL", trialEndsAt: { lte: now } },
      { plan: { in: paidPlans }, currentPeriodEnd: { lt: cutoff } },
    ],
  };
}

export function accountsWhere(filters: AccountsFilters, now: Date, canReadInvitations: boolean): Where {
  if (filters.scope === "disabled") return { deletedAt: { not: null } };
  const accepted = { appInvitations: { some: { acceptedAt: { not: null } } } };
  const scope = filters.scope === "academy" ? academyOnlyAccount : appAccountEvidence;
  const conditions: Where[] = [scope];
  if (canReadInvitations) {
    if (filters.scope === "academy") conditions.push({ NOT: accepted });
    else conditions[0] = { OR: [scope, accepted] };
  }
  if (filters.q) {
    const query = filters.q.replace(/[\\%_]/g, c => `\\${c}`);
    const contains = { contains: query, ...(usingAppPostgres() ? { mode: "insensitive" } as const : {}) };
    conditions.push({ OR: [{ name: contains }, { email: contains }] });
  }
  if (filters.state) conditions.push(stateWhere(filters.state, now));
  if (filters.origin === "app") conditions.push({ src: "app" });
  if (filters.origin === "academy") conditions.push({ src: { notIn: ["app", ""] } });
  if (filters.origin === "unknown") conditions.push({ OR: [{ src: null }, { src: "" }] });
  if (filters.verification) conditions.push({ emailVerifiedAt: filters.verification === "confirmed" ? { not: null } : null });
  return { deletedAt: null, AND: conditions };
}

const orderBy = {
  recent: [{ createdAt: "desc" }, { id: "desc" }],
  oldest: [{ createdAt: "asc" }, { id: "asc" }],
  name: [{ name: "asc" }, { id: "asc" }],
  name_desc: [{ name: "desc" }, { id: "desc" }],
  email: [{ email: "asc" }, { id: "asc" }],
  email_desc: [{ email: "desc" }, { id: "desc" }],
} satisfies Record<AccountsFilters["sort"], Prisma.AcademyLearnerOrderByWithRelationInput[]>;

const accountSelect = {
  id: true, name: true, email: true, src: true, createdAt: true, emailVerifiedAt: true,
  plan: true, tier: true, trialEndsAt: true, trialUsedAt: true, currentPeriodEnd: true, stripeSubId: true, checkoutRef: true,
  proGrantEndsAt: true,
} satisfies Prisma.AcademyLearnerSelect;

function summarizeAccount(account: Prisma.AcademyLearnerGetPayload<{ select: typeof accountSelect }>, now: Date) {
  const plan = effectivePlan(account, now);
  const granted = !paidPlans.includes(plan) && grantActive(account, now);
  const state = granted ? "offered" : {
    FREE: account.trialUsedAt || account.proGrantEndsAt ? "readonly" : "free", TRIAL: "trial", ACTIVE: "active", PAST_DUE: "late", CANCELED_UNTIL_END: "ending",
  }[plan] as AccountState;
  const origin = account.src === "app" ? "app" : account.src ? "academy" : "unknown";
  return {
    id: account.id, name: account.name, email: account.email, createdAt: account.createdAt,
    state, origin, verified: account.emailVerifiedAt !== null, hasStripeSubscription: account.stripeSubId !== null, checkoutPending: account.checkoutRef !== null,
    plus: account.tier === "PRO_PLUS" && ["ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"].includes(plan),
  } as const;
}

export async function readAppAccounts(params: AccountsParams) {
  const { actor } = await requireAppAdmin("accounts:manage");
  const filters = parseAccountsParams(params);
  const canViewDisabled = actor.capabilities.has("pilot:admin");
  if (filters.scope === "disabled" && !canViewDisabled) notFound();
  const canReadInvitations = true;
  if (filters.scope === "invites" && !canReadInvitations) notFound();
  const intake = canReadInvitations && await isAppAdmissionsOpen();
  const now = new Date();
  const where = accountsWhere(filters, now, canReadInvitations);
  const common = { canViewDisabled, canViewSupport: actor.capabilities.has("support:operate"), canViewSubscriptions: actor.capabilities.has("billing:read"), canConfigure: actor.capabilities.has("pilot:admin"), canReadInvitations, intake };
  const q = filters.q.replace(/[\\%_]/g, c => `\\${c}`);
  const inviteWhere: Prisma.AppInvitationWhereInput = {
    AND: [
      { OR: [{ accountId: null }, { account: { deletedAt: null } }] },
      ...(q ? [{ OR: [{ name: { contains: q } }, { email: { contains: q } }] }] : []),
    ],
  };


  return appDb().$transaction(async (tx) => {
    if (filters.scope === "invites") {
      const total = await tx.appInvitation.count({ where: inviteWhere });
      const pages = Math.max(1, Math.ceil(total / filters.size));
      const page = Math.min(filters.page, pages);
      const invites = await tx.appInvitation.findMany({
        where: inviteWhere, skip: (page - 1) * filters.size, take: filters.size,
        orderBy: orderBy[filters.sort], select: invitationSummarySelect,
      });
      return {
        ...common, total, pages, filters: { ...filters, page }, rows: [], disabledRows: [],
        inviteRows: invites.map(invite => ({ ...invite, state: invitationState(invite, now) })),
      };
    }
    const total = await tx.academyLearner.count({ where });
    const pages = Math.max(1, Math.ceil(total / filters.size));
    const page = Math.min(filters.page, pages);
    const pagination = { where, skip: (page - 1) * filters.size, take: filters.size };
    const privateRows = filters.scope === "disabled" ? await tx.academyLearner.findMany({
      ...pagination, orderBy: filters.sort === "oldest" ? [{ deletedAt: "asc" }, { id: "asc" }] : [{ deletedAt: "desc" }, { id: "desc" }],
      select: { deletedAt: true },
    }) : [];
    const accounts = filters.scope === "disabled" ? [] : await tx.academyLearner.findMany({
      ...pagination, orderBy: orderBy[filters.sort], select: accountSelect,
    });
    const invitations = canReadInvitations && accounts.length
      ? await tx.appInvitation.findMany({
          where: { accountId: { in: accounts.map(account => account.id) } }, select: invitationSummarySelect,
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        })
      : [];
    const byAccount = new Map(invitations.map(invite => [invite.accountId, invitationState(invite, now)]));
    // APP-139: cadence confirmed by Stripe, only for operators who may read billing.
    const cadence = common.canViewSubscriptions && accounts.length
      ? new Map((await tx.billingState.findMany({ where: { accountId: { in: accounts.map(a => a.id) } }, select: { accountId: true, cadence: true } }))
        .map(b => [b.accountId, b.cadence]))
      : new Map<string, string | null>();
    return {
      ...common, total, pages, filters: { ...filters, page },
      rows: accounts.map(a => ({ ...summarizeAccount(a, now), invitation: byAccount.get(a.id), cadence: cadence.get(a.id) ?? null })), inviteRows: [],
      disabledRows: privateRows.map((row, index) => ({ key: String(index), disabledAt: row.deletedAt! })),
    };
  }, { isolationLevel: "RepeatableRead" });
}
