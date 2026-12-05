import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { prisma } from "@/lib/prisma";
import { JOB_MATCH_KEY, isMatchOn } from "@/lib/job-match/settings";
import { MATCH_EVENTS, matchEventTotals } from "@/lib/job-match/events";
import { setJobMatchSwitch } from "../../app-actions";

/** "A tua compatibilidade com esta vaga": the switch and its first-party counters over the last 28 days (no A/B test). */
export async function JobMatchCard() {
  const [row, totals] = await Promise.all([
    prisma.appSetting.findUnique({ where: { key: JOB_MATCH_KEY }, select: { value: true } }).catch(() => null),
    matchEventTotals(28).catch(() => null),
  ]);
  const on = isMatchOn(row?.value);
  const n = (ev: (typeof MATCH_EVENTS)[number]) => totals?.[ev] ?? 0;
  return <section id="job-match" lang="pt-PT" className="scroll-mt-24"><SectionCard title="Compatibilidade na ficha de vaga"
    description="Cartão “A tua compatibilidade com esta vaga” nas fichas (SOJI, Tech & Startups, Worldwide) e linha no popup Candidatar. Regras fixas, sem IA; o CV não é guardado. Todos veem (sem A/B)."
    action={<StatusPill tone={on ? "success" : "neutral"}>{on ? "Ligado" : "Desligado"}</StatusPill>}>
    <dl className="grid gap-2 text-sm sm:grid-cols-4">
      <div><dt className="text-muted-foreground">Aberturas (28 d)</dt><dd className="font-medium">{n("match_card_click")}</dd></div>
      <div><dt className="text-muted-foreground">Do popup</dt><dd className="font-medium">{n("match_popup_click")}</dd></div>
      <div><dt className="text-muted-foreground">Resultados</dt><dd className="font-medium">{n("match_done")}</dd></div>
      <div><dt className="text-muted-foreground">Cliques Pro</dt><dd className="font-medium">{n("pro_cta_click")}</dd></div>
    </dl>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
      <p><span className="font-medium">Cartão e linha no popup:</span> {on ? "ligados" : "desligados"} (as páginas leem o interruptor no máximo 1× por minuto)</p>
      <form action={setJobMatchSwitch}><input type="hidden" name="on" value={String(!on)} />
        <ConfirmSubmit message={on ? "Desligar o cartão de compatibilidade?" : "Ligar o cartão de compatibilidade para todos os visitantes?"} variant={on ? "outline" : "default"}>{on ? "Desligar" : "Ligar"}</ConfirmSubmit></form>
    </div>
  </SectionCard></section>;
}
