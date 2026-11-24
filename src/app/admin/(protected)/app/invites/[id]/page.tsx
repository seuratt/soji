import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/admin/page-header";
import { SectionCard } from "@/components/admin/section-card";
import { parseAccountsReturn } from "@/lib/admin/account-support-navigation";
import { accountsHref, type AccountsParams } from "@/lib/admin/app-accounts-config";
import { readAdminInvitation } from "@/lib/admin/app-invitations";
import { isAppAdmissionsOpen } from "@/lib/app/settings";
import { InvitationPill, InvitationTimestamp, invitationKindLabel } from "../../invitation-presentation";
import { ResendInvite, WithdrawOffer } from "../../invite-controls";

const offerLabel: Record<string, string> = {
  OFFERED: "Oferecido, a aguardar aceitação", APPLIED: "Aplicado na aceitação", LAPSED: "Expirou antes da aceitação",
  SUSPENDED: "Suspenso: conflito na aceitação (trial, subscrição, pagamento ou outra oferta)", WITHDRAWN: "Retirado pela equipa",
};

export const dynamic = "force-dynamic";

export default async function InviteDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<AccountsParams> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const invite = await readAdminInvitation(id);
  const back = parseAccountsReturn(query.back) ?? accountsHref({ scope: "invites" });
  const canResend = invite.state !== "PENDING" && invite.state !== "ACCEPTED";
  const intake = canResend && await isAppAdmissionsOpen();

  return (
    <div lang="pt-PT" className="flex flex-col gap-6">
      <Link className="flex min-h-11 w-fit items-center gap-2 rounded-sm text-sm underline underline-offset-4" href={back} prefetch={false}>
        <ArrowLeft className="size-4" aria-hidden /> Voltar a Contas
      </Link>
      <PageHeader title={invite.name || "Convite"} description={invite.email} actions={<InvitationPill state={invite.state} />}
        className="[&_p]:wrap-anywhere" />
      {query.existing === "1" && <p role="status" className="text-sm">Este endereço já tem um convite. A ficha mostra o estado atual.</p>}
      <SectionCard title="Convite" description={invitationKindLabel(invite.kind)}>
        <dl className="grid gap-2 text-sm">
          <div className="flex justify-between gap-3"><dt>Criado em</dt><dd><InvitationTimestamp value={invite.createdAt} /></dd></div>
          <div className="flex justify-between gap-3"><dt>Última tentativa</dt><dd><InvitationTimestamp value={invite.attemptedAt} /></dd></div>
          <div className="flex justify-between gap-3"><dt>Validade do link</dt><dd><InvitationTimestamp value={invite.expiresAt} /></dd></div>
          <div className="flex justify-between gap-3"><dt>Aceite em</dt><dd><InvitationTimestamp value={invite.acceptedAt} /></dd></div>
        </dl>
        {invite.state === "FAILED" && <p role="status" className="text-sm">O serviço de email falhou. Podes reenviar o convite com um novo link.</p>}
        {invite.state === "UNKNOWN" && <p role="status" className="text-sm">O envio não foi confirmado. Se reenviares o convite, o link anterior deixa de funcionar.</p>}
        <div className="flex flex-wrap gap-3">
          {canResend && intake && <ResendInvite key={invite.revision} id={invite.id} revision={invite.revision} />}
          {invite.account && <Button asChild variant="outline"><Link href={`/admin/app/${invite.account.id}`} prefetch={false}>Abrir ficha da conta</Link></Button>}
        </div>
        {canResend && !intake && <p className="text-sm text-muted-foreground">As novas adesões estão suspensas.</p>}
      </SectionCard>
      {invite.grantState && <SectionCard title="PRO oferecido" description="30 dias a contar da aceitação, sem cobrança nem renovação.">
        <dl className="grid gap-2 text-sm">
          <div className="flex justify-between gap-3"><dt>Estado</dt><dd className="text-right">{offerLabel[invite.grantState] ?? invite.grantState}</dd></div>
          <div className="flex justify-between gap-3"><dt>Lugar reservado até</dt><dd><InvitationTimestamp value={invite.grantUntil} /></dd></div>
          <div className="flex justify-between gap-3"><dt>Motivo</dt><dd className="text-right wrap-anywhere">{invite.grantReason ?? "—"}</dd></div>
          <div className="flex justify-between gap-3"><dt>Pedido</dt><dd className="text-right wrap-anywhere">{invite.grantTicket ?? "—"}</dd></div>
          <div className="flex justify-between gap-3"><dt>Oferecido por</dt><dd className="text-right wrap-anywhere">{invite.grantBy ?? "—"}</dd></div>
        </dl>
        {invite.grantState === "OFFERED" && !invite.acceptedAt && <WithdrawOffer id={invite.id} />}
      </SectionCard>}
    </div>
  );
}
