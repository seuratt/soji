import * as React from "react";
import { Check, Flag } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * JourneyPath (APP-554): the job-search journey as a vertical path (perfil → primeiras candidaturas → entrevista →
 * oferta → primeiro pagamento). Done nodes show a check, the next one is highlighted, the rest a neutral flag ("por
 * alcançar", G3: the steps are not sequential locks). Each node says
 * its state in text for screen readers. `justUnlocked` gets a short pop the first time (none with "reduzir movimento").
 */
export type JourneyNode = { key: string; label: string; state: "done" | "current" | "todo"; stateLabel: string };

export function JourneyPath({ nodes, justUnlocked, label, className }: { nodes: JourneyNode[]; justUnlocked?: string | null; label: string; className?: string }) {
  return (
    <ol className={cn("v2-path", className)} aria-label={label} data-slot="v2-journey-path">
      {nodes.map((n, i) => (
        <li key={n.key} className={cn("v2-path-node", `v2-path-node--${n.state}`, justUnlocked === n.key && "v2-path-node--new")} aria-current={n.state === "current" ? "step" : undefined}>
          <span className="v2-path-dot" aria-hidden="true">
            {n.state === "done" ? <Check /> : n.state === "todo" ? <Flag /> : <span className="num">{i + 1}</span>}
          </span>
          <span className="v2-path-text">
            <span className="v2-label">{n.label}</span>
            <span className="v2-meta">{n.stateLabel}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
