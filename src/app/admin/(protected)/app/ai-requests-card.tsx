import Link from "next/link";
import { SectionCard } from "@/components/admin/section-card";
import { ResponsiveTable } from "@/components/admin/responsive-table";
import { aiRequestsByAccount, type AiRequestRow } from "@/lib/admin/ai-requests";

const eur = (n: number) => `${n.toFixed(2)} €`;
const trio = (t: { week: number; month: number; total: number }) => (
  <span className="tabular-nums">{t.week} <span className="text-muted-foreground">· {t.month} · {t.total}</span></span>
);

/** Pedidos de IA por pessoa (preparação por vaga + CV com IA): esta semana, este mês, total e custo. */
export async function AiRequestsCard({ canOpenAccounts }: { canOpenAccounts: boolean }) {
  const data = await aiRequestsByAccount().catch(() => null);
  if (!data) return <SectionCard title="Pedidos de IA por pessoa"><p role="status" className="text-sm">Não foi possível ler os pedidos agora.</p></SectionCard>;
  const t = data.totals;
  return (
    <section id="ai-requests" lang="pt-PT" className="scroll-mt-24">
      <SectionCard title="Pedidos de IA por pessoa"
        description={`Preparação por vaga (CV + mensagem) e CV com IA (rever, outra língua, criar). Cada célula: semana ${data.week} · mês ${data.month} · total. Conta todos os pedidos, também os que falharam. Custo = chamadas ao fornecedor dessa pessoa, com repetições.`}>
        <dl className="grid gap-2 text-sm sm:grid-cols-4">
          <div><dt className="text-muted-foreground">Esta semana</dt><dd className="text-lg font-semibold tabular-nums">{t.week} <span className="text-sm font-normal text-muted-foreground">de {t.peopleWeek} pessoas</span></dd></div>
          <div><dt className="text-muted-foreground">Este mês</dt><dd className="text-lg font-semibold tabular-nums">{t.month}</dd></div>
          <div><dt className="text-muted-foreground">Total</dt><dd className="text-lg font-semibold tabular-nums">{t.total}</dd></div>
          <div><dt className="text-muted-foreground">Pessoas que já pediram</dt><dd className="text-lg font-semibold tabular-nums">{t.people}</dd></div>
        </dl>
        <ResponsiveTable<AiRequestRow> data={data.rows} rowKey={(r) => r.accountId} empty="Ainda ninguém pediu nada à IA."
          columns={[
            { key: "who", header: "Pessoa", primary: true, cell: (r) => (
              <span className="grid min-w-0">
                {canOpenAccounts ? <Link href={`/admin/app/${encodeURIComponent(r.accountId)}`} prefetch={false} className="break-words font-medium underline-offset-4 hover:underline">{r.name}</Link> : <span className="break-words font-medium">{r.name}</span>}
                <span className="break-all text-xs text-muted-foreground">{r.email}</span>
              </span>
            ) },
            { key: "prep", header: "Preparações (sem · mês · total)", cell: (r) => trio(r.prep) },
            { key: "cv", header: "CV com IA (sem · mês · total)", cell: (r) => trio(r.cv) },
            { key: "failed", header: "Falhados", align: "right", className: "tabular-nums", cell: (r) => r.failed || "—" },
            { key: "cost", header: "Custo mês · total", align: "right", className: "tabular-nums", cell: (r) => `${eur(r.monthEur)} · ${eur(r.totalEur)}` },
          ]} />
      </SectionCard>
    </section>
  );
}
