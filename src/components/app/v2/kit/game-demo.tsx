"use client";

import * as React from "react";
import { Button } from "../ui/button";
import { Section } from "../ui/section";
import { Mascot, MASCOT_POSES } from "../ui/mascot";
import { StreakFlame } from "../ui/streak-flame";
import { ProgressRing } from "../ui/progress-ring";
import { MissionCard } from "../ui/mission-card";
import { JourneyPath } from "../ui/journey-path";
import { StreakCalendar, type CalendarCell, type CalendarCellState } from "../ui/streak-calendar";
import { LevelMeter } from "../ui/level-meter";
import { playCelebration } from "../ui/celebrate";
import { playChime } from "../hooks/game-sound";

const STATES: CalendarCellState[] = ["active", "active", "frozen", "active", "paused", "paused", "missed", "active", "active", "active", "today", "future", "future", "future"];

/** APP-554 · gamification pieces for the v2 kit (/app/kit#progresso). Example values only. */
export function GameDemo() {
  const [open, setOpen] = React.useState(false);
  const weeks: CalendarCell[][] = [0, 1].map((w) =>
    STATES.slice(w * 7, w * 7 + 7).map((state, i) => ({ day: `2026-11-${String(23 + w * 7 + i).padStart(2, "0")}`, num: String(((23 + w * 7 + i - 1) % 30) + 1), state, label: `dia ${i + 1}: ${state}` })),
  );
  return (
    <div className="v2-body" style={{ maxWidth: 760 }}>
      <Section title="Mascote" meta="Mascot · 8 poses, sm 48 / md 80 / lg 120">
        <div className="flex flex-wrap items-end gap-4">
          {MASCOT_POSES.map((p) => (
            <figure key={p} className="flex flex-col items-center gap-1">
              <Mascot pose={p} size="md" />
              <figcaption className="v2-caption">{p}</figcaption>
            </figure>
          ))}
        </div>
      </Section>
      <Section title="Sequência" meta="StreakFlame · feita, por fazer, em pausa">
        <div className="flex flex-wrap items-center gap-6">
          <StreakFlame days={12} state="done" label="12 dias seguidos, tarefa de hoje feita" freezes={2} freezesLabel="2 congelamentos" />
          <StreakFlame days={4} state="pending" label="4 dias seguidos, tarefa de hoje por fazer" />
          <StreakFlame days={4} state="paused" label="4 dias seguidos, em pausa" />
          <StreakFlame days={12} state="done" size="lg" label="12 dias seguidos" freezes={1} freezesLabel="1 congelamento" />
        </div>
      </Section>
      <Section title="Meta da semana" meta="ProgressRing com text">
        <div className="flex items-center gap-4">
          <ProgressRing value={60} size="lg" text="3/5" />
          <p className="v2-body">3 de 5 ações de qualidade esta semana</p>
        </div>
      </Section>
      <Section title="Missões e baú" meta="MissionCard" action={<Button variant="link" size="sm" onClick={() => setOpen((v) => !v)}>{open ? "Fechar baú" : "Abrir baú"}</Button>}>
        <MissionCard
          doneLabel="Feita"
          items={[
            { key: "view3", name: "Vê 3 vagas", done: true, progress: "3 de 3", href: "#progresso" },
            { key: "quality1", name: "Candidata-te a 1 vaga com CV", done: open, progress: "0 de 1", href: "#progresso" },
            { key: "cv", name: "Melhora o teu CV", done: open, progress: "0 de 1", href: "#progresso" },
          ]}
          chest={{ open, label: "Baú de hoje", text: open ? "Baú aberto! Bom trabalho hoje." : "Completa as 3 para abrir o baú de hoje." }}
        />
      </Section>
      <Section title="Percurso" meta="JourneyPath">
        <JourneyPath
          label="O teu percurso"
          justUnlocked="first-interview"
          nodes={[
            { key: "profile-complete", label: "Perfil completo", state: "done", stateLabel: "feito" },
            { key: "first-application", label: "Primeiras candidaturas", state: "done", stateLabel: "feito" },
            { key: "first-interview", label: "Entrevista", state: "done", stateLabel: "feito" },
            { key: "first-offer", label: "Oferta", state: "current", stateLabel: "próximo passo" },
            { key: "first-payment", label: "Primeiro pagamento", state: "locked", stateLabel: "por desbloquear" },
          ]}
        />
      </Section>
      <Section title="Calendário da sequência" meta="StreakCalendar">
        <StreakCalendar
          weeks={weeks}
          weekdays={["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]}
          caption="Calendário da sequência"
          legend={[
            { state: "active", label: "Feito" },
            { state: "frozen", label: "Congelado" },
            { state: "paused", label: "Pausa" },
            { state: "missed", label: "Sem atividade" },
            { state: "today", label: "Hoje" },
          ]}
        />
      </Section>
      <Section title="Nível" meta="LevelMeter">
        <LevelMeter level="Nível 3" xp="340 XP" progress={45} left="Faltam 110 XP para o nível 4" />
      </Section>
      <Section title="Marco" meta="Celebrate + dica + som opcional">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => playCelebration("Primeira entrevista! Dica: prepara 3 exemplos concretos do teu trabalho.")}>Testar marco</Button>
          <Button variant="secondary" onClick={() => playChime(true)}>Testar som</Button>
        </div>
      </Section>
    </div>
  );
}
