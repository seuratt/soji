"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/track";
import { CITIES_INDEX, COUNTRIES_INDEX, GEO_HUB_BASE as WORLD_LIST, mobileNav, withVisitor, type NavLink, type WorldNavData } from "@/lib/world/geo-hub-nav";

const linkCls = "whitespace-nowrap text-sm font-medium text-text-muted hover:text-text";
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

type PanelProps = { nav: WorldNavData; visitor: string | null; variant: "desktop" | "mobile"; onPick?: () => void };

/**
 * The menu's links (no counts, no duplicates): "All jobs" first, then countries (the visitor's own first, top 5 by roles,
 * 5 most searched) and cities. Desktop shows every link; mobile at most 12 (geo-hub-paths.ts mobileNav).
 */
export function WorldNavPanel({ nav, visitor, variant, onPick }: PanelProps) {
  const mobile = variant === "mobile";
  const lists = mobile ? mobileNav(nav, visitor) : { countries: withVisitor(nav, visitor), cities: nav.cities };
  const pick = (event: string, params: Record<string, string>) => () => { track(event, params); onPick?.(); };
  const cls = mobile ? "block rounded-lg px-3 py-2 pl-6 text-base font-medium text-text hover:bg-paper-soft" : itemCls;
  const own = visitor && lists.countries[0]?.key === visitor ? visitor : null;
  const item = (l: NavLink, kind: "country" | "city") => (
    <li key={l.key}>
      <Link href={l.href} onClick={pick(kind === "country" ? "nav_country_click" : "nav_city_click", { [kind]: l.key, place: mobile ? "mobile" : "desktop", ...(kind === "country" && l.key === own ? { own: "yes" } : {}) })} className={cls}>
        {l.label}
        {kind === "country" && l.key === own && <span className="ml-1.5 text-xs text-text-muted">· {nav.labels.yourCountry}</span>}
      </Link>
    </li>
  );
  const head = mobile ? "px-6 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-text-muted" : "px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-text-muted";
  const more = mobile ? "block rounded-lg px-3 py-2 pl-6 text-sm font-semibold text-accent-strong hover:bg-paper-soft" : "block rounded-lg px-3 py-1.5 text-sm font-semibold text-accent-strong hover:bg-paper-soft";
  return (
    <div data-world-nav={variant}>
      <Link href={WORLD_LIST} onClick={pick("nav_all_jobs_click", { place: mobile ? "mobile" : "desktop" })}
        className={mobile ? "block rounded-lg px-3 py-2 pl-6 text-base font-semibold text-text hover:bg-paper-soft" : "block rounded-lg px-3 py-2 text-sm font-semibold text-text hover:bg-paper-soft"}>
        {nav.allJobs}
      </Link>
      <div className={mobile ? "mt-1" : "mt-2 grid grid-cols-2 gap-4 border-t border-line pt-3"}>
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

/** Desktop "Worldwide" dropdown, same behaviour as the Free tools menu: opens on click; Escape or a click outside closes it. */
export function WorldNavMenu({ label, nav }: { label: string; nav: WorldNavData }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const visitor = useVisitor(open);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)} className={`inline-flex items-center gap-1 ${linkCls}`}>
        {label}<ChevronDown aria-hidden className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-3 w-[26rem] max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-paper p-2 shadow-lg">
          <WorldNavPanel nav={nav} visitor={visitor} variant="desktop" onPick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

/** Mobile accordion inside the burger menu. */
export function WorldNavAccordion({ label, nav, onPick }: { label: string; nav: WorldNavData; onPick: () => void }) {
  const [open, setOpen] = useState(false);
  const visitor = useVisitor(open);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-base font-medium text-text hover:bg-paper-soft">
        {label}<ChevronDown aria-hidden className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <WorldNavPanel nav={nav} visitor={visitor} variant="mobile" onPick={onPick} />}
    </div>
  );
}
