"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BriefcaseBusiness, Clock, ClockPlus, Ellipsis, FileUp, MessageCircleQuestion, Plus } from "lucide-react";
import { List } from "@/components/app/v2/ui/list";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Chip } from "@/components/app/v2/ui/chip";
import { Button } from "@/components/app/v2/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/app/v2/ui/menu";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { toast } from "@/components/app/v2/ui/toast";
import { useUrlLayer } from "@/components/app/v2/hooks/use-url-layer";
import { useCapture } from "@/components/app/v2/capture/capture-provider";
import { fmtHours, fmtMoney } from "@/lib/app/format";
import { REAL_HOURLY_HELP, REAL_HOURLY_MISSING_FX } from "@/lib/app/money";
import { NO_PLATFORM_KEY, activeProjectsMeta, monthMinutes, pulsePending, resolvePlatformParam, stageTone } from "@/lib/app/platforms-v2";
import type { PanelRow } from "@/lib/app/platforms";
import type { PulseRowV2 } from "@/lib/app/money-platforms-load";
import type { MoneyPlatformsCopy } from "@/lib/app/copy-money-platforms";
import type { PlatformsCopy } from "@/lib/app/copy-platforms";
import type { WORK_COPY } from "@/lib/app/copy-work";
import { DetailsDialog } from "./platform-dialogs";
import { HoursImport } from "./hours-import";
import { PlatformPanel } from "./platform-panel";
import { PulseDialog } from "./pulse-dialog";

type WorkCopy = (typeof WORK_COPY)["pt"];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

export type MoneyPlatformsData = { rows: PanelRow[]; base: string; noPlatformWorks: number; pulse: PulseRowV2[] | null };

/**
 * Dinheiro › Plataformas (APP-528, PLANO §6 Dinheiro, prototype "Dinheiro › Plataformas"):
 * - Bar: caption "N plataformas · horas de {mês}: X h"; secondary "Registar horas" (Registar) and ⋯ (Adicionar plataforma,
 *   Importar horas CSV). Current month only (the history lives in Movimentos and the annual report; decision 27/11).
 * - One row per platform: name; meta = stage chip, rate, hours this month, pending; trailing = real €/h (APP-524, the same
 *   number as Resumo) or "—" with its reason; hover action "Registar horas em X" (2 taps: hover/⋯ → Guardar).
 * - Click opens the platform panel (`?platform=key`, shallow): works (ex-`/app/work`), recent hours, details.
 * - Works without a platform get their own row (they would have no home otherwise).
 * - The weekly pulse (pilot) is one row that opens a dialog, never a grid of disabled "Enviar" buttons.
 * No table: rows at every width.
 */
export function MoneyPlatformsView({
  c,
  pc,
  wc,
  locale,
  data,
  monthName,
  today,
  canEdit,
  currencies,
  payoutsHref,
}: {
  c: MoneyPlatformsCopy;
  pc: PlatformsCopy;
  wc: WorkCopy;
  locale: string;
  data: MoneyPlatformsData;
  monthName: string;
  today: string;
  canEdit: boolean;
  currencies: string[];
  payoutsHref: string;
}) {
  const router = useRouter();
  const { openCapture } = useCapture();
  const panel = useUrlLayer("platform", { shallow: true });
  const [adding, setAdding] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  const [pulse, setPulse] = React.useState<"answer" | "results" | null>(null);
  const refresh = React.useCallback(() => router.refresh(), [router]);

  const rows = data.rows;
  // QA B1: the Sheet opens only for a resolved platform, and the resolution is read from the live URL (also after back/
  // forward), so a stale or unknown `?platform=` can never leave it stuck open. Unknown → toast + parameter dropped.
  const keys = React.useMemo(() => rows.map((r) => r.key), [rows]);
  const hasNone = data.noPlatformWorks > 0;
  const [shown, setShown] = React.useState<string | null>(null);
  const { value: urlValue, remove: dropParam } = panel;
  const warned = React.useRef<string | null>(null);
  React.useEffect(() => {
    const sync = () => {
      const raw = new URLSearchParams(window.location.search).get("platform");
      const r = resolvePlatformParam(raw, keys, hasNone);
      if (r === "unknown") {
        if (warned.current !== raw) toast(c.toast.unknownPlatform);
        warned.current = raw;
        dropParam();
        setShown(null);
      } else setShown(r);
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [urlValue, keys, hasNone, dropParam, c.toast.unknownPlatform]);
  const openPanel = (key: string) => {
    setShown(key);
    panel.open(key);
  };
  const closePanel = () => {
    setShown(null);
    panel.close();
  };
  const panelRow = shown === null ? null : shown === NO_PLATFORM_KEY ? { key: NO_PLATFORM_KEY as typeof NO_PLATFORM_KEY, name: c.noPlatform.title } : (rows.find((r) => r.key === shown) ?? null);

  const minutes = monthMinutes(rows);
  const caption = fill(rows.length === 1 ? c.captionOne : c.caption, { n: rows.length, month: monthName, h: fmtHours(minutes, locale) });
  const pulseLeft = data.pulse ? pulsePending(data.pulse) : 0;

  const bar = (
    <div className="v2-plat-bar">
      <p className="v2-meta text-v2-fg-2" aria-live="polite">
        {caption}
      </p>
      <div className="v2-plat-actions">
        {canEdit && (
          <Button variant="secondary" size="sm" className="v2-plat-log" onClick={() => openCapture("horas")}>
            <Clock aria-hidden />
            {c.logHours}
          </Button>
        )}
        {canEdit && (
          <Menu>
            <MenuTrigger asChild>
              <Button variant="icon" aria-label={c.more}>
                <Ellipsis aria-hidden />
              </Button>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem icon={<Clock />} className="v2-plat-log-item" onSelect={() => openCapture("horas")}>
                {c.logHours}
              </MenuItem>
              <MenuItem icon={<Plus />} onSelect={() => setAdding(true)}>
                {c.add}
              </MenuItem>
              <MenuItem icon={<FileUp />} onSelect={() => setImporting(true)}>
                {c.importHours}
              </MenuItem>
            </MenuContent>
          </Menu>
        )}
      </div>
    </div>
  );

  return (
    <div className="v2-plat">
      {rows.length > 0 && bar}
      {!canEdit && <p className="v2-meta text-v2-fg-2">{c.readOnly}</p>}
      {rows.length === 0 ? (
        <EmptyState illustration="money" title={c.empty.title} body={canEdit ? c.empty.body : c.empty.bodyRead} primary={canEdit ? { label: c.empty.add, onClick: () => setAdding(true) } : undefined} />
      ) : (
        <List aria-label={c.listLabel} className="v2-plat-list">
          {rows.map((r) => (
            <PlatformRow key={r.key} row={r} c={c} pc={pc} locale={locale} base={data.base} canEdit={canEdit} onOpen={() => openPanel(r.key)} onLog={() => openCapture("horas", { platform: r.name })} />
          ))}
          {data.noPlatformWorks > 0 && (
            <Row
              data-plat-key={NO_PLATFORM_KEY}
              leading={<RowIcon icon={<BriefcaseBusiness />} />}
              title={c.noPlatform.title}
              meta={fill(data.noPlatformWorks === 1 ? c.noPlatform.metaOne : c.noPlatform.meta, { n: data.noPlatformWorks })}
              onClick={() => openPanel(NO_PLATFORM_KEY)}
              chevron
            />
          )}
        </List>
      )}
      {data.pulse && (
        <List className="v2-plat-pulse">
          {pulseLeft > 0 ? (
            <Row
              leading={<RowIcon icon={<MessageCircleQuestion />} tone="brand" />}
              title={fill(pulseLeft * 2 === 1 ? c.pulse.rowOne : c.pulse.row, { n: pulseLeft * 2 })}
              meta={c.pulse.meta}
              onClick={() => setPulse("answer")}
              actionLabel={c.pulse.answer}
              chevron
            />
          ) : (
            <Row
              leading={<RowIcon icon={<MessageCircleQuestion />} tone="ok" />}
              title={c.pulse.done}
              meta={c.pulse.doneMeta}
              onClick={() => setPulse("results")}
              actionLabel={c.pulse.results}
              chevron
            />
          )}
        </List>
      )}
      <PlatformPanel
        row={panelRow}
        c={c}
        pc={pc}
        wc={wc}
        locale={locale}
        today={today}
        canEdit={canEdit}
        currencies={currencies}
        payoutsHref={payoutsHref}
        onClose={closePanel}
        onChanged={refresh}
      />
      {adding && (
        <DetailsDialog
          name={null}
          current={null}
          c={c}
          pc={pc}
          locale={locale}
          currencies={currencies}
          onClose={() => setAdding(false)}
          onSaved={(m) => {
            setAdding(false);
            toast.success(m);
            refresh();
          }}
        />
      )}
      {importing && <HoursImport c={c} locale={locale} today={today} onClose={() => setImporting(false)} onDone={refresh} />}
      {pulse && data.pulse && <PulseDialog rows={data.pulse} mode={pulse} c={c} pc={pc.pulse} onClose={() => setPulse(null)} onSent={refresh} />}
    </div>
  );
}

function PlatformRow({
  row,
  c,
  pc,
  locale,
  base,
  canEdit,
  onOpen,
  onLog,
}: {
  row: PanelRow;
  c: MoneyPlatformsCopy;
  pc: PlatformsCopy;
  locale: string;
  base: string;
  canEdit: boolean;
  onOpen: () => void;
  onLog: () => void;
}) {
  const meta: React.ReactNode[] = [
    <Chip key="s" tone={stageTone(row.stage)} size="sm">
      {row.stage ? pc.stages[row.stage] : pc.noStage}
    </Chip>,
  ];
  const projects = activeProjectsMeta(row.activeWorks, c);
  if (projects) meta.push(projects);
  if (row.rateCents != null) meta.push(fill(c.rateMeta, { r: `${fmtMoney(row.rateCents, row.currency, locale)}/h` }));
  if (row.minutes > 0) meta.push(fill(c.hoursMeta, { h: fmtHours(row.minutes, locale) }));
  if (row.pendingCents > 0) meta.push(<span key="p" className="text-v2-warn">{fill(c.pendingMeta, { a: fmtMoney(row.pendingCents, base, locale) })}</span>);
  const reason = row.perHourReason === "missing_fx" ? (REAL_HOURLY_MISSING_FX[locale] ?? REAL_HOURLY_MISSING_FX.en) : (REAL_HOURLY_HELP[locale] ?? REAL_HOURLY_HELP.en);
  const value = (
    <span className="v2-plat-value" title={reason}>
      <span className="v2-label v2-plat-num">{row.perHourCents != null ? fmtMoney(row.perHourCents, base, locale) : "—"}</span>
      <span className="v2-caption">{c.perHour}</span>
    </span>
  );
  return (
    <Row
      data-plat-key={row.key}
      className={row.stage === "ENDED" ? "v2-plat-row--ended" : undefined}
      title={row.name}
      meta={meta}
      trailing={value}
      onClick={onOpen}
      hoverActions={
        canEdit ? (
          <Button variant="icon" size="sm" aria-label={fill(c.logHoursIn, { p: row.name })} onClick={onLog}>
            <ClockPlus aria-hidden />
          </Button>
        ) : undefined
      }
    />
  );
}
