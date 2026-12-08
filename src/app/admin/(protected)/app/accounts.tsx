import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronsUpDown } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { SectionCard } from "@/components/admin/section-card";
import { ResponsiveTable, type Column } from "@/components/admin/responsive-table";
import { StatusPill, type Tone } from "@/components/admin/status-pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { readAppAccounts } from "@/lib/admin/app-accounts";
import {
  accountDetailHref, accountOrigins, accountsHref, accountScopes, accountSorts, accountStates, accountVerification,
  type AccountsFilters, type AccountsParams,
} from "@/lib/admin/app-accounts-config";
import { AppTabs } from "./app-tabs";
import { InvitePerson } from "./invite-controls";
import { createCampaignFromSegment } from "../../segment-actions";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { InvitationPill, InvitationTimestamp, invitationKindLabel } from "./invitation-presentation";

type Result = Awaited<ReturnType<typeof readAppAccounts>>;
type Account = Result["rows"][number];
const date = new Intl.DateTimeFormat("pt-PT", { dateStyle: "medium", timeZone: "Europe/Lisbon" });
const number = new Intl.NumberFormat("pt-PT");
const tones: Record<Account["state"], Tone> = {
  free: "neutral", readonly: "neutral", trial: "info", active: "success", late: "warning", ending: "warning", offered: "success",
};
const contrast: Partial<Record<Tone, string>> = {
  neutral: "text-neutral-700 dark:text-neutral-300",
  info: "text-blue-800 dark:text-blue-300", success: "text-green-800 dark:text-green-300",
  warning: "text-amber-900 dark:text-amber-300",
};

function SelectFilter({ name, title, value, options, all, unavailable }: {
  name: string; title: string; value?: string; options: Readonly<Record<string, string>>; all?: string; unavailable?: string;
}) {
  return (
    <div className="grid min-w-0 gap-1.5 text-sm font-medium">
      <label htmlFor={`account-filter-${name}`}>{title}</label>
      <select id={`account-filter-${name}`} name={name} defaultValue={value ?? ""} className="min-h-11 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm">
        {all && <option value="">{all}</option>}
        {Object.entries(options).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        {unavailable && <option disabled>{unavailable}</option>}
      </select>
    </div>
  );
}

function AccountFilters({ filters, canViewDisabled, canReadInvitations }: {
  filters: AccountsFilters; canViewDisabled: boolean; canReadInvitations: boolean;
}) {
  const disabled = filters.scope === "disabled";
  const scopes = {
    app: accountScopes.app, academy: accountScopes.academy,
    ...(canReadInvitations ? { invites: accountScopes.invites } : {}),
    ...(canViewDisabled ? { disabled: accountScopes.disabled } : {}),
  };
  const sorts = disabled ? { recent: accountSorts.recent, oldest: accountSorts.oldest } : accountSorts;
  return (
    <form action="/admin/app" method="get" className="grid gap-3" aria-label="Filtros de contas">
      <input type="hidden" name="tab" value="accounts" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <label className="col-span-2 grid min-w-0 gap-1.5 text-sm font-medium">
          Pesquisar nome ou email
          <Input name="q" type="search" maxLength={120} defaultValue={filters.q} disabled={disabled}
            placeholder="Nome ou email" className="min-h-11" />
        </label>
        <SelectFilter title="Âmbito" name="scope" value={filters.scope} options={scopes} unavailable={canReadInvitations ? undefined : "Convites · indisponíveis"} />
        <SelectFilter title="Ordenar" name="sort" value={filters.sort} options={sorts} />
        {!disabled && filters.scope !== "invites" && <>
          <SelectFilter title="Acesso" name="state" value={filters.state} options={accountStates} all="Todos" />
          <SelectFilter title="Origem" name="origin" value={filters.origin} options={accountOrigins} all="Todas" />
          <SelectFilter title="Verificação" name="verification" value={filters.verification} options={accountVerification} all="Todas" />
        </>}
        <SelectFilter title="Por página" name="size" value={String(filters.size)} options={{ "20": "20", "50": "50", "100": "100" }} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" className="min-h-11">Aplicar filtros</Button>
        <Button asChild variant="ghost" className="min-h-11">
          <Link href={accountsHref()} prefetch={false}>Limpar filtros</Link>
        </Button>
      </div>
    </form>
  );
}

function SortHeader({ filters, label, asc, desc }: {
  filters: AccountsFilters; label: string; asc: AccountsFilters["sort"]; desc: AccountsFilters["sort"];
}) {
  const Icon = filters.sort === asc ? ArrowUp : filters.sort === desc ? ArrowDown : ChevronsUpDown;
  return (
    <Link href={accountsHref({ ...filters, page: 1, sort: filters.sort === asc ? desc : asc })} prefetch={false}
      aria-label={`Ordenar por ${label.toLowerCase()}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-sm underline-offset-4 hover:underline">
      {label}<Icon className="size-3.5 shrink-0" aria-hidden />
    </Link>
  );
}

function accountColumns(filters: AccountsFilters, canReadInvitations: boolean): Column<Account>[] {
  return [
    {
      key: "person", header: "Pessoa", primary: true,
      headerContent: <SortHeader filters={filters} label="Pessoa" asc="name" desc="name_desc" />,
      ariaSort: filters.sort === "name" || filters.sort === "email" ? "ascending"
        : filters.sort === "name_desc" || filters.sort === "email_desc" ? "descending" : undefined,
      className: "min-w-40 whitespace-normal",
      cell: row => (
        <div className="grid max-w-80 gap-0.5 wrap-anywhere">
          {row.name && <span className="font-semibold">{row.name}</span>}
          <span className={row.name ? "text-xs font-normal text-muted-foreground" : "text-sm font-medium"}>{row.email}</span>
        </div>
      ),
    },
    {
      key: "state", header: "Acesso", cell: row => <StatusPill tone={tones[row.state]} className={cn("whitespace-normal text-left", contrast[tones[row.state]])}>
        {row.plus && row.state === "active" ? "PRO+ ativo" : accountStates[row.state]}
      </StatusPill>,
    },
    {
      key: "verification", header: "Verificação",
      cell: row => <StatusPill tone="neutral" className={cn("whitespace-normal text-left", contrast.neutral)}>
        {accountVerification[row.verified ? "confirmed" : "pending"]}
      </StatusPill>,
    },
    { key: "origin", header: "Origem", cell: row => accountOrigins[row.origin] },
    {
      key: "billing", header: "Cobrança", cell: row => row.hasStripeSubscription
        ? <div className="grid gap-0.5"><span>Subscrição registada</span><span className="text-xs text-muted-foreground">{row.cadence === "MONTHLY" ? "Mensal" : row.cadence === "YEARLY" ? "Anual" : "Cadência por confirmar"}</span></div>
        : row.checkoutPending ? "Cobrança por confirmar" : "Sem subscrição",
    },
    ...(canReadInvitations ? [{
      key: "invitation", header: "Convite", cell: (row: Account) => row.invitation ? <InvitationPill state={row.invitation} /> : "—",
    }] : []),
    {
      key: "created", header: "Registo", headerContent: <SortHeader filters={filters} label="Registo" asc="oldest" desc="recent" />,
      ariaSort: filters.sort === "oldest" ? "ascending" : filters.sort === "recent" ? "descending" : undefined,
      cell: row => <time dateTime={row.createdAt.toISOString()}>{date.format(row.createdAt)}</time>,
    },
  ];
}

function AccountsPagination({ data }: { data: Result }) {
  if (!data.total) return null;
  const { filters, total, pages } = data;
  const first = (filters.page - 1) * filters.size + 1;
  const last = Math.min(first + filters.size - 1, total);

  return (
    <nav className="flex flex-wrap items-center justify-between gap-3" aria-label="Paginação das contas">
      <p className="text-sm text-muted-foreground">
        {number.format(first)}–{number.format(last)} de {number.format(total)} · Página {number.format(filters.page)} de {number.format(pages)}
      </p>
      <div className="flex flex-wrap gap-2">
        {filters.page > 1 && <Button asChild variant="outline" className="min-h-11">
          <Link href={accountsHref({ ...filters, page: filters.page - 1 })} prefetch={false}><ArrowLeft aria-hidden /> Anterior</Link>
        </Button>}
        {filters.page < pages && <Button asChild variant="outline" className="min-h-11">
          <Link href={accountsHref({ ...filters, page: filters.page + 1 })} prefetch={false}>Seguinte <ArrowRight aria-hidden /></Link>
        </Button>}
      </div>
    </nav>
  );
}

export async function AppAccounts({ params }: { params: AccountsParams }) {
  const data = await readAppAccounts(params);
  const { filters, total } = data;
  const disabled = filters.scope === "disabled";
  const invites = filters.scope === "invites";
  const empty = invites ? "Nenhum convite corresponde a estes filtros." : "Nenhuma conta corresponde a estes filtros.";
  const back = accountsHref(filters);

  return (
    <div lang="pt-PT" className="flex min-w-0 flex-col gap-4">
      <PageHeader title="Contas" description="Consulta identidades, acessos e convites da SOJI App."
        actions={data.intake && !disabled ? <InvitePerson back={back} /> : undefined} />
      <AppTabs current="accounts" canViewSupport={data.canViewSupport} canViewAccounts canViewSubscriptions={data.canViewSubscriptions} canConfigure={data.canConfigure} />
      <SectionCard title={accountScopes[filters.scope]} action={<span className="text-sm tabular-nums text-muted-foreground">
        {number.format(total)} {invites ? (total === 1 ? "convite" : "convites") : (total === 1 ? "conta" : "contas")}
      </span>}>
        <AccountFilters key={accountsHref({ ...filters, page: 1 })} filters={filters} canViewDisabled={data.canViewDisabled} canReadInvitations={data.canReadInvitations} />
        {!disabled && !invites && <form action={createCampaignFromSegment} className="flex flex-wrap items-end gap-2 border-t pt-3">
          {(["scope", "q", "state", "origin", "verification"] as const).map((k) => <input key={k} type="hidden" name={k} value={filters[k] ?? ""} />)}
          <label className="grid gap-1.5 text-sm font-medium">Nome do segmento
            <Input name="label" maxLength={120} placeholder="Ex.: trials a terminar" className="min-h-11 w-64" />
          </label>
          <ConfirmSubmit message="Criar um rascunho de campanha Newsletter com estes filtros? Só recebem pessoas com subscrição ativa e consentimento de marketing; nada é enviado agora.">Criar campanha com este segmento</ConfirmSubmit>
        </form>}
        {disabled ? (
          <ResponsiveTable data={data.disabledRows} rowKey={row => row.key} empty={empty} columns={[
            { key: "state", header: "Conta", primary: true, cell: () => "Conta desativada" },
            { key: "disabledAt", header: "Desativada em", cell: row => <time dateTime={row.disabledAt.toISOString()}>{date.format(row.disabledAt)}</time> },
          ]} />
        ) : invites ? (
          <ResponsiveTable data={data.inviteRows} rowKey={row => row.id} empty={empty} columns={[
            { key: "person", header: "Pessoa", primary: true, cell: row => <div className="grid gap-0.5 wrap-anywhere">
              {row.name && <span className="font-semibold">{row.name}</span>}<span>{row.email}</span>
            </div> },
            { key: "kind", header: "Tipo de conta", cell: row => invitationKindLabel(row.kind) },
            { key: "state", header: "Convite", cell: row => <InvitationPill state={row.state} /> },
            { key: "sent", header: "Última tentativa", cell: row => <InvitationTimestamp value={row.attemptedAt} /> },
            { key: "accepted", header: "Aceite em", cell: row => <InvitationTimestamp value={row.acceptedAt} /> },
          ]} actionHeader="Ações" actions={row => <Button asChild variant="outline" className="min-h-11">
            <Link href={`/admin/app/invites/${row.id}?${new URLSearchParams({ back })}`} prefetch={false}>Abrir convite</Link>
          </Button>} />
        ) : (
          <ResponsiveTable data={data.rows} rowKey={row => row.id} columns={accountColumns(filters, data.canReadInvitations)} empty={empty}
            actionHeader="Ações" actions={row => <Button asChild variant="outline" className="min-h-11">
              <Link href={accountDetailHref(row.id, filters)} prefetch={false}>Abrir ficha</Link>
            </Button>} />
        )}
        <AccountsPagination data={data} />
      </SectionCard>
    </div>
  );
}
