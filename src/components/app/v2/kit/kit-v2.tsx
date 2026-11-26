"use client";

import { useUiVersion } from "../ui-version-context";
import { ButtonsDemo } from "./buttons-demo";
import { ControlsDemo } from "./controls-demo";
import { EmptyDemo } from "./empty-demo";
import { FoundationsDemo } from "./foundations-demo";
import { LayersDemo } from "./layers-demo";
import { ListsDemo } from "./lists-demo";

const PARTS = [
  { id: "fundacoes", label: "Fundações", node: <FoundationsDemo /> },
  { id: "botoes", label: "Botões", node: <ButtonsDemo /> },
  { id: "listas", label: "Listas", node: <ListsDemo /> },
  { id: "controlos", label: "Controlos", node: <ControlsDemo /> },
  { id: "camadas", label: "Camadas", node: <LayersDemo /> },
  { id: "vazios", label: "Vazios e carregamento", node: <EmptyDemo /> },
];

/**
 * The v2 component kit (APP-510): every v2 primitive in one page, the counterpart of the prototype's "Sistema" page.
 * Shown instead of the v1 kit when the account (or `?ui=v2` in development) is on v2; the v1 kit stays as `children`.
 */
export function KitSwitch({ children }: { children: React.ReactNode }) {
  const ui = useUiVersion();
  if (ui !== "v2") return <>{children}</>;
  return (
    <div className="v2-kit">
      <header className="v2-kit-head">
        <h1 className="v2-title">Kit v2</h1>
        <p className="v2-meta">Só em desenvolvimento · valores de exemplo inventados · PLANO_REDESIGN_UX_UI.md §4</p>
        <nav aria-label="Secções do kit" className="v2-kit-index">
          {PARTS.map((p) => (
            <a key={p.id} href={`#${p.id}`} className="v2-kit-index-link v2-label">
              {p.label}
            </a>
          ))}
        </nav>
      </header>
      {PARTS.map((p) => (
        <section key={p.id} id={p.id} aria-label={p.label} className="v2-kit-part">
          <h2 className="v2-kit-part-title v2-caption">{p.label}</h2>
          {p.node}
        </section>
      ))}
    </div>
  );
}
