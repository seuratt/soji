"use client";

import * as React from "react";
import { Section } from "../ui/section";
import { Button } from "../ui/button";
import { AiChangeList, type AiChangeItem } from "../ui/ai-change-list";
import { GapCard, type GapValue } from "../ui/gap-card";
import { AiCostConfirm } from "../ui/ai-cost-confirm";
import { FlagNote, FlagNotice, FlaggedText } from "../ui/flag-note";
import { AI_UI_COPY } from "@/lib/app/copy-ai-ui";

const ui = AI_UI_COPY.pt;
const ITEMS: AiChangeItem[] = [
  { id: "headline", title: "Título", before: ["Assistente de apoio ao cliente"], after: ["Especialista em apoio ao cliente (e-mail e chat)"], why: "Título reescrito para esta vaga.", accepted: true },
  { id: "bullets:0", title: "Pontos · Agente de apoio · Acme", before: ["Respondia a e-mails de clientes", "Formei colegas novos"], after: ["Formei colegas novos no Zendesk", "Respondi a e-mails e chats de clientes"], why: "Pontos reescritos e reordenados para a vaga.", accepted: false },
];

/** APP-557/558 · AI UI pieces for the v2 kit (/app/kit#ia). Example values only; nothing calls the AI. */
export function AiDemo() {
  const [items, setItems] = React.useState(ITEMS);
  const [gap, setGap] = React.useState<GapValue>({ has: null, where: "" });
  const [open, setOpen] = React.useState(true);
  const [flags, setFlags] = React.useState([
    { id: "a", text: "Deloitte", confirmed: false },
    { id: "b", text: "Joana Silva", confirmed: false },
  ]);
  return (
    <div className="v2-body" style={{ maxWidth: 760 }}>
      <Section title="O que a IA mudou" meta="AiChangeList · aceitar / recusar por campo">
        <AiChangeList items={items} labels={ui.changes} onDecide={(id, accept) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, accepted: accept } : x)))} />
      </Section>
      <Section title="Lacuna" meta="GapCard · Sim, onde usei / Não">
        <GapCard question="A vaga pede SQL e o teu CV não mostra. Tens?" why="O anúncio pede consultas SQL simples; o CV não fala de bases de dados." value={gap} labels={ui.gaps} onChange={setGap} onCommit={setGap} />
      </Section>
      <Section title="Nomes por confirmar" meta="FlagNote · FlaggedText · FlagNotice (nunca bloqueia)">
        <div className="flex flex-col gap-3">
          <p className="v2-body">
            <FlaggedText parts={[{ text: "Trabalhei com a " }, { text: "Deloitte", flag: { id: "a" } }, { text: " em auditoria." }]} label={ui.flags.mark} />
          </p>
          <FlagNote flags={flags} labels={ui.flags} onConfirm={async (id) => (setFlags((fs) => fs.map((f) => (f.id === id ? { ...f, confirmed: true } : f))), true)} onEdit={() => undefined} />
          <FlagNotice count={flags.filter((f) => !f.confirmed).length} labels={ui.flags} />
        </div>
      </Section>
      <Section title="Custo antes de correr" meta="AiCostConfirm · inline, em Dialog ou Sheet">
        {open ? (
          <AiCostConfirm title={ui.letter.cta} body={ui.letter.body} cost="Gasta 1 preparação · restam 7 de 10 esta semana. Se falhar, não conta para o teu limite." confirmLabel={ui.letter.ok} cancelLabel={ui.confirm.cancel} onConfirm={() => setOpen(false)} onCancel={() => setOpen(false)} />
        ) : (
          <Button variant="secondary" onClick={() => setOpen(true)}>
            {ui.letter.cta}
          </Button>
        )}
      </Section>
    </div>
  );
}
