"use client";

import * as React from "react";
import { Check, Loader2, Lock, Sparkles } from "lucide-react";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Chip } from "../ui/chip";
import { List } from "../ui/list";
import { Panel } from "../ui/panel";
import { Row, RowIcon } from "../ui/row";
import { Section } from "../ui/section";

/**
 * Pro aura for the v2 kit (/app/kit): the visual signal of Pro and AI moments (Lead, 04/12). Only these places use it,
 * one aura per screen: the Pro pitch and the trial dialog, the plan page, Pro invite rows, the side note (free / AI
 * quota), the Pro badge on locked items, and AI at work. Everything else in the App stays plain.
 */
export function AuraDemo() {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="v2-body flex flex-col gap-8" style={{ maxWidth: 760 }}>
      <Section title="Superfície com aura" meta=".v2-aura · --top --left --bottom · --soft · --breathe">
        <div className="grid gap-4 sm:grid-cols-2">
          <Panel className="v2-aura">
            <p className="v2-meta flex items-center gap-1.5">
              <Sparkles aria-hidden="true" className="size-4 text-v2-brand-text" /> SOJI Pro
            </p>
            <h3 className="v2-heading mt-2">
              Candidata-te <span className="v2-aura-word">melhor</span>
            </h3>
            <p className="v2-body mt-1 text-v2-fg-2">Vês porque cada vaga te serve e preparas CV e mensagem com IA.</p>
            <ul className="mt-3 grid gap-1.5">
              {["10 preparações de IA por semana", "Alertas das vagas que te servem"].map((f) => (
                <li key={f} className="v2-body flex items-start gap-2">
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-v2-brand-text" />
                  {f}
                </li>
              ))}
            </ul>
            <Button variant="primary" className="v2-aura-cta mt-4">
              Começar 7 dias grátis
            </Button>
          </Panel>
          <div className="grid gap-4">
            <Panel className="v2-aura v2-aura--top">
              <p className="v2-label">--top (diálogo do teste)</p>
              <p className="v2-meta mt-8">O texto fica sempre na parte calma.</p>
            </Panel>
            <Panel className="v2-aura v2-aura--bottom">
              <p className="v2-label">--bottom</p>
              <p className="v2-meta mt-1">Para fundos claros, a aura entra por baixo.</p>
            </Panel>
          </div>
        </div>
      </Section>

      <Section title="Diálogo com aura" meta="DialogContent .v2-aura --top · sem scroll extra">
        <Button variant="secondary" onClick={() => setOpen(true)} data-kit-aura-dialog="">
          Abrir diálogo do teste
        </Button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="v2-aura v2-aura--top" aria-describedby="kit-aura-body">
            <DialogHeader hideClose>
              <span className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-v2-brand-soft text-v2-brand-text" aria-hidden>
                <Sparkles className="size-5" />
              </span>
              <DialogTitle className="text-center">7 dias de Pro, grátis</DialogTitle>
              <DialogDescription id="kit-aura-body" className="text-center">
                Vês porque cada vaga te serve e preparas CV e mensagem com IA. Sem cartão.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2">
              <Button variant="primary" className="v2-aura-cta" onClick={() => setOpen(false)}>
                Começar 7 dias grátis
              </Button>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Agora não
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </Section>

      <Section title="IA a trabalhar" meta=".v2-aura --soft --breathe (parado com 'reduzir movimento')">
        <p className="v2-body v2-aura v2-aura--soft v2-aura--breathe flex items-center gap-2 rounded-[var(--v2-r-md)] p-3" role="status">
          <Loader2 className="v2-spin size-4 text-v2-brand" aria-hidden /> A preparar o teu CV e a mensagem…
        </p>
      </Section>

      <Section title="Convite e selo" meta=".v2-row--invite · .v2-pro-chip · .v2-glass">
        <List>
          <Row className="v2-row--invite" leading={<RowIcon icon={<Sparkles />} tone="brand" />} title="7 dias de Pro, grátis" meta="Sem cartão. Acaba sozinho." actionLabel="Experimentar" chevron onClick={() => undefined} />
          <Row
            title="Senior Product Designer"
            meta={["n8n", "Compatibilidade e elegibilidade com o Pro"]}
            trailing={
              <Chip tone="brand" className="v2-pro-chip" icon={<Lock aria-hidden="true" />}>
                Pro
              </Chip>
            }
          />
        </List>
        <div className="v2-side-note v2-glass mt-4" style={{ maxWidth: 232 }}>
          <span className="v2-side-note-k">Preparações esta semana</span>
          <span className="v2-side-note-v num">7 de 10</span>
        </div>
      </Section>

      <p className="v2-meta">
        Regras: só Pro e IA; uma aura por ecrã; texto nunca no ponto mais claro; sem imagens (CSS); cor sólida com &quot;reduzir transparência&quot;; desligada em alto contraste.
      </p>
    </div>
  );
}
