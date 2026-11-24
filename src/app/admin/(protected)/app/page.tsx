import { requireAppAdmin } from "@/lib/admin/app-access";
import Link from "next/link";
import { redirect } from "next/navigation";
import { accountsHref, parseAccountsParams, type AccountsParams } from "@/lib/admin/app-accounts-config";
import { CreditCard, Hourglass, ListChecks, LogOut, UserPlus, Users } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { KpiCard } from "@/components/admin/kpi-card";
import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { getAppSettings } from "@/lib/app/settings";
import { appAdminStats } from "@/lib/app/admin-stats";
import { saveAppSettings } from "../../app-actions";
import { plusCapacity } from "@/lib/app/plus";
import { AppTabs } from "./app-tabs";
import { PilotIntakeControl } from "./support/pilot-intake-control";
import { AppAccounts } from "./accounts";
import { SupportInbox } from "./support/inbox";
import { AppSubscriptions } from "./subscriptions";

export const dynamic = "force-dynamic";
const eur = (c: number) => new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(c / 100);

/** SOJI App overview for the owner (APP-120): switches, plans, money from Stripe events, cancellations. Subscriber detail = APP-121. */
export default async function AdminAppPage({ searchParams }: { searchParams: Promise<AccountsParams> }) {
  const params = await searchParams;
  if (params.tab === "accounts") return <AppAccounts params={params} />;
  if (params.tab === "support") return <SupportInbox params={params} />;
  const { actor } = await requireAppAdmin("accounts:manage", "support:operate", "billing:read", "pilot:admin");
  const canBilling = actor.capabilities.has("billing:read");
  if (params.tab === "subscriptions") {
    return <AppSubscriptions params={params} canViewSupport={actor.capabilities.has("support:operate")} canViewAccounts={actor.capabilities.has("accounts:manage")} />;
  }
  const canManage = actor.capabilities.has("accounts:manage");
  const canSupport = actor.capabilities.has("support:operate");
  const canConfigure = actor.capabilities.has("pilot:admin");
  const query = parseAccountsParams({ q: params.q }).q;
  if (canManage && query) redirect(accountsHref({ q: query }));
  const [settings, s, plusCap] = await Promise.all([getAppSettings(), appAdminStats(), plusCapacity()]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="SOJI App"
        description="Subscription app at /app. Money figures come from Stripe webhook events (none until billing is live)."
        actions={
          <>
            {canConfigure && <Link href="/admin/app/weekly" className="text-sm underline">Weekly Market Match queue</Link>}
            {canManage && <Link href="/admin/app/pro-list" className="text-sm underline">SOJI Pro founder list</Link>}
            <StatusPill tone={settings.enabled ? "success" : "neutral"}>{settings.enabled ? "App on" : "App off (404 for the public)"}</StatusPill>
          </>
        }
      />

      {(canSupport || canManage || canBilling) && <AppTabs current="overview" canViewSupport={canSupport} canViewAccounts={canManage} canViewSubscriptions={canBilling} />}

      {canConfigure && <SectionCard title="Entradas do piloto" description="Dois interruptores independentes. Nenhum fecha conversas, contas ou sessões que já existem.">
        <PilotIntakeControl which="support" open={settings.supportPilotIntakeOpen} />
        <PilotIntakeControl which="admissions" open={settings.appAdmissionsOpen} />
      </SectionCard>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Seats in use" value={`${s.seatsUsed} / ${settings.seatCap}`} icon={<Users />} info="Trial, paying, pending checkout, offered PRO and invitations that still hold an offer, against the seat cap (spec §9.7, APP-136)." progress={settings.seatCap ? (s.seatsUsed / settings.seatCap) * 100 : 0} />
        <KpiCard label="Received, last 30 days" value={eur(s.revenue30Cents)} icon={<CreditCard />} footer={`${s.payments30} payments · from SubEvent PAID`} />
        <KpiCard label="Trials started, 7 days" value={s.trials7} icon={<UserPlus />} />
        <KpiCard label="Cancellations, 30 days" value={s.cancels30} icon={<LogOut />} />
        <KpiCard label="App accounts" value={s.appAccounts} icon={<Users />} footer={`${s.onboarded} finished onboarding`} />
        <KpiCard label="Waiting list" value={s.waitlist} icon={<Hourglass />} />
        <KpiCard label="Active / past due" value={`${s.plans.ACTIVE} / ${s.plans.PAST_DUE}`} icon={<ListChecks />} footer={`Ending at period end: ${s.plans.CANCELED_UNTIL_END}`} />
        <KpiCard label="Free accounts" value={s.plans.FREE} icon={<Users />} footer={`Includes Academy-only accounts · ${s.offered} with offered PRO (not paying)`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {canConfigure && <SectionCard title="Switches" description="Turning the app on opens /app to everyone. Only with the owner's decision (spec §6).">
          <form action={saveAppSettings} className="grid gap-4">
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>App enabled</b>
                <span className="block text-muted-foreground">Off: /app answers 404 (a signed-in admin still sees it).</span>
              </span>
              <Switch name="enabled" defaultChecked={settings.enabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Sign-up open</b>
                <span className="block text-muted-foreground">Off: new trials go to the waiting list.</span>
              </span>
              <Switch name="signupOpen" defaultChecked={settings.signupOpen} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>CV AI (review + other language)</b>
                <span className="block text-muted-foreground">Off: the buttons say &quot;coming soon&quot; and no request is queued. Turn on only with the CV AI routine tested and the privacy text approved.</span>
              </span>
              <Switch name="cvAiEnabled" defaultChecked={settings.cvAiEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Payments (Stripe checkout + portal)</b>
                <span className="block text-muted-foreground">Off: the Plan page says &quot;payments open soon&quot;. On: real charges with the live SOJI Pro product. Turn on only with VAT/invoicing and the legal texts settled.</span>
              </span>
              <Switch name="billingEnabled" defaultChecked={settings.billingEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Platform status pilot (Outlier, Mercor, micro1)</b>
                <span className="block text-muted-foreground">Closed weekly questions in the app; results only with 5+ answers a week. Turn on when there are users to answer.</span>
              </span>
              <Switch name="pulseEnabled" defaultChecked={settings.pulseEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Interview simulator</b>
                <span className="block text-muted-foreground">Needs the interview routine running (soji-interview-agent). Pro: 3 a week.</span>
              </span>
              <Switch name="interviewEnabled" defaultChecked={settings.interviewEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Public expert profiles</b>
                <span className="block text-muted-foreground">Opt-in profiles at /p/(name). Turn on when there are paying subscribers.</span>
              </span>
              <Switch name="publicProfileEnabled" defaultChecked={settings.publicProfileEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Pro+ plan (human review)</b>
                <span className="block text-muted-foreground">Shows Pro+ on the Plan page. Needs payments on, the Stripe price and your monthly review capacity.</span>
              </span>
              <Switch name="plusEnabled" defaultChecked={settings.plusEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>One-off packs</b>
                <span className="block text-muted-foreground">Interview, CV review, extra Market Match and human review packs. Needs payments on and the Stripe prices.</span>
              </span>
              <Switch name="packsEnabled" defaultChecked={settings.packsEnabled} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <b>Free-week e-mails + founder 3-day window</b>
                <span className="block text-muted-foreground">E-mails 2 days before the free week ends and on days 7–10. Founders who do not pay within 3 days lose the seat (it is never given to anyone else). Off: no e-mails and founders keep their price.</span>
              </span>
              <Switch name="trialEmailsEnabled" defaultChecked={settings.trialEmailsEnabled} />
            </label>
            <div className="grid gap-1.5">
              <Label htmlFor="seatCap">Seat cap (while the weekly Market Match runs on the Claude routine)</Label>
              <Input id="seatCap" name="seatCap" type="number" min={0} defaultValue={settings.seatCap} className="max-w-32" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="plusCapacity">Pro+ human reviews you can do per month</Label>
              <Input id="plusCapacity" name="plusCapacity" type="number" min={0} max={1000} defaultValue={plusCap} className="max-w-32" />
            </div>
            <Button type="submit" className="justify-self-start">
              Save
            </Button>
          </form>
        </SectionCard>}

        <SectionCard title="Why people cancel" description="From the 2-click cancel dialog (APP-043).">
          {s.reasons.length ? (
            <ul className="grid gap-2 text-sm">
              {s.reasons.map((r) => (
                <li key={r.reason} className="flex justify-between">
                  <span>{r.reason}</span>
                  <span className="tabular-nums">{r.n}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No cancellations yet.</p>
          )}
        </SectionCard>
      </div>

    </div>
  );
}
