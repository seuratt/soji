"use client";

import { Download, Plus, Sparkles, Trash2, X } from "lucide-react";
import { Button, type ButtonVariant, type ForcedState } from "../ui/button";

/**
 * Button state matrix for the v2 kit (/app/kit, APP-510) and the screenshot bank. Same rows and columns as the
 * prototype's Sistema page: rest, hover, pressed, focus, disabled, loading. Forced states use `force`.
 */
const STATES: { label: string; force?: ForcedState; disabled?: boolean; loading?: boolean }[] = [
  { label: "Repouso" },
  { label: "Hover", force: "hover" },
  { label: "Pressed", force: "press" },
  { label: "Focus", force: "focus" },
  { label: "Disabled", disabled: true },
  { label: "Loading", loading: true },
];
const VARIANTS: Exclude<ButtonVariant, "icon">[] = ["primary", "secondary", "ghost", "danger", "link"];

export function ButtonsDemo() {
  return (
    <section aria-labelledby="kit-buttons" className="flex flex-col gap-6" data-kit="buttons">
      <h2 id="kit-buttons" className="v2-heading">Botões</h2>
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-x-3 border-spacing-y-3 text-left">
          <thead>
            <tr>
              <th className="v2-caption font-normal" />
              {STATES.map((s) => (
                <th key={s.label} scope="col" className="v2-caption font-normal">{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {VARIANTS.map((v) => (
              <tr key={v} data-variant-row={v}>
                <th scope="row" className="v2-label pr-2">{v}</th>
                {STATES.map((s) => (
                  <td key={s.label}>
                    <Button variant={v} force={s.force} disabled={s.disabled} loading={s.loading} data-kit-state={s.label}>
                      {v === "danger" ? "Apagar" : "Guardar"}
                    </Button>
                  </td>
                ))}
              </tr>
            ))}
            <tr data-variant-row="icon">
              <th scope="row" className="v2-label pr-2">icon</th>
              {STATES.map((s) => (
                <td key={s.label}>
                  <Button variant="icon" aria-label="Fechar" force={s.force} disabled={s.disabled} loading={s.loading} data-kit-state={s.label}>
                    <X />
                  </Button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-3" data-kit="sizes">
        <Button size="sm"><Plus />Pequeno</Button>
        <Button><Plus />Médio</Button>
        <Button size="lg"><Sparkles />Grande</Button>
        <Button variant="secondary" size="sm"><Download />Descarregar</Button>
        <Button variant="icon" aria-label="Apagar"><Trash2 /></Button>
        <Button asChild variant="secondary"><a href="#kit-buttons">Ligação</a></Button>
        <Button asChild variant="secondary" disabled><a href="#kit-buttons" data-kit="link-off">Ligação desligada</a></Button>
      </div>

      {/* loadingLabel (APP-517): long waits keep saying what is happening (spinner + text). */}
      <div className="flex flex-wrap items-center gap-3" data-kit="loading-label">
        <Button size="lg" loading loadingLabel="A preparar…"><Sparkles />Preparar com IA</Button>
        <Button variant="secondary" loading loadingLabel="A exportar…"><Download />Exportar</Button>
      </div>

      <div className="flex flex-wrap items-start gap-6" data-kit="reasons">
        <Button size="lg" disabledReason="Indisponível: esta vaga não aceita a tua região.">
          <Sparkles />Preparar com IA
        </Button>
        <Button variant="icon" aria-label="Registar horas" disabledReason="Sem trabalhos ativos nesta plataforma." reasonPlacement="tooltip">
          <Plus />
        </Button>
        <div className="w-80">
          <Button block size="lg" disabledReason="Usaste as 10 desta semana. Renovam segunda.">Preparar com IA</Button>
        </div>
      </div>
    </section>
  );
}
