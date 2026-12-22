import { SectionCard } from "@/components/admin/section-card";
import { readProFunnel } from "@/lib/app/pro-funnel";
import { BigStats } from "./jobs-card-parts";

/** Funnel "conta grátis → pagamento" of the last 30 days (PageHit "event/pro/*"). Counts events, not people; starts at its deploy. */
export async function ProFunnelCard() {
  const f = await readProFunnel(30).catch(() => null);
  const n = (v: number) => v.toLocaleString("pt-PT");
  return <section id="pro-funnel" lang="pt-PT" className="scroll-mt-24"><SectionCard title="Do plano ao pagamento (30 dias)"
    description="Quantas vezes o plano ou um limite apareceu, e quantas se carregou em pagar. Conta vezes, não pessoas; inclui as tuas próprias visitas.">
    {f ? <BigStats items={[
      { label: "Viram o plano", value: n(f.plan), note: `Limite semanal ${n(f.limit)} · Sem créditos de IA ${n(f.credits)}` },
      { label: "Carregaram em pagar", value: n(f.click), note: `Mensal ${n(f.byPlan.month)} · 3 meses ${n(f.byPlan.quarter)} · Anual ${n(f.byPlan.year)} · Passe ${n(f.byPlan.pass)}` },
      { label: "Página de pagamento aberta", value: n(f.open), note: f.fail ? `${n(f.fail)} falharam: vê os registos do servidor` : "Sem falhas" },
    ]} /> : <p role="status" className="text-sm">Não foi possível ler os números agora.</p>}
  </SectionCard></section>;
}
