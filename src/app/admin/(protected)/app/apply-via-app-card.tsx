import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { prisma } from "@/lib/prisma";
import { APPLY_VIA_APP_KEY, isApplyViaAppOn } from "@/lib/apply-via-app";
import { applyAppFunnel } from "@/lib/admin/apply-via-app-stats";
import { setApplyViaAppSwitch } from "../../app-actions";
import { BigStats } from "./jobs-card-parts";

/**
 * Switch apply_via_app (PLANO_NOINDEX_VAGAS_WORLD_TECH_2026-12-14, phase 2) and its funnel over 30 days: modal opened →
 * account created → the job in the App. Read fresh here (no 60 s cache), so the card shows the row as it is now.
 */
export async function ApplyViaAppCard() {
  const [row, funnel] = await Promise.all([
    prisma.appSetting.findUnique({ where: { key: APPLY_VIA_APP_KEY }, select: { value: true } }).catch(() => null),
    applyAppFunnel(30).catch(() => null),
  ]);
  const on = isApplyViaAppOn(row?.value);
  const n = (v: number) => v.toLocaleString("pt-PT");
  return <section id="apply-via-app" lang="pt-PT" className="scroll-mt-24"><SectionCard title="Candidatar pela App"
    description="Nas fichas Worldwide e Tech & Startups, «Candidatar» abre um aviso que leva para a App SOJI (conta grátis com a vaga guardada → assistente → painel da vaga; com sessão, direto ao painel). Sem link para o site da empresa na ficha. As vagas USAJOBS mantêm o link direto (termos da OPM)."
    action={<StatusPill tone={on ? "success" : "neutral"}>{on ? "Ligado" : "Desligado"}</StatusPill>}>
    {funnel ? <BigStats items={[
      { label: "Aviso aberto (30 dias)", value: n(funnel.opened.world + funnel.opened.tech), note: `Worldwide ${n(funnel.opened.world)} · Tech ${n(funnel.opened.tech)}` },
      { label: "Contas criadas", value: n(funnel.accounts), note: `${n(funnel.clicks.register)} cliques em «Criar conta» · ${n(funnel.clicks.login)} em «Já tenho conta» · ${n(funnel.clicks.panel)} em «Abrir na App»` },
      { label: "Vaga na App", value: n(funnel.saved), note: `${n(funnel.applied)} marcaram candidatura feita` },
    ]} /> : <p role="status" className="text-sm">Não foi possível ler os números agora.</p>}
    <div className="grid gap-3 border-t pt-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p><span className="font-medium">Candidatar só pela App:</span> {on ? "ligado" : "desligado (fichas como antes, link para a empresa)"}</p>
        <form action={setApplyViaAppSwitch}><input type="hidden" name="on" value={String(!on)} />
          <ConfirmSubmit message={on ? "Voltar a mostrar o link para o site da empresa nas fichas?" : "Ligar? As fichas Worldwide e Tech deixam de ter link para a empresa (exceto USAJOBS). Só com a App v3 em produção."} variant={on ? "outline" : "default"}>{on ? "Desligar" : "Ligar"}</ConfirmSubmit></form>
      </div>
      <p className="text-xs text-muted-foreground">Cada página lê o interruptor no máximo uma vez por minuto. Compara com os «Cliques por vaga» das semanas anteriores.</p>
    </div>
  </SectionCard></section>;
}
