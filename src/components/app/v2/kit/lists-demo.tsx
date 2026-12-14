"use client";

import { LockedStrong } from "@/components/app/v2/screens/jobs/locked-strong";
import { ONDA_A_COPY } from "@/lib/app/copy-onda-a";
import { MatchRingEmpty, MatchRingLocked } from "@/components/app/v2/ui/match-ring";
import * as React from "react";
import { Clock, Ellipsis, ListChecks, Send, Sparkles, UserRoundCheck } from "lucide-react";
import { Button } from "../ui/button";
import { Chip } from "../ui/chip";
import { EligibilityIcon } from "../ui/eligibility-icon";
import { FitScore } from "../ui/fit-score";
import { VisaTag } from "../ui/visa-tag";
import { List } from "../ui/list";
import { Panel } from "../ui/panel";
import { Row, RowIcon, type RowForce } from "../ui/row";
import { Section } from "../ui/section";
import { StatStrip } from "../ui/stat-strip";
import { Banner } from "../ui/banner";
import { CountFilters, StatusDot, categoryDot } from "../ui/count-filters";
import { RowGroup } from "../ui/row-group";
import { BarChart, barChartSummary } from "../ui/bar-chart";
import { ProgressRing } from "../ui/progress-ring";

/**
 * List primitives for the v2 kit (/app/kit, APP-510) and the screenshot bank: Section, List, Row (every element kind and
 * forced state), RowIcon, StatStrip, Chip, EligibilityIcon, Panel. Same look as the prototype's Hoje and Vagas.
 * The click counters are there for QA (row vs inner control).
 */
const KIT_BARS = [
  { key: "2026-09", label: "set", value: 41200, valueText: "412,00 €" },
  { key: "2026-10", label: "out", value: 98340, valueText: "983,40 €" },
  { key: "2026-11", label: "nov", value: 159267, valueText: "1 592,67 €", current: true },
];
const KIT_BARS_12 = ["dez", "jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov"].map((label, i) => {
  const value = [32000, 45000, 41000, 60200, 52000, 71000, 66400, 80000, 58000, 41200, 98340, 159267][i]!;
  return { key: String(i), label, value, valueText: `${(value / 100).toFixed(2).replace(".", ",")} €`, current: i === 11 };
});

export function ListsDemo() {
  const [rowClicks, setRowClicks] = React.useState(0);
  const [controlClicks, setControlClicks] = React.useState(0);
  const [checked, setChecked] = React.useState(false);
  const [earned, setEarned] = React.useState(159267);
  const [stage, setStage] = React.useState<string | null>(null);
  const [openGroups, setOpenGroups] = React.useState<Record<string, boolean>>({ entrevista: true, encerradas: false });
  const eur = (cents: number) => (cents / 100).toLocaleString("pt-PT", { style: "currency", currency: "EUR", useGrouping: "always" } as Intl.NumberFormatOptions);

  return (
    <div className="v2-body" style={{ maxWidth: 760 }}>
      <Section title="Anel de progresso" meta="APP-529 · ProgressRing">
        <List>
          <Row leading={<ProgressRing value={88} />} title="Perfil 88% completo" meta="Faltam as horas por semana · melhora as vagas para ti" actionLabel="Completar" chevron onClick={() => {}} />
        </List>
        <div style={{ display: "flex", gap: 16, alignItems: "center", marginTop: 12 }}>
          <ProgressRing value={0} label="0 % completo" />
          <ProgressRing value={40} label="40 % completo" />
          <ProgressRing value={100} size="lg" label="100 % completo" />
        </div>
      </Section>
      <Section title="Banner e linha de convite" meta="APP-523 · Grátis">
        <Banner aria-label="Configuração da conta" icon={<ListChecks />} title="Configuração: 3 de 5 passos" progress={60} progressLabel="3 de 5 passos" action={{ label: "Continuar", href: "#banner" }} />
        <List>
          <Row title="Avaliador de QA de Folhas de Cálculo" meta={["Mercor", "Mundo", "há 2 dias"]} trailing={<EligibilityIcon status="locked" label="Vês se podes candidatar-te com o Pro" />} chevron href="#vaga" />
          <Row className="v2-row--invite" leading={<RowIcon icon={<Sparkles />} tone="brand" />} title="Porque te servem, e CV + mensagem com IA" meta="No Pro vês a compatibilidade e preparas a candidatura em minutos." actionLabel="7 dias grátis" chevron onClick={() => {}} />
        </List>
      </Section>
      <Section title="Números" meta="StatStrip">
        <StatStrip
          aria-label="Resumo"
          items={[
            { label: "Candidaturas ativas", value: 6, sub: "2 com resposta", href: "#candidaturas" },
            { label: "Entrevistas e testes", value: 2, sub: "próxima ter, 15:00", href: "#entrevistas" },
            { label: "Ganhos de novembro", value: earned, format: eur, progress: Math.min(100, (earned / 200000) * 100), progressLabel: `${Math.round(Math.min(100, (earned / 200000) * 100))} % da meta de 2 000 €`, onClick: () => setEarned((v) => v + 41055) },
          ]}
        />
      </Section>

      <Section title="Para fazer" meta="4 por ordem de urgência" action={<Button variant="link">Ver todas</Button>}>
        <List data-testid="tasks">
          <Row leading={<RowIcon icon={<Send />} tone="warn" />} title="Seguimento: Translator EN to PT" meta={["Mercor", "candidatura há 19 dias sem resposta"]} actionLabel="Escrever" chevron onClick={() => setRowClicks((n) => n + 1)} />
          <Row leading={<RowIcon icon={<Clock />} />} title="Regista as horas de hoje" meta={["3 trabalhos ativos", "basta uma linha"]} actionLabel="Registar" chevron onClick={() => setRowClicks((n) => n + 1)} />
          <Row leading={<RowIcon icon={<Sparkles />} tone="brand" />} title="A preparação para Content Reviewer está pronta" meta={["CV e mensagem", "TELUS Digital"]} chevron href="#preparacao" />
          <Row leading={<RowIcon icon={<UserRoundCheck />} tone="ok" />} title="Perfil completo" meta="Sem ação: linha estática" />
        </List>
      </Section>

      <Section title="Vagas" meta={`linha: ${rowClicks} · controlo: ${controlClicks}`}>
        <List data-testid="jobs">
          <Row
            data-testid="job-row"
            hasControls
            onClick={() => setRowClicks((n) => n + 1)}
            leading={
              <input
                type="checkbox"
                aria-label="Comparar Avaliador de QA"
                checked={checked}
                onChange={(e) => {
                  setChecked(e.target.checked);
                  setControlClicks((n) => n + 1);
                }}
                style={{ width: 22, height: 22 }}
              />
            }
            title="Avaliador de QA de Folhas de Cálculo e Manutenção de Workbooks para equipas"
            meta={["Mercor", <b key="r" className="num" style={{ color: "var(--v2-fg-2)", fontWeight: 550 }}>45–60 US$/h</b>, "Remoto · Mundo", "há 2 dias", <Chip key="n" tone="brand" size="sm">Nova</Chip>]}
            trailing={<EligibilityIcon status="ok" label="Podes candidatar-te" />}
            hoverActions={<Button variant="icon" aria-label="Mais ações" onClick={() => setControlClicks((n) => n + 1)}><Ellipsis /></Button>}
            chevron
          />
          <Row onClick={() => setRowClicks((n) => n + 1)} hasControls title="AI Safety Red Teamer" meta={["Mercor", "60–80 US$/h", "Remoto · Mundo", "há 1 dia"]} trailing={<EligibilityIcon status="warn" label="Confirma no anúncio" />} hoverActions={<Button variant="icon" aria-label="Mais ações"><Ellipsis /></Button>} chevron />
          <Row onClick={() => setRowClicks((n) => n + 1)} title="Staff Product Designer" meta={["Decagon", "Tarifa não indicada", "Híbrido · Lisboa", "há 1 dia"]} trailing={<FitScore score={95} text="95 %" label="Compatibilidade 95 %" tip="Compatibilidade muito alta · 95 %" />} chevron />
          {/* Pedro 14/12: free "Para ti" with 4+ strong matches: the best 2, then the rest blurred. */}
          <LockedStrong count={5} href="#" copy={ONDA_A_COPY.pt.panel} />
          <Row onClick={() => setRowClicks((n) => n + 1)} title="Data Annotator (Spanish)" meta={["Micro1", "20 US$/h", "Remoto · LATAM"]} trailing={<EligibilityIcon status="no" label="Não podes (região)" />} chevron />
          <Row onClick={() => setRowClicks((n) => n + 1)} title="Search Quality Rater · Portugal" meta={["TELUS Digital", "14 €/h", <Chip key="t" size="sm">Tech & Startups</Chip>]} trailing={<EligibilityIcon status="locked" label="Elegibilidade no Pro" />} chevron />
        </List>
      </Section>

      <Section title="Meta longo" meta="1 item quebra; 2+ itens com reticências">
        <List data-testid="long-meta">
          <Row title="Nó único longo" meta="Uma descrição longa que tem de quebrar em várias linhas no telemóvel sem cortar nada no fim nem esconder letras" />
          <Row title="Vários itens com um longo" meta={["Mercor", "Remoto em qualquer país da União Europeia, com horário flexível e pagamento semanal", "há 2 dias"]} />
        </List>
      </Section>

      <Section title="Estados forçados" meta="kit">
        <List>
          {(["hover", "press", "focus"] as RowForce[]).map((f) => (
            <Row key={f} force={f} onClick={() => {}} title={`Linha · ${f}`} meta={["Mercor", "há 2 dias"]} hoverActions={<Button variant="icon" aria-label="Mais ações"><Ellipsis /></Button>} chevron />
          ))}
        </List>
      </Section>

      <Section title="Filtros com contagem e grupos" meta="CountFilters · RowGroup · StatusDot (APP-519, APP-522)">
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <CountFilters
            ariaLabel="Filtrar por estado"
            value={stage}
            onChange={setStage}
            items={[
              { key: "guardada", label: "Guardada", count: 3, dot: "guardada" },
              { key: "candidatada", label: "Candidatada", count: 2, dot: "candidatada" },
              { key: "teste", label: "Teste", count: 1, dot: "teste" },
              { key: "entrevista", label: "Entrevista", count: 1, dot: "entrevista" },
              { key: "oferta", label: "Oferta", count: 1, dot: "oferta" },
              { key: "trabalhar", label: "A trabalhar", count: 0, dot: "trabalhar" },
            ]}
          />
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {(["hover", "press", "focus"] as const).map((f) => (
              <CountFilters key={f} force={f} ariaLabel={`Estado forçado ${f}`} value={null} onChange={() => {}} items={[{ key: f, label: f, count: 4, dot: "oferta" }]} />
            ))}
          </div>
          <div>
            <RowGroup label="Entrevista" count={1} dot="entrevista" open={openGroups.entrevista} onOpenChange={(o) => setOpenGroups((g) => ({ ...g, entrevista: o }))}>
              <List>
                <Row onClick={() => {}} title="AI Trainer · Portuguese" meta={["Outlier", "24 nov", "Entrevista · ter, 1 dez, 15:00"]} trailing={<Button variant="secondary" size="sm"><StatusDot tone="entrevista" />Entrevista</Button>} />
              </List>
            </RowGroup>
            <RowGroup label="Encerradas" count={2} dot="closed" open={openGroups.encerradas} onOpenChange={(o) => setOpenGroups((g) => ({ ...g, encerradas: o }))}>
              <List>
                <Row onClick={() => {}} title="Content Moderator" meta={["Appen", "14 nov"]} />
                <Row onClick={() => {}} title="Translator" meta={["Welocalize", "2 nov"]} />
              </List>
            </RowGroup>
          </div>
          {/* APP-522: dots for events that are not stages (Hoje › Esta semana). Always beside a text. */}
          <div className="v2-meta" style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><StatusDot tone="brand" />Vagas para ti · 08:00</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><StatusDot tone="success" />Pagamento previsto · Welocalize</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><StatusDot tone="closed" />Lembrete</span>
          </div>
          {/* APP-532: calendar categories coloured by the person (categoryDot). */}
          <div className="v2-meta" style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
            {(["indigo", "sky", "emerald", "amber", "rose", "violet", "slate", "orange"] as const).map((k) => (
              <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><StatusDot tone={categoryDot(k)} />{k}</span>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Gráfico de barras" meta="BarChart · APP-526">
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
          <Panel>
            <div className="v2-meta">Últimos meses</div>
            <BarChart items={KIT_BARS} ariaLabel={barChartSummary("Recebido nos últimos meses", KIT_BARS)} />
          </Panel>
          <Panel>
            <div className="v2-meta">Últimos meses · 12</div>
            <BarChart items={KIT_BARS_12} ariaLabel={barChartSummary("Recebido nos últimos 12 meses", KIT_BARS_12)} />
          </Panel>
        </div>
      </Section>

      <Section title="Chips e elegibilidade">
        <Panel>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <Chip>Neutro</Chip>
            <Chip tone="ok">Ativo</Chip>
            <Chip tone="warn">Confirma</Chip>
            <Chip tone="no">Não podes</Chip>
            <Chip tone="brand">Avaliação</Chip>
            <Chip size="sm" tone="brand">Nova</Chip>
            <EligibilityIcon status="ok" label="Podes candidatar-te" />
            <EligibilityIcon status="warn" label="Confirma no anúncio" />
            <EligibilityIcon status="no" label="Não podes (região)" />
            <EligibilityIcon status="locked" label="Elegibilidade no Pro" />
            {/* APP-551 · FitScore: a fit's compatibility % by band (very high, high, medium). */}
            <FitScore score={94} text="94 %" label="Compatibilidade 94 %" tip="Compatibilidade muito alta · 94 %" />
            <FitScore score={78} text="78 %" label="Compatibilidade 78 %" tip="Compatibilidade alta · 78 %" />
            <FitScore score={64} text="64 %" label="Compatibilidade 64 %" tip="Compatibilidade média · 64 %" />
            <FitScore inline score={92} text="92 %" label="Compatibilidade 92 %" />
            <MatchRingLocked label="O % exato vem com o SOJI Pro" />
            <MatchRingLocked size="md" label="O % exato vem com o SOJI Pro" />
            <MatchRingEmpty label="Adiciona o CV para veres o teu match" />
            {/* APP-553 · VisaTag: the 4 visa states (coloured in the panel, quiet in a row). */}
            <VisaTag state="free" text="Sem visto para ti" label="Visto: Sem visto para ti" />
            <VisaTag state="sponsors" text="Visto · patrocina" label="Visto: Precisas de visto · patrocina" />
            <VisaTag state="no" text="Visto · não patrocina" label="Visto: Precisas de visto · não patrocina" />
            <VisaTag state="unknown" text="Visto · não indicado" label="Visto: Precisas de visto · não indicado" />
            <VisaTag quiet state="sponsors" text="Visto · patrocina" label="Visto: Precisas de visto · patrocina" />
          </div>
        </Panel>
      </Section>
    </div>
  );
}
