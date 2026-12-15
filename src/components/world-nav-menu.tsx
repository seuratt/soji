"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentType, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/track";
import { CITIES_INDEX, citiesWithVisitor, COUNTRIES_INDEX, GEO_HUB_BASE as WORLD_LIST, mobileNav, withVisitor, type NavLink, type WorldNavData } from "@/lib/world/geo-hub-nav";

const itemCls = "block rounded-lg px-3 py-1.5 text-sm text-text-muted hover:bg-paper-soft hover:text-text";

/** The visitor's country from /api/geo-country, asked once per page load and only when the menu first opens. */
let geoAsk: Promise<string | null> | null = null;
function visitorCountry(): Promise<string | null> {
  geoAsk ??= fetch("/api/geo-country")
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { country?: string } | null) => (d?.country && /^[A-Z]{2}$/i.test(d.country) ? d.country.toUpperCase() : null))
    .catch(() => null);
  return geoAsk;
}

function useVisitor(active: boolean) {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    if (!active) return;
    let live = true;
    visitorCountry().then((c) => { if (live) setCode(c); });
    return () => { live = false; };
  }, [active]);
  return code;
}

type PanelProps = { nav: WorldNavData; visitor: string | null; variant: "desktop" | "mobile"; onPick?: () => void; /** The "All jobs" link on top (off inside the Jobs menu, whose item already links there). */ withAll?: boolean };

/**
 * The menu's links (no counts, no duplicates): optionally "All jobs" first, then countries (the visitor's own first, top 5 by
 * roles, 5 most searched) and cities. Desktop shows every link; mobile at most 5 countries and 4 cities (geo-hub-nav.ts mobileNav).
 */
export function WorldNavPanel({ nav, visitor, variant, onPick, withAll = true }: PanelProps) {
  const mobile = variant === "mobile";
  const lists = mobile ? mobileNav(nav, visitor) : { countries: withVisitor(nav, visitor), cities: citiesWithVisitor(nav.cities, visitor) };
  const pick = (event: string, params: Record<string, string>) => () => { track(event, params); onPick?.(); };
  const cls = mobile ? "block rounded-lg px-3 py-2 pl-[3.25rem] text-base font-medium text-text hover:bg-paper-soft" : itemCls;
  const own = visitor && lists.countries[0]?.key === visitor ? visitor : null;
  const item = (l: NavLink, kind: "country" | "city") => (
    <li key={l.key}>
      <Link href={l.href} onClick={pick(kind === "country" ? "nav_country_click" : "nav_city_click", { [kind]: l.key, place: mobile ? "mobile" : "desktop", ...(kind === "country" && l.key === own ? { own: "yes" } : {}) })} className={cls}>
        {l.label}
        {kind === "country" && l.key === own && <span className="ml-1.5 text-xs text-text-muted">· {nav.labels.yourCountry}</span>}
      </Link>
    </li>
  );
  const head = mobile ? "px-3 pb-1 pl-[3.25rem] pt-2 text-xs font-semibold uppercase tracking-wide text-text-muted" : "px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-text-muted";
  const more = mobile ? "block rounded-lg px-3 py-2 pl-[3.25rem] text-sm font-semibold text-accent-strong hover:bg-paper-soft" : "block whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold text-accent-strong hover:bg-paper-soft";
  const grid = mobile ? "mt-1" : withAll ? "mt-2 grid grid-cols-2 gap-4 border-t border-line pt-3" : "grid grid-cols-2 gap-4 pt-1";
  return (
    <div data-world-nav={variant}>
      {withAll && (
        <Link href={WORLD_LIST} onClick={pick("nav_all_jobs_click", { place: mobile ? "mobile" : "desktop" })}
          className={mobile ? "block rounded-lg px-3 py-2 pl-[3.25rem] text-base font-semibold text-text hover:bg-paper-soft" : "block rounded-lg px-3 py-2 text-sm font-semibold text-text hover:bg-paper-soft"}>
          {nav.allJobs}
        </Link>
      )}
      <div className={grid}>
        {lists.countries.length > 0 && (
          <div>
            <p className={head}>{nav.labels.countries}</p>
            <ul>{lists.countries.map((l) => item(l, "country"))}</ul>
            <Link href={COUNTRIES_INDEX} onClick={onPick} className={more}>{nav.labels.allCountries} →</Link>
          </div>
        )}
        {lists.cities.length > 0 && (
          <div>
            <p className={head}>{nav.labels.cities}</p>
            <ul>{lists.cities.map((l) => item(l, "city"))}</ul>
            <Link href={CITIES_INDEX} onClick={onPick} className={more}>{nav.labels.allCities} →</Link>
          </div>
        )}
      </div>
    </div>
  );
}

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean; strokeWidth?: number }>;
type ItemProps = { label: string; nav: WorldNavData; icon: Icon; current: boolean; onPick: () => void };

/**
 * "Jobs worldwide" inside the header's Jobs dropdown, with the countries and cities as a flyout to the side (Pedro, 2026-12-15).
 * The label links to /jobs/worldwide; a mouse resting on the row opens the flyout after a short delay and leaving it closes it
 * after another (padding, not margin, bridges the gap); the chevron button opens it for keyboard and touch (aria-expanded +
 * aria-controls). ArrowRight on the row, or Enter on the chevron, opens it and moves focus to its first link; ArrowLeft or Escape
 * inside it closes it and returns focus to the chevron, without closing the Jobs menu. It opens to the right, or to the left when
 * that would overflow the viewport. The links are rendered only while open (the visitor's country is asked on first open).
 * The Jobs menu remounts it (key) each time it opens or closes, so the flyout always starts closed.
 */
export const HOVER_OPEN_MS = 120;
export const HOVER_CLOSE_MS = 250;
export function WorldNavFlyoutItem({ label, nav, icon: I, current, onPick }: ItemProps) {
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const byHover = useRef(false);
  const focusFirst = useRef(false);
  const openRef = useRef(false);
  useEffect(() => { openRef.current = open; }, [open]);
  const panelId = useId();
  const visitor = useVisitor(open);
  const later = (fn: () => void, ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(fn, ms);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useLayoutEffect(() => {
    if (!open) return;
    const r = row.current?.getBoundingClientRect();
    const w = panel.current?.offsetWidth ?? 0;
    setLeft(!!r && r.right + w > window.innerWidth - 8 && r.left - w >= 8);
    if (focusFirst.current) {
      focusFirst.current = false;
      panel.current?.querySelector<HTMLElement>("a")?.focus();
    }
  }, [open, visitor]);
  const close = (refocus: boolean) => {
    byHover.current = false;
    setOpen(false);
    if (refocus) button.current?.focus();
  };
  const onKey = (e: ReactKeyboardEvent) => {
    const inPanel = !!panel.current?.contains(e.target as Node);
    if (!inPanel && e.key === "ArrowRight") {
      e.preventDefault();
      if (open) panel.current?.querySelector<HTMLElement>("a")?.focus();
      else { focusFirst.current = true; byHover.current = false; setOpen(true); }
    } else if (open && (e.key === "Escape" || (inPanel && e.key === "ArrowLeft"))) {
      // preventDefault: the Jobs menu's document listener skips it, so only the flyout closes (React's root is the document).
      e.preventDefault();
      e.stopPropagation();
      close(true);
    }
  };
  const rowCls = `flex flex-1 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm hover:bg-paper-soft ${current ? "font-semibold text-accent-strong" : "text-text-muted hover:text-text"}`;
  return (
    <div ref={row} className="relative flex items-center" onKeyDown={onKey}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") later(() => { if (!openRef.current) byHover.current = true; setOpen(true); }, HOVER_OPEN_MS); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") later(() => { if (byHover.current) setOpen(false); }, HOVER_CLOSE_MS); }}
      onBlur={(e) => { if (open && !row.current?.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
      <Link href={WORLD_LIST} onClick={onPick} {...(current ? { "aria-current": "page" as const } : {})} className={rowCls}>
        <I aria-hidden strokeWidth={1.75} className={`size-4 flex-none ${current ? "" : "opacity-80"}`} />
        {label}
      </Link>
      <button ref={button} type="button" aria-expanded={open} aria-controls={panelId} aria-label={nav.labels.toggle} title={nav.labels.toggle}
        onClick={(e) => {
          if (timer.current) clearTimeout(timer.current);
          if (open && byHover.current) { byHover.current = false; if (e.detail === 0) panel.current?.querySelector<HTMLElement>("a")?.focus(); return; }
          byHover.current = false;
          if (!open && e.detail === 0) focusFirst.current = true; // Enter/Space: move into the flyout
          setOpen((v) => !v);
        }}
        className={`ml-0.5 inline-flex size-8 flex-none items-center justify-center rounded-lg hover:bg-paper-soft hover:text-text ${open ? "bg-paper-soft text-text" : "text-text-muted"}`}>
        <ChevronRight aria-hidden strokeWidth={1.75} className={`size-4 transition-transform ${left ? "rotate-180" : ""}`} />
      </button>
      {/* Padding, not margin, between the menu and the flyout: the pointer crossing it stays inside the row. */}
      <div ref={panel} id={panelId} hidden={!open} data-side={left ? "left" : "right"}
        className={`absolute -top-1.5 z-50 w-[26rem] ${left ? "right-full pr-2.5" : "left-full pl-2.5"}`}>
        <div className="rounded-xl border border-line bg-paper p-2 shadow-lg">
          {open && <WorldNavPanel nav={nav} visitor={visitor} variant="desktop" withAll={false} onPick={() => { close(false); onPick(); }} />}
        </div>
      </div>
    </div>
  );
}

/** Mobile: "Jobs worldwide" inside the Jobs group of the burger menu; the label goes to /jobs/worldwide, the chevron opens a nested accordion. */
export function WorldNavAccordion({ label, nav, icon: I, current, onPick, className }: ItemProps & { className: string }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const visitor = useVisitor(open);
  return (
    <div>
      <div className="flex items-center">
        <Link href={WORLD_LIST} onClick={onPick} {...(current ? { "aria-current": "page" as const } : {})} className={`flex-1 ${className}`}>
          <I aria-hidden strokeWidth={1.75} className="size-4 flex-none opacity-80" />
          {label}
        </Link>
        <button type="button" aria-expanded={open} aria-controls={panelId} aria-label={nav.labels.toggle} onClick={() => setOpen((v) => !v)}
          className="flex size-11 flex-none items-center justify-center rounded-lg text-text hover:bg-paper-soft">
          <ChevronDown aria-hidden className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      <div id={panelId} hidden={!open}>{open && <WorldNavPanel nav={nav} visitor={visitor} variant="mobile" withAll={false} onPick={onPick} />}</div>
    </div>
  );
}
