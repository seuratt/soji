import Link from "next/link";
import { SectionCard } from "@/components/admin/section-card";
import { ResponsiveTable } from "@/components/admin/responsive-table";
import { aiRequestsByAccount, type AiRequestRow } from "@/lib/admin/ai-requests";

const eur = (n: number) => `${n.toFixed(2)} €`;
type Period = "week" | "month" | "total";

/** One period: the number of requests, and under it how they split (preparations per role / CV AI). */
function PeriodCell({ r, p }: { r: AiRequestRow; p: Period }) {
  const prep = r.prep[p];
  const cv = r.cv[p];
  if (!prep && !cv) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-grid justify-items-end">
      <span className="font-semibold tabular-nums">{prep + cv}</span>
      <span className="text-xs text-muted-foreground tabular-nums">{prep} prep · {cv} CV</span>
    </span>
  );
}

/** Pedidos de IA por pessoa (preparação por vaga + CV com IA): esta semana, este mês, total e custo. */
export async function AiRequestsCard({ canOpenAccounts }: { canOpenAccounts: boolean }) {
  const data = await aiRequestsByAccount().catch(() => null);
  if (!data) return <SectionCard title="Pedidos de IA por pessoa"><p role="status" className="text-sm">Não foi possível ler os pedidos agora.</p></SectionCard>;
  const t = data.totals;
  const stats = [
    { label: "Esta semana", value: t.week, note: `desde ${data.week.slice(8, 10)}/${data.week.slice(5, 7)} · ${t.peopleWeek} ${t.peopleWeek === 1 ? "pessoa" : "pessoas"}` },
    { label: "Este mês", value: t.month, note: data.month },
    { label: "Total", value: t.total },
    { label: "Pessoas", value: t.people, note: "já pediram" },
  ];
  return (
    <section id="ai-requests" lang="pt-PT" className="scroll-mt-24">
      <SectionCard title="Pedidos de IA por pessoa"
        description="Preparação por vaga (CV + mensagem) e CV com IA. Quem pediu mais esta semana aparece primeiro."
        info={`Preparação por vaga = CV e mensagem, ou só mensagem. CV com IA = rever, outra língua, criar. Conta todos os pedidos, também os que falharam. A semana é a da quota (segunda a domingo, Lisboa). Custo = chamadas ao fornecedor dessa pessoa, com repetições.`}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-b pb-4 sm:grid-cols-4">
          {stats.map((x) => (
            <div key={x.label} className="grid content-start gap-0.5">
              <dt className="text-sm text-muted-foreground">{x.label}</dt>
              <dd className="text-2xl font-semibold tabular-nums tracking-tight">{x.value}</dd>
              {x.note && <dd className="text-xs text-muted-foreground">{x.note}</dd>}
            </div>
          ))}
        </dl>
        <ResponsiveTable<AiRequestRow> data={data.rows} rowKey={(r) => r.accountId} empty="Ainda ninguém pediu nada à IA."
          columns={[
            { key: "who", header: "Pessoa", primary: true, cell: (r) => (
              <span className="grid min-w-0">
                {canOpenAccounts ? <Link href={`/admin/app/${encodeURIComponent(r.accountId)}`} prefetch={false} className="break-words font-medium underline-offset-4 hover:underline">{r.name}</Link> : <span className="break-words font-medium">{r.name}</span>}
                <span className="break-all text-xs text-muted-foreground">{r.email}</span>
              </span>
            ) },
            { key: "week", header: "Esta semana", align: "right", cell: (r) => <PeriodCell r={r} p="week" /> },
            { key: "month", header: "Este mês", align: "right", cell: (r) => <PeriodCell r={r} p="month" /> },
            { key: "total", header: "Total", align: "right", cell: (r) => <PeriodCell r={r} p="total" /> },
            { key: "failed", header: "Falhados", align: "right", className: "tabular-nums", cell: (r) => r.failed ? <span className="font-medium text-destructive">{r.failed}</span> : <span className="text-muted-foreground">—</span> },
            { key: "cost", header: "Custo mês", align: "right", className: "tabular-nums", cell: (r) => r.monthEur ? eur(r.monthEur) : <span className="text-muted-foreground">—</span> },
            { key: "costTotal", header: "Custo total", align: "right", className: "tabular-nums", cell: (r) => r.totalEur ? eur(r.totalEur) : <span className="text-muted-foreground">—</span> },
          ]} />
      </SectionCard>
    </section>
  );
}
