"use client";

import * as React from "react";
import { Section } from "../ui/section";
import { MascotSay } from "../ui/mascot-say";
import { Ignite } from "../ui/ignite";
import { Button } from "../ui/button";
import { PathTrail, type TrailUnit } from "../ui/path-trail";
import { LessonBar } from "../ui/lesson-bar";
import { toast } from "../ui/toast";

const TRAIL: TrailUnit[] = [
  { key: "u1", eyebrow: "Unidade 1", name: "Pronto para descolar", body: "Perfil, CV e as primeiras vagas.", state: "done", items: [], collapsed: true, summary: "Unidade feita" },
  {
    key: "u2",
    eyebrow: "Unidade 2",
    name: "Primeiras candidaturas",
    body: "Cinco candidaturas, uma de cada vez.",
    state: "current",
    items: [
      { type: "node", key: "a1", label: "Candidatura 1", state: "done", stateLabel: "feito", href: "#avi" },
      { type: "node", key: "a2", label: "Candidatura 2", state: "done", stateLabel: "feito", href: "#avi" },
      { type: "node", key: "a3", label: "Candidatura 3", state: "done", stateLabel: "feito", href: "#avi" },
      { type: "chest", key: "c1", label: "Abrir baú", state: "ready", stateLabel: "Baú pronto a abrir" },
      { type: "node", key: "a4", label: "Candidatura 4", state: "current", stateLabel: "próximo passo", href: "#avi" },
      { type: "node", key: "a5", label: "Candidatura 5", state: "todo", stateLabel: "por fazer" },
      { type: "chest", key: "c2", label: "Abrir baú", state: "locked", stateLabel: "Baú fechado", hint: "Abre-se depois da tua primeira candidatura." },
    ],
  },
  { key: "u3", eyebrow: "Unidade 3", name: "Seguimento", body: "Seguimentos, respostas e treino de entrevista.", state: "todo", items: [], collapsed: true, summary: "4 passos" },
];

/** Avi fases 1–3 · MascotSay, Ignite, PathTrail and LessonBar for the v2 kit (/app/kit#avi). Example texts only. */
export function AviDemo() {
  const [done, setDone] = React.useState(false);
  return (
    <div className="v2-body" style={{ maxWidth: 560 }}>
      <Section title="Avi fala (lado)" meta="MascotSay layout=side">
        <MascotSay pose="pensar">Que tipo de trabalho procuras?</MascotSay>
      </Section>
      <Section title="Avi fala (empilhado)" meta="MascotSay layout=stack size=xl">
        <MascotSay pose="acenar" layout="stack" size="xl">Olá! Eu sou o Avi.</MascotSay>
      </Section>
      <Section title="O Caminho" meta="PathTrail">
        <PathTrail units={TRAIL} startLabel="Começar" label="O teu caminho" onOpenChest={() => toast.success("+1 crédito de IA.")} />
      </Section>
      <Section title="Candidatura-lição" meta="LessonBar">
        <LessonBar label="Progresso da candidatura" stepText="Passo 2 de 5 · Preparar" index={2} total={5} say="Estou a adaptar o teu CV a esta vaga. Demora uns minutos." pose="pensar" />
      </Section>
      <Section title="Descolar" meta="Ignite">
        <Ignite label="Arrasta para descolar" doneLabel="Dia 1!" done={done} onIgnite={() => setDone(true)} />
        {done ? (
          <Button variant="ghost" onClick={() => setDone(false)}>
            Repor
          </Button>
        ) : null}
      </Section>
    </div>
  );
}
