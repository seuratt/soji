"use client";

import * as React from "react";
import { Section } from "../ui/section";
import { Button, useButtonFeedback } from "../ui/button";
import { Segmented } from "../ui/segmented";
import { TabContent } from "../ui/tab-content";
import { FitScore } from "../ui/fit-score";
import { ONCE_STORE_KEY } from "../hooks/once-per-session";
import { StepProgress, type StepProgressState } from "../ui/step-progress";
import { useFlip } from "../hooks/use-flip";
import { playCelebration } from "../ui/celebrate";
import { EmptyState } from "../ui/empty-state";

type Tab = "resumo" | "movimentos" | "plataformas";
const TABS: { value: Tab; label: string }[] = [
  { value: "resumo", label: "Resumo" },
  { value: "movimentos", label: "Movimentos" },
  { value: "plataformas", label: "Plataformas" },
];
const SCORES = [94, 82, 71, 58];

/** Motion spec 2026-12-05 · M12, M3, M9 for the v2 kit (/app/kit#motion). Example values only. */
export function MotionDemo() {
  const save = useButtonFeedback();
  const send = useButtonFeedback();
  const [busy, setBusy] = React.useState(false);
  const [tab, setTab] = React.useState<Tab>("resumo");
  const [round, setRound] = React.useState(0);
  const [order, setOrder] = React.useState(["Decagon", "Mercor", "Micro1", "Outlier", "Toloka"]);
  // The kit's stand-in for a status change: "Primeiro para o fim" moves a row to another group (M6 highlight).
  const [kitGroup, setKitGroup] = React.useState<Record<string, number>>({});
  const flipRef = React.useRef<HTMLUListElement>(null);
  useFlip(flipRef, "data-kit-flip");
  const [emptyKey, setEmptyKey] = React.useState(0);
  const [queue, setQueue] = React.useState(0); // 0 QUEUED · 1 RUNNING · 2 READY (advanced by hand: the kit fakes no server)
  const st = (i: number): StepProgressState => (queue > i ? "done" : queue === i ? "active" : "todo");

  const saveNow = () => {
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      save.success();
    }, 700);
  };
  const replayFit = () => {
    try {
      window.sessionStorage.removeItem(ONCE_STORE_KEY);
    } catch {}
    setRound((n) => n + 1);
  };

  return (
    <div className="v2-body" style={{ maxWidth: 760 }}>
      <Section title="M12 · Botões" meta="Button feedback · useButtonFeedback">
        <div className="flex flex-wrap items-center gap-3">
          <Button loading={busy} {...save.bind} onClick={saveNow}>
            Guardar
          </Button>
          <Button variant="secondary" {...send.bind} onClick={send.error}>
            Enviar (falha)
          </Button>
          <Button variant="ghost" onClick={() => undefined}>
            Toque (scale .97)
          </Button>
        </div>
        <p className="v2-caption">Sucesso: visto desenhado e mantido (--v2-dur-success). Erro: abanão de 4 px e anel vermelho. Reduzir movimento: visto inteiro, só o anel.</p>
      </Section>

      <Section title="M3 · Separadores" meta="Segmented + TabContent">
        <Segmented<Tab> ariaLabel="Secções de exemplo" options={TABS} value={tab} onChange={setTab} />
        <TabContent tabKey={tab} className="v2-card" style={{ padding: 16, marginTop: 12 }}>
          <p className="v2-label">{TABS.find((t) => t.value === tab)?.label}</p>
          <p className="v2-meta">O conteúdo novo entra com 4 px de subida em --v2-dur-view. Na primeira pintura não anima.</p>
        </TabContent>
      </Section>

      <Section title="M10 · IA a preparar" meta="StepProgress">
        <StepProgress
          items={[
            { key: "q", label: "Na fila", state: queue >= 1 ? "done" : "active" },
            { key: "r", label: "A preparar o CV e a mensagem", state: st(1) },
            { key: "d", label: "Pronto para rever", state: queue >= 2 ? "done" : "todo" },
          ]}
          words={{ done: "feito", active: "a decorrer", todo: "por fazer" }}
          readyText="Pronto para rever"
          className="v2-aura v2-aura--soft"
        />
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setQueue((q) => Math.min(2, q + 1))} disabled={queue >= 2}>
            Estado seguinte
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setQueue(0)}>
            Recomeçar
          </Button>
        </div>
        <p className="v2-caption">Cada passo segue o estado real do pedido. O visto desenha-se só quando o passo acaba à frente da pessoa.</p>
      </Section>

      <Section title="M5/M6 · Listas que deslizam" meta="useFlip">
        <ul ref={flipRef} className="flex flex-col gap-2" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {order.map((n) => (
            <li key={n} data-kit-flip={n} data-flip-group={`g${kitGroup[n] ?? 0}`} className="v2-card v2-body" style={{ padding: "10px 14px" }}>
              {n}
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setOrder((o) => [...o].reverse())}>
            Inverter ordem
          </Button>
          <Button variant="secondary" size="sm" onClick={() => {
              const first = order[0]!;
              setKitGroup((g) => ({ ...g, [first]: (g[first] ?? 0) + 1 }));
              setOrder((o) => [...o.slice(1), o[0]!]);
            }}>
            Primeiro para o fim (realce)
          </Button>
        </div>
      </Section>

      <Section title="M15 · Celebrações" meta="playCelebration(message, style)">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => playCelebration("Uma oferta! Parabéns.", "confetti")}>
            Oferta (confetti)
          </Button>
          <Button variant="secondary" size="sm" onClick={() => playCelebration("Primeira candidatura registada. Bom começo.", "small")}>
            1.ª candidatura (pequeno)
          </Button>
          <Button variant="secondary" size="sm" onClick={() => playCelebration("Objetivo da semana cumprido. Bom trabalho.", "badge")}>
            Objetivo semanal (selo)
          </Button>
        </div>
      </Section>

      <Section title="M16 · Estado vazio" meta="EmptyState">
        <EmptyState key={emptyKey} illustration="jobs-saved" title="Sem vagas com estes filtros" body="Tira um filtro ou procura noutra área." primary={{ label: "Repetir gesto", onClick: () => setEmptyKey((k) => k + 1) }} />
      </Section>

      <Section title="M9 · Compatibilidade encaixa" meta="FitScore motionKey · useOncePerSession">
        <div className="flex flex-wrap items-center gap-3" key={round}>
          {round > 0 &&
            SCORES.map((s) => (
              <FitScore key={s} motionKey={`kit-fit:${s}`} score={s} text={`${s} %`} label={`Compatibilidade ${s} %`} />
            ))}
          <Button variant="secondary" size="sm" onClick={replayFit}>
            {round > 0 ? "Repetir" : "Mostrar"}
          </Button>
        </div>
        <p className="v2-caption">Uma vez por vaga e por sessão. Conta de 0 só se ainda não estava pintado; a partir de 80 % passa um brilho.</p>
      </Section>
    </div>
  );
}
