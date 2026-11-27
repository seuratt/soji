import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Skeleton (PLANO_REDESIGN_UX_UI.md §4.6, APP-509): a shimmering block in the final shape of the content. Show it only if
 * loading takes longer than 300 ms (`useDelayedFlag`). Decorative (`aria-hidden`): announce loading with `LoadingStatus`
 * and set `aria-busy` on the region being loaded.
 */
export function Skeleton({ width, height = 12, radius = 6, className, style }: { width?: number | string; height?: number | string; radius?: number; className?: string; style?: React.CSSProperties }) {
  return <span className={cn("v2-skel v2-shim", className)} aria-hidden style={{ width, height, borderRadius: radius, ...style }} data-slot="v2-skeleton" />;
}

/**
 * Placeholder rows with the exact box of a `Row` (APP-505): same padding, min-height and line boxes (title 21 px, meta
 * 18 px with 2 px between), optional 36 px leading icon and 28 px trailing circle. Put it inside a `List`. Hidden from
 * assistive tech: pair it with `LoadingStatus` and `aria-busy` on the List.
 */
export function RowSkeleton({ count = 1, leading = false, trailing = true }: { count?: number; leading?: boolean; trailing?: boolean }) {
  const widths = [["62%", "38%"], ["48%", "52%"], ["70%", "30%"], ["55%", "44%"]];
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const [t, m] = widths[i % widths.length];
        return (
          <div key={i} className="v2-row v2-row-skel" aria-hidden data-slot="v2-row-skeleton">
            {leading && <Skeleton width={36} height={36} radius={10} className="v2-skel-icon" />}
            <span className="v2-row-main">
              <span className="v2-skel-line v2-skel-line--title">
                <Skeleton width={t} height={12} />
              </span>
              <span className="v2-skel-line v2-skel-line--meta">
                <Skeleton width={m} height={10} />
              </span>
            </span>
            {trailing && <Skeleton width={28} height={28} radius={999} className="v2-skel-end" />}
          </div>
        );
      })}
    </>
  );
}

/**
 * Persistent live region for loading (APP-509): always in the DOM (screen readers only announce changes to a region that
 * already exists), empty while idle, `label` while `loading`. Place it next to the region that loads, outside the `List`.
 */
export function LoadingStatus({ loading, label }: { loading: boolean; label: string }) {
  return (
    <span role="status" aria-live="polite" className="sr-only" data-slot="v2-loading-status">
      {loading ? label : ""}
    </span>
  );
}

/* ===== APP-545 · shape-true skeletons for whole pages, numbers, charts, panels and forms ===== */

/**
 * StatStripSkeleton (APP-545): the exact frame of a `StatStrip` (`.v2-stats` grid, `.v2-stat` cells with the 18 px label,
 * 30 px value and 16 px sub line boxes). `count` = number of cells (1–4), `bar` adds the 6 px progress bar to the last one.
 */
export function StatStripSkeleton({ count = 3, bar = false }: { count?: number; bar?: boolean }) {
  const n = Math.max(1, Math.min(4, count));
  return (
    <div className="v2-stats v2-skel-stats" style={{ "--v2-stats-n": n } as React.CSSProperties} aria-hidden data-slot="v2-stat-strip-skeleton">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="v2-stat">
          <span className="v2-skel-line" style={{ height: 18 }}><Skeleton width="58%" height={10} /></span>
          <span className="v2-skel-line" style={{ height: 30 }}><Skeleton width={i === n - 1 ? "72%" : "36%"} height={20} /></span>
          <span className="v2-skel-line" style={{ height: 16 }}><Skeleton width="46%" height={9} /></span>
          {bar && i === n - 1 && <Skeleton height={6} radius={6} className="v2-skel-bar" />}
        </div>
      ))}
    </div>
  );
}

/**
 * ChartSkeleton (APP-545): bars in the box of a `BarChart` (`height` px of plot + 18 px label row). Bar heights are fixed
 * per index, so server and client render the same shapes.
 */
export function ChartSkeleton({ bars = 6, height = 120 }: { bars?: number; height?: number }) {
  const hs = [0.45, 0.7, 0.35, 0.85, 0.55, 0.95, 0.6, 0.4, 0.75, 0.5, 0.65, 0.8];
  return (
    <div className="v2-skel-chart" aria-hidden data-slot="v2-chart-skeleton">
      <div className="v2-skel-chart-plot" style={{ height }}>
        {Array.from({ length: bars }, (_, i) => (
          <Skeleton key={i} height={`${Math.round(hs[i % hs.length] * 100)}%`} radius={4} className="v2-skel-chart-bar" />
        ))}
      </div>
      <div className="v2-skel-chart-labels">
        {Array.from({ length: bars }, (_, i) => (
          <span key={i} className="v2-skel-line" style={{ height: 18 }}><Skeleton width="60%" height={9} /></span>
        ))}
      </div>
    </div>
  );
}

/**
 * PanelSkeleton (APP-545): the body of a side panel (`Sheet`) or of a `Panel` while its data loads — a heading line,
 * a meta line, a row of chips and `lines` lines of text. `framed` wraps it in the `.v2-panel` frame (inside a page).
 */
export function PanelSkeleton({ lines = 5, chips = 2, heading = true, framed = false }: { lines?: number; chips?: number; heading?: boolean; framed?: boolean }) {
  const widths = ["92%", "84%", "96%", "70%", "88%", "62%", "90%", "76%"];
  const body = (
    <div className="v2-skel-panel" aria-hidden data-slot="v2-panel-skeleton">
      {heading && (
        <>
          <span className="v2-skel-line" style={{ height: 26 }}><Skeleton width="58%" height={16} /></span>
          <span className="v2-skel-line" style={{ height: 20 }}><Skeleton width="40%" height={10} /></span>
        </>
      )}
      {chips > 0 && (
        <span className="v2-skel-chips">
          {Array.from({ length: chips }, (_, i) => <Skeleton key={i} width={i === 0 ? 96 : 72} height={24} radius={999} />)}
        </span>
      )}
      <span className="v2-skel-text">
        {Array.from({ length: lines }, (_, i) => (
          <span key={i} className="v2-skel-line" style={{ height: 22 }}><Skeleton width={widths[i % widths.length]} height={10} /></span>
        ))}
      </span>
    </div>
  );
  return framed ? <div className="v2-panel v2-skel-framed" aria-hidden>{body}</div> : body;
}

/** FormSkeleton (APP-545): `fields` labelled inputs (label 20 px + 40 px control, 44 px on narrow) — dialogs, editors. */
export function FormSkeleton({ fields = 3 }: { fields?: number }) {
  return (
    <div className="v2-skel-form" aria-hidden data-slot="v2-form-skeleton">
      {Array.from({ length: fields }, (_, i) => (
        <span key={i} className="v2-skel-field">
          <span className="v2-skel-line" style={{ height: 20 }}><Skeleton width={i % 2 ? "28%" : "36%"} height={10} /></span>
          <Skeleton height="var(--v2-input-h, 40px)" radius={10} className="v2-skel-control" />
        </span>
      ))}
    </div>
  );
}

export type SkeletonBlock =
  | { kind: "rows"; count: number; leading?: boolean; trailing?: boolean; title?: boolean }
  | { kind: "stats"; count?: number; bar?: boolean }
  | { kind: "chart"; bars?: number; height?: number }
  | { kind: "panel"; lines?: number; chips?: number; title?: boolean }
  | { kind: "form"; fields?: number; title?: boolean }
  | { kind: "toolbar" }
  | { kind: "filters"; count?: number }
  | { kind: "grid"; title?: boolean };

function SectionTitle() {
  return <span className="v2-skel-line v2-skel-section-title" style={{ height: 24 }}><Skeleton width={150} height={13} /></span>;
}

function Block({ b }: { b: SkeletonBlock }) {
  switch (b.kind) {
    case "rows":
      return (
        <div className="v2-section v2-skel-section">
          {b.title !== false && <SectionTitle />}
          <div className="v2-list"><RowSkeleton count={b.count} leading={b.leading} trailing={b.trailing ?? true} /></div>
        </div>
      );
    case "stats":
      return <div className="v2-skel-block"><StatStripSkeleton count={b.count} bar={b.bar} /></div>;
    case "chart":
      return <div className="v2-section v2-skel-section"><SectionTitle /><div className="v2-panel v2-skel-framed"><ChartSkeleton bars={b.bars} height={b.height} /></div></div>;
    case "panel":
      return <div className="v2-section v2-skel-section">{b.title !== false && <SectionTitle />}<PanelSkeleton lines={b.lines} chips={b.chips ?? 0} heading={false} framed /></div>;
    case "form":
      return <div className="v2-section v2-skel-section">{b.title !== false && <SectionTitle />}<FormSkeleton fields={b.fields} /></div>;
    case "toolbar":
      return (
        <div className="v2-skel-toolbar">
          <Skeleton width={280} height={40} radius={12} />
          <Skeleton width={200} height={40} radius={12} className="v2-skel-grow" />
          <Skeleton width={96} height={40} radius={12} />
        </div>
      );
    case "filters":
      return (
        <div className="v2-skel-filters">
          {Array.from({ length: b.count ?? 6 }, (_, i) => (
            <span key={i} className="v2-skel-filter"><Skeleton width={28} height={18} /><Skeleton width="70%" height={9} /></span>
          ))}
        </div>
      );
    case "grid":
      return (
        <div className="v2-section v2-skel-section">
          {b.title !== false && <SectionTitle />}
          <div className="v2-panel v2-skel-framed"><div className="v2-skel-grid">{Array.from({ length: 35 }, (_, i) => <Skeleton key={i} height={40} radius={10} />)}</div></div>
        </div>
      );
  }
}

export type PageSkeletonProps = {
  /** "page" = title + description; "greeting" = Hoje's display title; "avatar" = Perfil (64 px avatar); "back" = BackLink above the title. */
  header?: "page" | "greeting" | "avatar" | "back" | "none";
  /** Number of PageTabs under the header (Dinheiro, Relatório). */
  tabs?: number;
  /** A primary/secondary action on the right of the header (desktop). */
  actions?: boolean;
  blocks: SkeletonBlock[];
  /** Right column at ≥ 900 px (Hoje: Esta semana, Academy); stacks under the main blocks on narrow. */
  aside?: SkeletonBlock[];
};

/**
 * PageSkeleton (APP-545): a whole page in its final shape — header, optional tabs, then blocks (rows, numbers, chart,
 * panel, form, toolbar, filters, calendar grid) — used by the shell while a page navigation is pending (after 300 ms).
 * Decorative (`aria-hidden`); the shell announces "A carregar…" with `LoadingStatus` and sets `aria-busy` on `<main>`.
 */
export function PageSkeleton({ header = "page", tabs = 0, actions = false, blocks, aside }: PageSkeletonProps) {
  return (
    <div className="v2-skel-page" aria-hidden data-slot="v2-page-skeleton">
      {header !== "none" && (
        <div className={cn("v2-ph", header === "greeting" && "v2-ph--greeting")}>
          {header === "back" && <span className="v2-skel-line" style={{ height: 24, marginBottom: 8 }}><Skeleton width={84} height={10} /></span>}
          <div className="v2-ph-row">
            {header === "avatar" && <Skeleton width={64} height={64} radius={999} />}
            <div className="v2-ph-text v2-skel-ph-text">
              <span className="v2-skel-line" style={{ height: header === "greeting" ? 36 : 30 }}><Skeleton width={header === "greeting" ? 260 : 180} height={header === "greeting" ? 24 : 18} /></span>
              <span className="v2-skel-line" style={{ height: 20, marginTop: 4 }}><Skeleton width={header === "greeting" ? 300 : 340} height={10} /></span>
            </div>
            {actions && <span className="v2-skel-actions"><Skeleton width={128} height={40} radius={12} /></span>}
          </div>
          {tabs > 0 && (
            <div className="v2-ph-tabs v2-skel-tabs">
              {Array.from({ length: tabs }, (_, i) => <Skeleton key={i} width={88} height={14} />)}
            </div>
          )}
        </div>
      )}
      <div className={cn(aside && "v2-skel-cols")}>
        <div className="v2-skel-main">{blocks.map((b, i) => <Block key={i} b={b} />)}</div>
        {aside && <div className="v2-skel-aside">{aside.map((b, i) => <Block key={i} b={b} />)}</div>}
      </div>
    </div>
  );
}
