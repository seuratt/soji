"use client";

import { ButtonsDemo } from "./buttons-demo";
import { ControlsDemo } from "./controls-demo";
import { EmptyDemo } from "./empty-demo";
import { FoundationsDemo } from "./foundations-demo";
import { HeaderDemo } from "./header-demo";
import { LayersDemo } from "./layers-demo";
import { ListsDemo } from "./lists-demo";
import { GameDemo } from "./game-demo";
import { Game2Demo } from "./game2-demo";
import { AviDemo } from "./avi-demo";
import { AiDemo } from "./ai-demo";
import { AuraDemo } from "./aura-demo";
import { MotionDemo } from "./motion-demo";

const PARTS = [
  { id: "fundacoes", label: "Fundações", doc: "tokens", node: <FoundationsDemo /> },
  { id: "botoes", label: "Botões", doc: "button", node: <ButtonsDemo /> },
  { id: "cabecalhos", label: "Cabeçalhos", doc: "page-header", node: <HeaderDemo /> },
  { id: "listas", label: "Listas", doc: "estrutura", node: <ListsDemo /> },
  { id: "controlos", label: "Controlos", doc: "controlos", node: <ControlsDemo /> },
  { id: "camadas", label: "Camadas", doc: "camadas", node: <LayersDemo /> },
  { id: "vazios", label: "Vazios e carregamento", doc: "vazios", node: <EmptyDemo /> },
  { id: "progresso", label: "Progresso", doc: "progresso", node: <GameDemo /> },
  { id: "liga", label: "Liga e convites", doc: "progresso", node: <Game2Demo /> },
  { id: "avi", label: "Avi", doc: "progresso", node: <AviDemo /> },
  { id: "ia", label: "IA no CV", doc: "ia-no-cv", node: <AiDemo /> },
  { id: "aura", label: "Aura Pro", doc: "aura-pro", node: <AuraDemo /> },
  { id: "motion", label: "Motion", doc: "motion", node: <MotionDemo /> },
];

/**
 * The v2 component kit (APP-510): every v2 primitive in one page, the counterpart of the prototype's "Sistema" page.
 * Each section names its section of docs/design-system/SOJI_APP_UI.md (the .md is not served, so the path is text).
 */
export function KitV2() {
  return (
    <div className="v2-kit">
      <header className="v2-kit-head">
        <h1 className="v2-title">Kit v2</h1>
        <p className="v2-meta">Só em desenvolvimento · valores de exemplo inventados · referência: <code>docs/design-system/SOJI_APP_UI.md</code></p>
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
          <p className="v2-caption v2-kit-doc">
            Documentação: <code>docs/design-system/SOJI_APP_UI.md#{p.doc}</code>
          </p>
          {p.node}
        </section>
      ))}
    </div>
  );
}
