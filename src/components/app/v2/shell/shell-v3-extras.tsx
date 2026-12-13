"use client";

/**
 * App v3 · level C extras (Pedro, 2026-12-13): browser-like tabs in the top bar, the floating dock on the right edge and
 * the AI status rings. Desktop only (≥ 900 px, CSS); v3 only (the shell renders these under `v3`).
 */
import * as React from "react";
import Link from "next/link";
import { Briefcase, FileText, Pin, Plus, Sparkles, X } from "lucide-react";
import { getShellActivity } from "@/app/actions/app-activity";
import { ACTIVITY_POLL_BUSY_MS, ACTIVITY_POLL_IDLE_MS, activityCount, activityGroups, busy, dockMood, justFinished, type ActivityCount, type ShellActivity } from "@/lib/app/shell-activity";
import { Menu, MenuContent, MenuGroup, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "../ui/menu";
import { mascotSrc, type MascotPose } from "../ui/mascot";
import { SHELL_V3_COPY } from "@/lib/app/copy-shell-v3";
import { appLocale } from "@/lib/app/copy";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";
import { destinations } from "./nav-config";
import { readKey } from "./shortcut-keys";
import { modalLayerOpen, typingTarget } from "@/components/app/v2/hooks/shortcuts";
import { closeTab, initialTabs, onNavigate, openTab, sanitize, selectTab, TABS_KEY, togglePin, type TabsState } from "./shell-tabs";

/* ───────── Activity (dock + rings) ───────── */

const ActivityCtx = React.createContext<ShellActivity | null>(null);
export const useShellActivity = () => React.useContext(ActivityCtx);

/** Polls the person's AI work: every 15 s while something runs (the rings move), every 2 min when idle, and on focus. */
export function ActivityProvider({ on, children }: { on: boolean; children: React.ReactNode }) {
  const [a, setA] = React.useState<ShellActivity | null>(null);
  const next = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => {
    if (!on) return;
    let alive = true;
    const load = () => {
      if (next.current) clearTimeout(next.current);
      getShellActivity()
        .then((v) => {
          if (!alive) return;
          setA(v);
          next.current = setTimeout(load, busy(v) ? ACTIVITY_POLL_BUSY_MS : ACTIVITY_POLL_IDLE_MS);
        })
        .catch(() => alive && (next.current = setTimeout(load, ACTIVITY_POLL_IDLE_MS)));
    };
    load();
    const onFocus = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onFocus);
    // A preparation or CV request just started somewhere in the App: look again now.
    window.addEventListener("soji:ai-started", load);
    return () => {
      alive = false;
      if (next.current) clearTimeout(next.current);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("soji:ai-started", load);
    };
  }, [on]);
  return <ActivityCtx.Provider value={a}>{children}</ActivityCtx.Provider>;
}

/** The AI ring around an icon: a turning arc while work runs. Decorative (the label says it in words). */
export function AiRing({ running }: { running: boolean }) {
  if (!running) return null;
  return <span className="v3-ring" aria-hidden="true" />;
}

/* ───────── Tabs ───────── */

function readTabs(base: string): TabsState | null {
  try {
    return sanitize(JSON.parse(window.localStorage.getItem(TABS_KEY) ?? "null"), base);
  } catch {
    return null;
  }
}
function saveTabs(s: TabsState) {
  try {
    window.localStorage.setItem(TABS_KEY, JSON.stringify(s));
  } catch {
    /* storage blocked: tabs last until reload */
  }
}

export function TabStrip({ locale, base, href, title, pending = false }: { locale: string; base: string; href: string; title: string; pending?: boolean }) {
  const c = SHELL_V3_COPY[appLocale(locale)].tabs;
  const nav = useNavigate();
  const [s, setS] = React.useState<TabsState | null>(null);
  // Load after mount (localStorage), then follow every navigation.
  React.useEffect(() => {
    // While a page is on its way the top bar already shows the destination's title but the address is still the old one:
    // syncing then would give the old tab the new tab's name (bug 13/12). Wait until both belong to the same page.
    if (pending) return;
    // Syncs from outside React (localStorage after mount, then the route): not derivable during render (SSR has no storage).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setS((prev) => {
      const start = prev ?? readTabs(base) ?? initialTabs(href, title);
      const next = onNavigate(start, href, title);
      saveTabs(next);
      return next;
    });
  }, [base, href, title, pending]);
  const update = (r: { state: TabsState; goTo: string | null } | TabsState) => {
    const st = "state" in r ? r.state : r;
    setS(st);
    saveTabs(st);
    if ("goTo" in r && r.goTo) nav.push(r.goTo);
  };
  if (!s) return <span className="v2-top-title">{title}</span>;
  return (
    <div className="v3-tabs" role="tablist" aria-label={c.label}>
      {s.tabs.map((t) => {
        const on = t.id === s.active;
        return (
          <div key={t.id} className="v3-tab" data-active={on ? "" : undefined} data-pinned={t.pinned ? "" : undefined}>
            <button
              type="button"
              role="tab"
              aria-selected={on}
              className="v3-tab-main"
              title={t.title}
              onClick={() => update(selectTab(s, t.id))}
              onAuxClick={(e) => e.button === 1 && !t.pinned && update(closeTab(s, t.id))}
              onDoubleClick={() => update(togglePin(s, t.id))}
            >
              {t.pinned && <Pin aria-hidden="true" className="v3-tab-pin" />}
              <span className="v3-tab-title">{t.title || "SOJI"}</span>
            </button>
            {!t.pinned && s.tabs.length > 1 && (
              <button type="button" className="v3-tab-x" aria-label={`${c.close}: ${t.title}`} onClick={() => update(closeTab(s, t.id))}>
                <X aria-hidden="true" />
              </button>
            )}
          </div>
        );
      })}
      <button
        type="button"
        className="v3-tab-add"
        aria-label={c.add}
        title={c.add}
        onClick={() => {
          update(openTab(s, base, href === base ? title : ""));
          nav.push(base);
        }}
      >
        <Plus aria-hidden="true" />
      </button>
    </div>
  );
}

/* ───────── Dock ───────── */

/** The mascot pose of the dock: celebrates for a moment (2.4 s) when a preparation or CV finishes between two polls. */
function useDockMood(a: ShellActivity | null) {
  const prev = React.useRef<ShellActivity | null>(null);
  const [celebrating, setCelebrating] = React.useState(false);
  React.useEffect(() => {
    const finished = justFinished(prev.current, a);
    prev.current = a;
    if (!finished) return;
    // A poll result from outside React: the celebration is a short-lived reaction to it.
    setCelebrating(true);
    const t = setTimeout(() => setCelebrating(false), 2400);
    return () => clearTimeout(t);
  }, [a]);
  return dockMood(a, celebrating);
}

/** Small decorative mascot (the text label beside it carries the meaning). 160 px file for 24–32 px at 2×+. */
function DockMascot({ pose, className }: { pose: MascotPose; className?: string }) {
  // A 28 px static sprite already sized for the job (same files as the v2 Mascot, which also uses <img>).
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={mascotSrc(pose, "webp").small} width={28} height={28} alt="" aria-hidden="true" className={className ?? "v3-dock-mascot-img"} draggable={false} decoding="async" />;
}

/**
 * Right-edge dock (Pedro, 2026-12-13 round 2): discreet. A compact pill with the mascot (asleep / thinking / celebrating)
 * and a badge while nothing runs; the three items appear while AI works. The mascot opens the activity list grouped as
 * "Precisa de ti" / "A trabalhar" / "Prontas" (rows enter staggered). Joined to the screen edge with concave corners.
 */
export function Dock({ locale, base, jobsNew }: { locale: string; base: string; jobsNew: number }) {
  const v = SHELL_V3_COPY[appLocale(locale)];
  const c = v.dock;
  const a = useShellActivity();
  const nav = useNavigate();
  const mood = useDockMood(a);
  const compact = !busy(a);
  const total = activityCount(a);
  const groups = activityGroups(a);
  const n = (t: string, x: number) => t.replace("{n}", String(x));
  const line = (x: ActivityCount | undefined) =>
    !x ? c.idle : x.running ? n(c.running, x.running) : x.ready ? n(c.ready, x.ready) : x.needs ? n(v.activity.failed, x.needs) : c.idle;
  const prepHref = `${base}/jobs?view=prepared`;
  const cvHref = `${base}/cv`;
  const items = [
    { id: "prep", label: c.prep, href: prepHref, Icon: Sparkles, running: (a?.prep.running ?? 0) > 0, badge: a?.prep.ready ?? 0, sub: line(a?.prep) },
    { id: "cv", label: c.cv, href: cvHref, Icon: FileText, running: (a?.cv.running ?? 0) > 0, badge: a?.cv.ready ?? 0, sub: line(a?.cv) },
    { id: "jobs", label: c.jobs, href: `${base}/jobs`, Icon: Briefcase, running: false, badge: jobsNew, sub: jobsNew ? n(c.jobsNew, jobsNew) : c.idle },
  ];
  const summary = busy(a) ? c.working : total ? groups.map((g) => `${v.activity[g.id]} ${g.prep + g.cv}`).join(", ") : c.idle;
  let i = 0; // stagger index across groups
  return (
    <nav className="v3-dock" aria-label={c.label} data-compact={compact ? "" : undefined} data-mood={mood}>
      <Menu>
        <MenuTrigger asChild>
          <button type="button" className="v3-dock-mascot" aria-label={`${v.activity.open}: ${summary}`}>
            <span className="v3-dock-mascot-pose" key={mood}>
              <DockMascot pose={mood} />
            </span>
            {total > 0 && <span className="v3-dock-badge num" aria-hidden="true">{total > 9 ? "9+" : total}</span>}
          </button>
        </MenuTrigger>
        <MenuContent side="left" align="center" sideOffset={12} className="v3-activity">
          <MenuLabel className="v3-activity-title">{v.activity.title}</MenuLabel>
          {groups.length === 0 && (
            <div className="v3-activity-empty" role="presentation">
              <DockMascot pose="dormir" className="v3-activity-pose" />
              <span>{v.activity.empty}</span>
            </div>
          )}
          {groups.map((g) => (
            <MenuGroup key={g.id} className="v3-activity-group" aria-label={v.activity[g.id]}>
              <MenuLabel className="v3-activity-group-title" style={{ "--i": i++ } as React.CSSProperties}>
                <DockMascot pose={g.pose} className="v3-activity-pose" />
                {v.activity[g.id]}
              </MenuLabel>
              {g.prep > 0 && (
                <MenuItem icon={<Sparkles />} className="v3-activity-row" style={{ "--i": i++ } as React.CSSProperties} onSelect={() => nav.push(prepHref)}>
                  <span className="v3-activity-row-text">{c.prep}</span>
                  <span className="v3-activity-n num">{g.prep}</span>
                </MenuItem>
              )}
              {g.cv > 0 && (
                <MenuItem icon={<FileText />} className="v3-activity-row" style={{ "--i": i++ } as React.CSSProperties} onSelect={() => nav.push(cvHref)}>
                  <span className="v3-activity-row-text">{c.cv}</span>
                  <span className="v3-activity-n num">{g.cv}</span>
                </MenuItem>
              )}
            </MenuGroup>
          ))}
          {jobsNew > 0 && (
            <>
              <MenuSeparator />
              <MenuItem icon={<Briefcase />} className="v3-activity-row" style={{ "--i": i++ } as React.CSSProperties} onSelect={() => nav.push(`${base}/jobs`)}>
                <span className="v3-activity-row-text">{c.jobs}</span>
                <span className="v3-activity-n num">{jobsNew}</span>
              </MenuItem>
            </>
          )}
        </MenuContent>
      </Menu>
      {!compact &&
        items.map(({ id, label, href, Icon, running, badge, sub }, k) => (
          <Link key={id} href={href} className="v3-dock-item" style={{ "--i": k } as React.CSSProperties} data-running={running ? "" : undefined} aria-label={`${label}: ${sub}`}>
            <span className="v3-dock-icon">
              <Icon aria-hidden="true" />
              <AiRing running={running} />
            </span>
            {badge > 0 && <span className="v3-dock-badge num" aria-hidden="true">{badge > 9 ? "9+" : badge}</span>}
            <span className="v3-dock-tip" aria-hidden="true">
              <b>{label}</b>
              <span>{sub}</span>
            </span>
          </Link>
        ))}
    </nav>
  );
}

/* ───────── Keyboard shortcuts (G + letter, ?, /, [) ───────── */

/** v3 only: the keys listed on the Atalhos page. Never while typing or over another modal layer (same rule as N, ⌘K). */
export function useV3Keys(on: boolean, base: string, collapsed: boolean, setCollapsed: (v: boolean) => void) {
  const nav = useNavigate();
  const armed = React.useRef<number | null>(null);
  const state = React.useRef({ collapsed, setCollapsed, nav });
  React.useEffect(() => {
    state.current = { collapsed, setCollapsed, nav };
  });
  React.useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.defaultPrevented || typingTarget(e) || modalLayerOpen()) return;
      const a = readKey(e, armed.current, Date.now());
      armed.current = a?.kind === "armed" ? Date.now() : null;
      if (!a || a.kind === "armed") return;
      e.preventDefault();
      const s = state.current;
      if (a.kind === "go") s.nav.push(destinations(base).find((d) => d.key === a.to)!.href);
      else if (a.kind === "shortcuts") s.nav.push(`${base}/shortcuts`);
      else if (a.kind === "search") window.dispatchEvent(new Event("soji:palette"));
      // The side panel exists from 900 px (container); below it the key does nothing visible, so skip it there.
      else if (a.kind === "panel" && window.innerWidth >= 900) s.setCollapsed(!s.collapsed);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [on, base]);
}
