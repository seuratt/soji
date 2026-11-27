"use client";

import * as React from "react";
import { Button } from "../ui/button";
import { List } from "../ui/list";
import { Panel } from "../ui/panel";
import { Row } from "../ui/row";
import { Section } from "../ui/section";
import { useCountUp } from "../hooks/use-count-up";

/**
 * Foundations for the v2 kit (/app/kit, APP-510): colour tokens (§4.1), surfaces and elevation (§4.2), the type scale
 * (§4.3) and motion (§4.6). Every value comes from `app-v2.css`; nothing here is a literal colour, size or duration.
 */

const COLOURS: { group: string; tokens: string[] }[] = [
  { group: "Superfícies", tokens: ["bg", "surface", "surface-2", "surface-3", "surface-raised"] },
  { group: "Texto e bordas", tokens: ["fg", "fg-2", "fg-3", "border", "border-strong", "border-control"] },
  { group: "Marca", tokens: ["brand", "brand-btn", "brand-btn-hover", "brand-btn-press", "brand-soft", "brand-text"] },
  { group: "Estado", tokens: ["success", "success-soft", "warn", "warn-soft", "danger", "danger-soft", "danger-btn"] },
  { group: "Candidaturas", tokens: ["st-guardada", "st-candidatada", "st-teste", "st-entrevista", "st-oferta", "st-trabalhar"] },
];

const TYPE: { cls: string; label: string; sample: string; size?: string }[] = [
  { cls: "v2-money num", label: "money 40/44/650 · só o número principal de Dinheiro", sample: "1 592,67 €" },
  { cls: "v2-money num", label: "money · valor longo (data-size m: 32/36)", sample: "123 456 789,00 €", size: "m" },
  { cls: "v2-display", label: "display 28/34/650", sample: "Bom dia, Ana" },
  { cls: "v2-title", label: "title 22/28/650", sample: "Candidaturas" },
  { cls: "v2-heading", label: "heading 16/22/600", sample: "Para fazer" },
  { cls: "v2-body", label: "body 15/22/400", sample: "Escolhe uma vaga e prepara o CV e a mensagem com IA." },
  { cls: "v2-label", label: "label 14/20/500", sample: "Guardar" },
  { cls: "v2-meta", label: "meta 13/18/400", sample: "Mercor · há 2 dias" },
  { cls: "v2-caption", label: "caption 12/16/400", sample: "Mínimo absoluto" },
];

const MOTION: { token: string; use: string }[] = [
  { token: "--v2-dur-instant", use: "pressed, checkbox" },
  { token: "--v2-dur-quick", use: "hover, cor, menus" },
  { token: "--v2-dur-base", use: "separadores, diálogos, entrada de listas" },
  { token: "--v2-dur-slow", use: "painel da vaga, folhas mobile" },
  { token: "--v2-dur-exit", use: "saída de camadas" },
];

function Swatch({ token }: { token: string }) {
  return (
    <div className="v2-kit-swatch">
      <span className="v2-kit-swatch-chip" style={{ background: `var(--v2-${token})` }} aria-hidden="true" />
      <span className="v2-caption">{token}</span>
    </div>
  );
}

export function FoundationsDemo() {
  const [run, setRun] = React.useState(0);
  const [amount, setAmount] = React.useState(1592.67);
  const money = useCountUp(amount, {
    format: (n) => n.toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" }) + " €",
  });

  return (
    <div className="v2-body" style={{ maxWidth: 760 }}>
      <Section title="Cor" meta="§4.1">
        <Panel>
          {COLOURS.map((g) => (
            <div key={g.group} className="v2-kit-swatch-group">
              <div className="v2-meta">{g.group}</div>
              <div className="v2-kit-swatch-row">
                {g.tokens.map((t) => (
                  <Swatch key={t} token={t} />
                ))}
              </div>
            </div>
          ))}
        </Panel>
      </Section>

      <Section title="Superfícies" meta="§4.2 · uma só moldura">
        <div className="v2-kit-surfaces">
          <div className="v2-kit-surface" style={{ background: "var(--v2-bg)" }}>
            <span className="v2-label">Página</span>
            <span className="v2-caption">--v2-bg, sem moldura</span>
          </div>
          <Panel>
            <span className="v2-label">Panel</span>
            <div className="v2-caption">surface, borda 1 px, raio 14</div>
          </Panel>
          <div className="v2-kit-surface v2-kit-surface-raised">
            <span className="v2-label">Camada</span>
            <span className="v2-caption">surface-raised + shadow-pop</span>
          </div>
        </div>
      </Section>

      <Section title="Tipografia" meta="§4.3 · Inter">
        <Panel>
          {TYPE.map((t) => (
            <div key={t.label} className="v2-kit-type-row">
              <span className="v2-caption v2-kit-type-label">{t.label}</span>
              <span className={t.cls} data-size={t.size}>{t.sample}</span>
            </div>
          ))}
        </Panel>
      </Section>

      <Section
        title="Motion"
        meta="§4.6"
        action={
          <Button size="sm" variant="secondary" onClick={() => setRun((r) => r + 1)}>
            Repetir entrada
          </Button>
        }
      >
        <Panel>
          <dl className="v2-kit-dl">
            {MOTION.map((m) => (
              <React.Fragment key={m.token}>
                <dt className="v2-meta">{m.token}</dt>
                <dd className="v2-label">{m.use}</dd>
              </React.Fragment>
            ))}
          </dl>
        </Panel>
        <div style={{ height: "var(--v2-s4)" }} />
        <List key={run} className="v2-stagger">
          {["Primeira linha", "Segunda linha", "Terceira linha", "Quarta linha"].map((t) => (
            <Row key={t} title={t} meta={["entra com v2-rise", "atraso de 30 ms"]} />
          ))}
        </List>
        <div style={{ height: "var(--v2-s4)" }} />
        <Panel>
          <div className="v2-meta">Contagem (useCountUp)</div>
          <div className="v2-display num" aria-live="polite">
            {money}
          </div>
          <div className="v2-kit-actions">
            <Button size="sm" variant="secondary" onClick={() => setAmount((a) => a + 410.55)}>
              + 410,55 €
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAmount(1592.67)}>
              Repor
            </Button>
          </div>
        </Panel>
      </Section>
    </div>
  );
}
