"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { markTip } from "@/app/actions/app-tips";
import { TIP_PRIORITY, tipEligible, type TipContext, type TipCounters, type TipId } from "@/lib/app/ui-tips";
import { TIPS_COPY } from "@/lib/app/copy-tips-v2";
import { appLocale } from "@/lib/app/copy";

/**
 * APP-536 · first-visit tips. The shell mounts <TipsProvider> with what the account already saw (AcademyLearner.uiTips) and
 * a hashed account key for the browser counters. Rules:
 * - each tip shows once per account (marked seen on any close: "Percebi", Esc, a click on the target or elsewhere);
 * - at most one tip per visit (page view): when two pages tips compete, the lower TIP_PRIORITY wins;
 * - keyboard tips only on a desktop with a fine pointer (`useKeyboardDevice`).
 * Visit/session counters live in localStorage (per browser convenience): a failure just means no counter-based tips.
 */

type Ctx = {
  active: TipId | null;
  request: (id: TipId, wants: boolean) => void;
  dismiss: (id: TipId) => void;
  counters: TipCounters;
  keyboard: boolean;
  /** Polite announcement for screen readers: the tip opens without taking focus. */
  announce: (text: string) => void;
};

const TipsContext = React.createContext<Ctx | null>(null);

export const tipCountersKey = (accountKey: string) => `soji.v2.tips.${accountKey}`;
const SESSION_FLAG = "soji.v2.tips.session";

function readCounters(key: string): TipCounters {
  try {
    const raw = JSON.parse(window.localStorage.getItem(key) ?? "null") as Partial<TipCounters> | null;
    return { todayVisits: Number(raw?.todayVisits) || 0, sessions: Number(raw?.sessions) || 0 };
  } catch {
    return { todayVisits: 0, sessions: 0 };
  }
}
function writeCounters(key: string, c: TipCounters) {
  try {
    window.localStorage.setItem(key, JSON.stringify(c));
  } catch {
    /* storage blocked: counter-based tips just never show */
  }
}

/** Desktop with a fine pointer that can hover (a keyboard is assumed there). False on touch and on the server. */
export function useKeyboardDevice(): boolean {
  const [ok, setOk] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(pointer: fine) and (hover: hover) and (min-width: 900px)");
    const on = () => setOk(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return ok;
}

/** Is a modal layer (Sheet, Dialog, AlertDialog, CommandDialog) open? Watches the document for open dialogs. */
// The tip itself is a non-modal dialog (`data-tip`); it never counts as a layer.
const OPEN_LAYER = '[role="dialog"][data-state="open"]:not([data-tip]), [role="alertdialog"][data-state="open"]';
function useLayerOpen(): boolean {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    const check = () => setOpen(!!document.querySelector(OPEN_LAYER));
    check();
    const mo = new MutationObserver(check);
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-state"] });
    return () => mo.disconnect();
  }, []);
  return open;
}

export function TipsProvider({ seen: seenInitial, accountKey, todayPath, children }: { seen: string[]; accountKey: string; todayPath: string; children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const keyboard = useKeyboardDevice();
  const [seen, setSeen] = React.useState(() => new Set(seenInitial));
  const [counters, setCounters] = React.useState<TipCounters>({ todayVisits: 0, sessions: 0 });
  const [wanted, setWanted] = React.useState<ReadonlySet<TipId>>(new Set());
  const [active, setActive] = React.useState<TipId | null>(null);
  /** One tip per visit: set once a tip opened on this page view (so a second never follows the first). */
  const shownThisVisit = React.useRef(false);
  const key = tipCountersKey(accountKey);
  const [said, setSaid] = React.useState("");
  /** Path already counted: React StrictMode runs the effect twice in development, and a visit must count once. */
  const counted = React.useRef<string | null>(null);

  // Session count (once per browser session) and Hoje visits (each arrival at Hoje's root).
  React.useEffect(() => {
    if (counted.current === `${key}|${pathname}`) return;
    counted.current = `${key}|${pathname}`;
    const c = readCounters(key);
    try {
      if (!window.sessionStorage.getItem(SESSION_FLAG)) {
        window.sessionStorage.setItem(SESSION_FLAG, "1");
        c.sessions += 1;
      }
    } catch {
      /* no session storage: sessions are not counted */
    }
    if (pathname.replace(/\/$/, "") === todayPath.replace(/\/$/, "")) c.todayVisits += 1;
    writeCounters(key, c);
    setCounters(c);
    // New page view: a new visit.
    shownThisVisit.current = false;
    setActive(null);
  }, [pathname, key, todayPath]);

  const request = React.useCallback((id: TipId, wants: boolean) => {
    setWanted((prev) => {
      if (prev.has(id) === wants) return prev;
      const next = new Set(prev);
      if (wants) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  // APP-551 QA M1: while a sheet, dialog or panel is open a tip waits (queued) and shows again once it closes.
  const layerOpen = useLayerOpen();

  // Pick the winner a moment after the page settles, so a page tip can claim before the shell-wide one.
  React.useEffect(() => {
    if (active || shownThisVisit.current || layerOpen) return;
    const candidates = [...wanted].filter((id) => !seen.has(id)).sort((a, b) => TIP_PRIORITY[a] - TIP_PRIORITY[b]);
    if (!candidates.length) return;
    const t = window.setTimeout(() => {
      shownThisVisit.current = true;
      setActive(candidates[0]!);
    }, 700);
    return () => window.clearTimeout(t);
  }, [wanted, seen, active, layerOpen]);

  const dismiss = React.useCallback((id: TipId) => {
    setActive((a) => (a === id ? null : a));
    setSeen((s) => (s.has(id) ? s : new Set(s).add(id)));
    void markTip(id).catch(() => {});
  }, []);

  const announce = React.useCallback((text: string) => setSaid(text), []);
  const shown = layerOpen ? null : active;
  const value = React.useMemo<Ctx>(() => ({ active: shown, request, dismiss, counters, keyboard, announce }), [shown, request, dismiss, counters, keyboard, announce]);
  return (
    <TipsContext.Provider value={value}>
      {children}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {said}
      </div>
    </TipsContext.Provider>
  );
}

/**
 * Ask for a tip: `ctx` adds what the page knows (jobs on screen, application rows). Returns whether it shows now and the
 * close handler. Outside a TipsProvider (kit, v1) it never shows unless `demo` is set.
 */
export function useTip(id: TipId, ctx: Omit<TipContext, "keyboard" | "counters"> = {}, opts: { enabled?: boolean } = {}) {
  const tips = React.useContext(TipsContext);
  const enabled = opts.enabled !== false;
  const eligible = !!tips && enabled && tipEligible(id, { ...ctx, keyboard: tips.keyboard, counters: tips.counters });
  const request = tips?.request;
  React.useEffect(() => {
    if (!request) return;
    request(id, eligible);
    return () => request(id, false);
  }, [request, id, eligible]);
  return { open: tips?.active === id, close: () => tips?.dismiss(id), announce: (text: string) => tips?.announce(text) };
}

/** Props for <Tip> (everything but the target), with the tip's copy in the page locale. */
export type TipBinding = { open: boolean; onClose: () => void; onShow: (text: string) => void; text: string; closeLabel: string };

export function useTipProps(id: TipId, locale: string, ctx: Omit<TipContext, "keyboard" | "counters"> = {}, opts: { enabled?: boolean } = {}): TipBinding {
  const t = useTip(id, ctx, opts);
  const c = TIPS_COPY[appLocale(locale)];
  return { open: t.open, onClose: t.close, onShow: t.announce, text: c.tips[id], closeLabel: c.close };
}
