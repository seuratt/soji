"use client";

import * as React from "react";
import { Button } from "../ui/button";
import { EmptyState } from "../ui/empty-state";
import { Illustration, type IllustrationName } from "../ui/illustration";
import { List } from "../ui/list";
import { Row } from "../ui/row";
import { Section } from "../ui/section";
import { ChartSkeleton, FormSkeleton, LoadingStatus, PageSkeleton, PanelSkeleton, RowSkeleton, StatStripSkeleton } from "../ui/skeleton";
import { useDelayedFlag } from "../hooks/use-delayed-flag";

const NAMES: IllustrationName[] = ["jobs-saved", "applications", "money", "hours", "prep", "notifications", "offline"];

/**
 * Empty states, the 7 provisional illustrations and skeletons for the v2 kit (/app/kit, APP-510) and the screenshot
 * bank. "Simular carregamento" shows the 300 ms rule: a fast load never flashes the skeleton.
 */
export function EmptyDemo() {
  const [loading, setLoading] = React.useState(false);
  const showSkeleton = useDelayedFlag(loading, 300);
  const simulate = (ms: number) => {
    setLoading(true);
    window.setTimeout(() => setLoading(false), ms);
  };

  return (
    <div className="v2-body" style={{ maxWidth: 760 }}>
      <Section title="Estado vazio" meta="EmptyState">
        <List>
          <EmptyState
            illustration="jobs-saved"
            title="Ainda não guardaste vagas"
            body="Toca em Guardar numa vaga e ela aparece aqui e em Candidaturas, com lembrete para te candidatares."
            primary={{ label: "Ver vagas para ti", onClick: () => {} }}
            secondary={{ label: "Adicionar à mão", onClick: () => {} }}
          />
        </List>
      </Section>

      <Section title="Sem moldura" meta="na página">
        <EmptyState
          illustration="money"
          title="Regista o primeiro ganho"
          body="Uma linha por pagamento. A SOJI converte a moeda e calcula quanto ganhas mesmo por hora."
          primary={{ label: "Registar ganho", onClick: () => {} }}
          secondary={{ label: "Colar da folha", onClick: () => {}, variant: "link" }}
        />
      </Section>

      <Section title="Ilustrações" meta="7 nomes · claro e escuro">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 16 }}>
          {NAMES.map((n) => (
            <figure key={n} style={{ margin: 0, display: "grid", justifyItems: "center", gap: 6 }}>
              <Illustration name={n} />
              <figcaption className="v2-caption">{n}</figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section
        title="Carregamento"
        meta={loading ? (showSkeleton ? "skeleton visível" : "a carregar (< 300 ms)") : "pronto"}
        action={
          <span style={{ display: "inline-flex", gap: 8 }}>
            <Button variant="secondary" size="sm" onClick={() => simulate(200)}>
              Rápido (200 ms)
            </Button>
            <Button variant="secondary" size="sm" onClick={() => simulate(1500)}>
              Lento (1,5 s)
            </Button>
          </span>
        }
      >
        <LoadingStatus loading={showSkeleton} label="A carregar…" />
        <List aria-busy={loading || undefined}>
          {showSkeleton ? (
            <RowSkeleton count={3} />
          ) : (
            <>
              <Row title="Avaliador de QA de Folhas de Cálculo" meta={["Mercor", "45–60 US$/h", "há 2 dias"]} chevron onClick={() => {}} />
              <Row title="AI Safety Red Teamer" meta={["Mercor", "60–80 US$/h", "há 1 dia"]} chevron onClick={() => {}} />
              <Row title="Search Quality Rater · Portugal" meta={["TELUS Digital", "14 €/h", "há 3 dias"]} chevron onClick={() => {}} />
            </>
          )}
        </List>
      </Section>

      <Section title="Skeleton fixo" meta="com ícone, para comparar alturas">
        <List>
          <RowSkeleton count={2} leading />
        </List>
      </Section>

      <Section title="Skeletons por forma" meta="APP-545 · StatStrip, gráfico, painel, formulário">
        <StatStripSkeleton count={3} bar />
        <div className="v2-panel v2-skel-framed" style={{ marginTop: 16 }}>
          <ChartSkeleton bars={8} height={100} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, marginTop: 16 }}>
          <PanelSkeleton lines={4} chips={2} framed />
          <div className="v2-panel v2-skel-framed"><FormSkeleton fields={2} /></div>
        </div>
      </Section>

      <Section title="Página a carregar" meta="APP-545 · PageSkeleton (o shell mostra-o ao navegar, após 300 ms)">
        <div className="v2-panel v2-skel-framed">
          <PageSkeleton header="page" tabs={3} actions blocks={[{ kind: "stats", count: 3 }, { kind: "rows", count: 3 }]} />
        </div>
      </Section>
    </div>
  );
}
