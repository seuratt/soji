import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { prisma } from "@/lib/prisma";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { MIN_INDEX_WORDS } from "@/lib/tech-jobs/queries";
import { lisbonWeekKey } from "@/lib/tech-jobs/week";
import { TECH_LIST } from "@/lib/tech-jobs/paths";
import { setTechJobsSwitch } from "../../app-actions";

/** Tech & Startups at a glance: crawl state, volume, clicks this week, and the two switches (spec §15). */
export async function TechJobsCard() {
  const week = lisbonWeekKey();
  const [settings, open, indexable, closed, states, clicks, accounts] = await Promise.all([
    getTechSettings(),
    prisma.techJob.count({ where: { closedAt: null } }),
    prisma.techJob.count({ where: { closedAt: null, words: { gte: MIN_INDEX_WORDS } } }),
    prisma.techJob.count({ where: { closedAt: { not: null } } }),
    prisma.techCrawlState.findMany(),
    prisma.techJobApply.count({ where: { weekKey: week } }),
    prisma.techJobApply.groupBy({ by: ["accountId"], where: { weekKey: week, accountId: { not: null } } }),
  ]).catch(() => [null, 0, 0, 0, [], 0, []] as const);
  if (!settings) return null;
  const when = (d: Date | null) => (d ? new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" }).format(d) : "nunca");
  const toggle = (key: "public" | "limit", on: boolean, label: string, message: string) => (
    <form action={setTechJobsSwitch}><input type="hidden" name="key" value={key} /><input type="hidden" name="on" value={String(!on)} />
      <ConfirmSubmit message={message} variant={on ? "outline" : "default"}>{label}</ConfirmSubmit></form>
  );
  return <section id="tech-jobs" lang="pt-PT" className="scroll-mt-24"><SectionCard title="Tech & Startups"
    description="Vagas remotas lidas dos sites de carreiras das empresas (Greenhouse, Lever, Ashby, Personio, Recruitee duas vezes por dia; Workday de 2 em 2 dias, de madrugada). Fichas indexadas só em inglês e com descrição longa."
    action={<StatusPill tone={settings.publicOn ? "success" : "neutral"}>{settings.publicOn ? "Público" : "Escondido"}</StatusPill>}>
    <dl className="grid gap-2 text-sm sm:grid-cols-2">
      <div><dt className="text-muted-foreground">Vagas abertas</dt><dd className="font-medium">{open} ({indexable} indexáveis)</dd></div>
      <div><dt className="text-muted-foreground">Fechadas</dt><dd className="font-medium">{closed}</dd></div>
      <div><dt className="text-muted-foreground">Cliques esta semana ({week})</dt><dd className="font-medium">{clicks} · {accounts.length} contas</dd></div>
      <div><dt className="text-muted-foreground">Última passagem completa</dt><dd className="font-medium">{states.map((s) => `${s.source}: ${when(s.lastPassAt)}`).join(" · ") || "nunca"}</dd></div>
    </dl>
    <div className="mt-4 grid gap-3 border-t pt-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p><span className="font-medium">Secção pública:</span> {settings.publicOn ? "ligada" : "desligada (404 para o público)"}</p>
        {toggle("public", settings.publicOn, settings.publicOn ? "Esconder secção" : "Publicar secção", settings.publicOn ? "Esconder a secção Tech & Startups?" : "Publicar a secção Tech & Startups e incluí-la no sitemap?")}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p><span className="font-medium">Contador semanal (3 sem conta, 5 com conta):</span> {settings.limitOn ? "ligado" : "desligado"}</p>
        {toggle("limit", settings.limitOn, settings.limitOn ? "Desligar contador" : "Ligar contador", settings.limitOn ? "Desligar o contador semanal?" : "Ligar o contador? Só com os pagamentos da Pro ligados e a frase do cookie na política de privacidade.")}
      </div>
      <p><a href={TECH_LIST} target="_blank" rel="noreferrer" className="underline underline-offset-4">Ver todas as vagas no site</a></p>
    </div>
  </SectionCard></section>;
}
