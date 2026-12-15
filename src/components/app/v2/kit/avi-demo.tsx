"use client";

import * as React from "react";
import { Section } from "../ui/section";
import { MascotSay } from "../ui/mascot-say";
import { Ignite } from "../ui/ignite";
import { Button } from "../ui/button";

/** Avi fase 1 · MascotSay and Ignite for the v2 kit (/app/kit#avi). Example texts only. */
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
