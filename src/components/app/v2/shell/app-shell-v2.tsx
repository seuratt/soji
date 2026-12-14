"use client";

import { BrandMark } from "@/components/app/v2/ui/brand-mark";
import { clearCvDrafts } from "@/components/app/v2/hooks/cv-drafts";
import { viewDirection } from "@/components/app/v2/hooks/view-direction";
import { useAuraFollow } from "@/components/app/v2/hooks/use-aura-follow";
import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { NavPendingOverlay, useNavPending } from "./nav-pending";
import { useTheme } from "next-themes";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import {
  CalendarDays,
  ChevronsUpDown,
  CreditCard,
  Gift,
  GraduationCap,
  Layers,
  LifeBuoy,
  LogOut,
  Moon,
  PanelLeft,
  Plus,
  Search,
  Settings,
  Sun,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Button } from "../ui/button";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger } from "../ui/menu";
import { CaptureProvider, useCapture } from "../capture/capture-provider";
import { appWidthFor, useAppWidth } from "../hooks/use-app-width";
import { accountMenuDestinations, activeDestination, destinations, tabbarDestinations, type DestinationKey } from "./nav-config";
import { PageTitleProvider, shellTitle } from "../hooks/page-title";
import { CommandPaletteV2 } from "./command-palette-v2";
import { UpgradeProvider, type UpgradeConfig } from "../trial/trial-dialog";
import { NotificationsBellV2 } from "./notifications-bell-v2";
import { GameBarChip } from "./game-bar";
import type { GameBarData } from "@/lib/app/gamification/service";
import { Trophy } from "lucide-react";
import { GAME_COPY } from "@/lib/app/copy-gamification";
import { SHELL_COPY } from "@/lib/app/copy-shell";
import { appLocale } from "@/lib/app/copy";
import { getJobsNewCount } from "@/app/actions/app-jobs-badge";
import { TipsProvider, useTip } from "../hooks/tips";
import { CelebrationHost } from "../celebrate/celebrations";
import { Tip } from "../ui/tip";
import { TIPS_COPY, cmdkLabel } from "@/lib/app/copy-tips-v2";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";
import { syncProMember } from "@/lib/pro/gate-storage";
import { V3Provider, centerOf, sweepTheme, useV3 } from "../hooks/use-v3";
import { contextGroups } from "./nav-context";
import { SHELL_V3_COPY } from "@/lib/app/copy-shell-v3";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { Lock } from "lucide-react";
import { ActivityProvider, AiRing, Dock, TabStrip, useShellActivity, useV3Keys } from "./shell-v3-extras";
import { CreditsCounter, CreditsMenuBlock, CreditsProvider } from "./shell-credits";

/** v3 (Pedro, 2026-12-13): "+ Registar" only where applications and money are logged; no floating + on phones. */
export const REGISTER_DESTINATIONS: readonly DestinationKey[] = ["applications", "money"];

/**
 * v2 shell (PLANO_REDESIGN_UX_UI.md §5.1, APP-511). Docs: docs/design-system/SOJI_APP_UI.md §5 "Shell".
 *
 * - Two containers: `shell` (the whole App width; decides sidebar vs bottom bar, page gutter) and `app` (the content
 *   column; space rules such as StatStrip 2+1 and hidden labels). Both are CSS container queries, so the layout is
 *   right on the server render, before JavaScript.
 * - Portalled layers (sheets, dialogs, menus, toasts) live outside both containers, so the shell also writes the device
 *   class on `<body data-app-w="narrow|compact|wide">` (+ `data-app-fab="1"` while the + is visible) from a
 *   ResizeObserver; layer CSS and `useAppWidth()` read it.
 * - ≥ 900 px: sidebar 232 px (collapsible to 72 px icons, remembered per browser) with the six destinations. < 900 px:
 *   top bar 56 px, bottom bar with five of them (`tabbarDestinations`: six labels do not fit at 320 px) and the floating
 *   + (Registar); Calendar opens from the account menu (phones and tablets only), Hoje and ⌘K.
 */
export type ShellNote =
  | { kind: "free"; href: string; hidden: boolean; /** Onda B without the free week: "SOJI Pro from 6,90 €" / "See plans". */ title?: string; link?: string }
  | { kind: "quota"; left: number; limit: number; trial: boolean }
  | { kind: "readOnly"; href: string }
  | { kind: "none" };

export type AppShellV2Props = {
  locale: string;
  base: string;
  user: { name: string; email: string };
  planLabel: string;
  note: ShellNote;
  counts: {
    applications?: number;
    /** Vagas badge (new picks for you, < 72 h, APP-522): true = the plan has picks; the number loads after paint (QA M3). */
    jobsNew?: boolean;
  };
  /** Account-menu entries switched off (e.g. "academy" while closed). */
  hidden?: string[];
  /**
   * Free and read-only plans (APP-523): the shared upsell (trial dialog, or the plan page once the free week is used) and
   * the ⌘K tools the plan cannot open, shown with a lock. null/absent on paid plans.
   */
  upgrade?: (UpgradeConfig & { lockedTools: string[] }) | null;
  /** APP-536: first-visit tips the account already saw (AcademyLearner.uiTips) and a hashed key for the browser counters. */
  tips?: { seen: string[]; accountKey: string } | null;
  signOut: () => Promise<void>;
  /** APP-554: the game is on for this account and not hidden → flame + XP in the top bar, Progresso in the sidebar. */
  game?: GameBarData | null;
  /**
   * The account has a paid plan now (trial included). Marks this browser so the site's SOJI Pro popup on "Apply" skips it,
   * and clears the mark otherwise (the v1 shell did this; v2 had dropped it, so old marks stayed for good — fixed 2026-12-09).
   */
  paid?: boolean;
  /** App v3 (2026-12-13): no first-visit tips (no TipsProvider), docked panels and the theme sweep. */
  v3?: boolean;
  children: React.ReactNode;
};

const ICONS: Record<DestinationKey, LucideIcon> = { today: Sun, jobs: Search, applications: Layers, calendar: CalendarDays, money: Wallet, profile: UserRound };
const SIDE_KEY = "soji.v2.sidebar";

/** First grapheme of a word: an emoji or a letter with an accent stays whole (APP-521 QA M4: "M\uFFFD" before). */
const firstGrapheme = (word: string) => {
  const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  return seg ? (seg.segment(word)[Symbol.iterator]().next().value?.segment ?? "") : (Array.from(word)[0] ?? "");
};

export const initials = (name: string, email: string) =>
  (name.trim() || email)
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => firstGrapheme(p).toUpperCase())
    .join("");

/** Writes the device class on <body> while the shell is mounted (layers are portalled there). */
function useDeviceClass(ref: React.RefObject<HTMLDivElement | null>, noFab = false) {
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const body = document.body;
    const write = (w: number) => {
      const cls = appWidthFor(w);
      if (body.dataset.appW !== cls) body.dataset.appW = cls;
      const fab = cls === "wide" || noFab ? "0" : "1";
      if (body.dataset.appFab !== fab) body.dataset.appFab = fab;
    };
    write(el.getBoundingClientRect().width);
    const ro = new ResizeObserver((entries) => write(entries[0]!.contentRect.width));
    ro.observe(el);
    return () => {
      ro.disconnect();
      delete body.dataset.appW;
      delete body.dataset.appFab;
    };
  }, [ref, noFab]);
}

/** Sidebar collapsed to icons, remembered per browser (a per-viewer convenience; expanded when storage is blocked). */
const SIDE_EVENT = "soji:v2-sidebar";
let memoCollapsed: boolean | null = null; // fallback when storage is blocked
function readCollapsed() {
  if (memoCollapsed !== null) return memoCollapsed;
  try {
    return window.localStorage.getItem(SIDE_KEY) === "1";
  } catch {
    return false;
  }
}
function subscribeCollapsed(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(SIDE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(SIDE_EVENT, cb);
  };
}
function useCollapsed(): [boolean, (v: boolean) => void] {
  const collapsed = React.useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);
  const set = React.useCallback((v: boolean) => {
    memoCollapsed = v;
    try {
      window.localStorage.setItem(SIDE_KEY, v ? "1" : "0");
    } catch {
      /* storage blocked: the change lasts until reload */
    }
    window.dispatchEvent(new Event(SIDE_EVENT));
  }, []);
  return [collapsed, set];
}

export function AppShellV2(props: AppShellV2Props) {
  const c = SHELL_COPY[appLocale(props.locale)];
  const paid = props.paid === true;
  React.useEffect(() => {
    syncProMember(paid);
  }, [paid]);
  const frame = (
    <>
      <ShellFrame {...props} />
      <CelebrationHost locale={props.locale} />
    </>
  );
  return (
    <V3Provider on={props.v3 === true}>
      <ActivityProvider on={props.v3 === true}>
      <CreditsProvider on={props.v3 === true}>
      <UpgradeProvider config={props.upgrade ?? null}>
        <CaptureProvider labels={c.capture}>
          {/* v3 (Pedro, 2026-12-13): no first-visit tips. Without a provider, useTip never opens one. */}
          {props.v3 ? frame : (
            <TipsProvider seen={props.tips?.seen ?? []} accountKey={props.tips?.accountKey ?? "anon"} todayPath={props.base}>
              {frame}
            </TipsProvider>
          )}
        </CaptureProvider>
      </UpgradeProvider>
      </CreditsProvider>
      </ActivityProvider>
    </V3Provider>
  );
}

/** The Vagas badge count, loaded after paint so no page waits for the scored job list (APP-522 QA M3). */
function useJobsNewCount(enabled: boolean, locale: string): number {
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    if (!enabled) return;
    let alive = true;
    getJobsNewCount(locale)
      .then((v) => alive && setN(v))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [enabled, locale]);
  return n;
}

function ShellFrame({ locale, base, user, planLabel, note, counts, hidden = [], upgrade, signOut, game, paid, v3, children }: AppShellV2Props) {
  const c = SHELL_COPY[appLocale(locale)];
  const pathname = usePathname() ?? "";
  const shellRef = React.useRef<HTMLDivElement>(null);
  const mainRef = React.useRef<HTMLElement>(null);
  const [collapsed, setCollapsed] = useCollapsed();
  const { openCapture } = useCapture();
  useDeviceClass(shellRef, v3 === true);
  // APP-545: link clicks and programmatic pushes dim the page at once and show the target's skeleton after 300 ms.
  const navPending = useNavPending(base, mainRef);
  useAuraFollow(); // motion M11
  // Motion M1: the new screen enters from the side it comes from (deeper → from the right, back up → from the left).
  const [lastPath, setLastPath] = React.useState<{ from: string | null; to: string }>({ from: null, to: pathname });
  if (lastPath.to !== pathname) setLastPath({ from: lastPath.to, to: pathname });
  const viewDir = viewDirection(lastPath.from, lastPath.to);
  // While another page is on its way, the navigation already shows where you are going (optimistic active item).
  const active = activeDestination(navPending?.intent === "page" ? navPending.target.pathname : pathname, base);
  // Distill 2026-12-13 (Pedro): Hoje is one centred column; on its home the context column (Resumo/Calendário) is not shown.
  const homeNoCtx = v3 && active === "today" && pathname.replace(/\/$/, "") === base.replace(/\/$/, "");
  const jobsNew = useJobsNewCount(counts.jobsNew === true, locale);
  useV3Keys(v3 === true, base, collapsed, setCollapsed);
  // APP-536: shell-wide tips — "N para registar" on the 2nd visit to Hoje, "⌘K" from the 3rd session (desktop keyboard only).
  const tipsCopy = TIPS_COPY[appLocale(locale)];
  const atToday = pathname.replace(/\/$/, "") === base.replace(/\/$/, "");
  const captureTip = useTip("capture-key", {}, { enabled: atToday && !collapsed });
  const cmdkTip = useTip("cmdk");

  // APP-545 QA M2/M3: the old page becomes inert while the next one loads; a focused control inside it would drop
  // focus to <body>, so focus moves to <main> (labelled "A carregar <destino>…"). Back during pending: same.
  const pendingPage = navPending?.intent === "page";
  React.useEffect(() => {
    if (!pendingPage) return;
    const el = document.activeElement;
    if (!el || el === document.body || mainRef.current?.querySelector(".v2-page")?.contains(el)) mainRef.current?.focus({ preventScroll: true });
  }, [pendingPage]);
  React.useEffect(() => {
    const onPop = () =>
      window.setTimeout(() => {
        if (!document.activeElement || document.activeElement === document.body) mainRef.current?.focus({ preventScroll: true });
      }, 0);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Route change: focus the main region (without scrolling) so keyboard and screen-reader users start at the new page.
  // Compares with the previous path (not a "first render" flag), so React StrictMode's double effect never steals focus on load.
  const prevPath = React.useRef(pathname);
  React.useEffect(() => {
    if (prevPath.current === pathname) return;
    prevPath.current = pathname;
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  const label = (k: DestinationKey) => c.nav[k];
  const [pageTitle, setPageTitle] = React.useState<string | null>(null);
  const titleCtx = React.useMemo(() => ({ set: setPageTitle }), []);
  const root = active ? destinations(base).find((d) => d.key === active)!.href : null;
  // APP-545: while another page is on its way, the top bar shows the destination (never the old page's title).
  const titlePath = navPending?.intent === "page" ? navPending.target.pathname : pathname;
  const title = shellTitle({ destinationLabel: active ? label(active) : null, atDestinationRoot: !!root && titlePath.replace(/\/$/, "") === root.replace(/\/$/, ""), pageTitle: navPending?.intent === "page" ? null : pageTitle });
  const meProps = { c, base, user, hidden, signOut, planLabel, locale };
  // v3: "+ Registar" only on Candidaturas and Dinheiro (rail on desktop, top bar on phones).
  const canRegister = !v3 || (!!active && REGISTER_DESTINATIONS.includes(active));
  const sp = useSearchParams();
  const search = sp?.toString() ?? "";

  return (
    <PageTitleProvider value={titleCtx}>
    <div ref={shellRef} className="v2-shell">
      <a href="#app-main" className="v2-skip">{c.top.skip}</a>
      <div className="v2-shell-grid" data-collapsed={collapsed || homeNoCtx ? "" : undefined}>
        {v3 ? (
          <RailV3
            locale={locale}
            base={base}
            pathname={pathname}
            active={active}
            collapsed={collapsed}
            jobsNew={jobsNew}
            applications={counts.applications}
            game={!!game}
            scored={paid === true}
            hidden={hidden}
            locked={upgrade?.lockedTools ?? []}
            planLabel={planLabel}
            note={note}
            meProps={meProps}
          />
        ) : (
        <aside className="v2-side" aria-label={c.nav.label}>
          <div className="v2-side-brand">
            <span className="v2-logo" aria-hidden="true"><BrandMark /></span>
            <span className="v2-side-brand-text">
              <span className="v2-side-name">SOJI</span>
              <span className="v2-side-plan">{planLabel}</span>
            </span>
          </div>
          <SideTip label={c.capture.register} show={collapsed}>
            <Tip open={captureTip.open} onClose={captureTip.close} onShow={captureTip.announce} text={tipsCopy.tips["capture-key"]} closeLabel={tipsCopy.close} side="right" align="start">
              <Button className="v2-side-register" block onClick={() => openCapture()} aria-label={collapsed ? c.capture.register : undefined}>
                <Plus aria-hidden="true" />
                <span className="v2-side-label">{c.capture.register}</span>
              </Button>
            </Tip>
          </SideTip>
          <nav className="v2-side-nav" aria-label={c.nav.label}>
            {destinations(base).map((d) => {
              const atProgress = !!game && pathname.replace(/\/$/, "") === `${base}/progress`;
              const Icon = ICONS[d.key];
              const count = d.key === "applications" ? counts.applications : undefined;
              return (
                <SideTip key={d.key} label={label(d.key)} show={collapsed}>
                  <Link href={d.href} className="v2-side-item" aria-current={active === d.key && !(d.key === "today" && atProgress) ? "page" : undefined}>
                    <Icon aria-hidden="true" />
                    <span className="v2-side-label">{label(d.key)}</span>
                    {!!count && (
                      <span className="v2-side-count num">
                        <span aria-hidden="true">{count}</span>
                        <span className="sr-only">{c.counts.applications.replace("{n}", String(count))}</span>
                      </span>
                    )}
                    {d.key === "jobs" && jobsNew > 0 && (
                      <span className="v2-side-badge num">
                        <span aria-hidden="true">{jobsNew}</span>
                        <span className="sr-only">{c.counts.jobsNew[jobsNew === 1 ? 0 : 1].replace("{n}", String(jobsNew))}</span>
                      </span>
                    )}
                  </Link>
                </SideTip>
              );
            })}
            {game && (
              // G8: Progresso is its own sidebar item on desktop (phones keep the 5 bottom items; the flame opens it).
              <SideTip label={progressLabel(locale)} show={collapsed}>
                <Link href={`${base}/progress`} className="v2-side-item" aria-current={pathname.replace(/\/$/, "") === `${base}/progress` ? "page" : undefined}>
                  <Trophy aria-hidden="true" />
                  <span className="v2-side-label">{progressLabel(locale)}</span>
                </Link>
              </SideTip>
            )}
          </nav>
          <div className="v2-side-foot">
            <SideNote note={note} c={c} />
            <AccountMenu {...meProps} variant="side" />
          </div>
        </aside>
        )}

        <div className="v2-col">
          <header className="v2-top">
            <Button
              variant="icon"
              className="v2-top-collapse"
              aria-label={collapsed ? c.top.expand : c.top.collapse}
              aria-expanded={!collapsed}
              onClick={() => setCollapsed(!collapsed)}
            >
              <PanelLeft aria-hidden="true" />
            </Button>
            <span className="v2-top-title">{title}</span>
            {v3 && <TabStrip locale={locale} base={base} href={`${pathname}${search ? `?${search}` : ""}`} title={title} pending={!!navPending} />}
            <Tip open={cmdkTip.open} onClose={cmdkTip.close} onShow={cmdkTip.announce} text={tipsCopy.tips.cmdk.replace("{key}", cmdkTip.open ? cmdkLabel() : "⌘K")} closeLabel={tipsCopy.close} side="bottom" align="start">
              <button type="button" className="v2-search" onClick={() => window.dispatchEvent(new Event("soji:palette"))}>
                <Search aria-hidden="true" />
                <span className="v2-search-text">{c.top.search}</span>
                <kbd className="v2-kbd">⌘K</kbd>
              </button>
            </Tip>
            <span className="v2-top-sp" />
            <Button variant="icon" className="v2-top-search" aria-label={c.top.searchShort} onClick={() => window.dispatchEvent(new Event("soji:palette"))}>
              <Search aria-hidden="true" />
            </Button>
            {v3 && canRegister && (
              <Button size="sm" className="v3-top-register" onClick={() => openCapture()}>
                <Plus aria-hidden="true" />
                <span>{c.capture.register}</span>
              </Button>
            )}
            {game && <GameBarChip locale={locale} href={`${base}/progress`} bar={game} />}
            <NotificationsBellV2 locale={locale} />
            {/* v3: theme and help live in the account menu (Pedro, 2026-12-13). */}
            {!v3 && <ThemeMenu c={c} />}
            <AccountMenu {...meProps} variant="top" />
          </header>
          <main ref={mainRef} id="app-main" tabIndex={-1} className="v2-main" data-nav-pending={navPending?.intent} aria-busy={navPending ? true : undefined} aria-label={pendingPage ? c.top.loadingTo.replace("{d}", title || c.top.loading) : undefined}>
            <div key={pathname} className="v2-page v2-view-in" data-dir={viewDir} inert={navPending?.intent === "page" || undefined}>
              {children}
            </div>
            <NavPendingOverlay pending={navPending} base={base} label={c.top.loading} />
          </main>
          {v3 && <Dock locale={locale} base={base} jobsNew={jobsNew} />}
        </div>
      </div>

      <nav className="v2-tabbar" aria-label={c.nav.label}>
        {tabbarDestinations(base).map((d) => {
          const Icon = ICONS[d.key];
          return (
            <Link key={d.key} href={d.href} className="v2-tab" aria-current={active === d.key ? "page" : undefined}>
              <Icon aria-hidden="true" />
              <span>{d.key === "applications" ? c.nav.applicationsShort : label(d.key)}</span>
            </Link>
          );
        })}
      </nav>
      {!v3 && (
        <button type="button" className="v2-fab" aria-label={c.capture.registerShort} onClick={() => openCapture()}>
          <Plus aria-hidden="true" />
        </button>
      )}
      <CommandPaletteV2 locale={locale} base={base} hidden={hidden} locked={upgrade?.lockedTools} />
    </div>
    </PageTitleProvider>
  );
}

const progressLabel = (locale: string) => GAME_COPY[appLocale(locale)].progress.title;

/** Tooltip with the label, only while the sidebar is collapsed to icons. */
function SideTip({ label, show, children }: { label: string; show: boolean; children: React.ReactElement }) {
  if (!show) return children;
  return (
    <TooltipPrimitive.Provider delayDuration={150}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content side="right" sideOffset={8} className="v2-tooltip">
            {label}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

function SideNote({ note, c }: { note: ShellNote; c: (typeof SHELL_COPY)["en"] }) {
  if (note.kind === "none" || (note.kind === "free" && note.hidden)) return null;
  if (note.kind === "quota") {
    const pct = note.limit ? Math.round(((note.limit - note.left) / note.limit) * 100) : 0;
    return (
      <div className="v2-side-note v2-glass">
        <span className="v2-side-note-k">{note.trial ? c.side.quotaTrial : c.side.quotaWeek}</span>
        <span className="v2-side-note-v num">{c.side.quotaValue.replace("{left}", String(note.left)).replace("{limit}", String(note.limit))}</span>
        <span className="v2-side-note-bar" aria-hidden="true">
          <i style={{ transform: `scaleX(${(100 - pct) / 100})` }} />
        </span>
      </div>
    );
  }
  const [title, link] = note.kind === "free" ? [note.title ?? c.side.freeTitle, note.link ?? c.side.freeLink] : [c.side.readOnlyTitle, c.side.readOnlyLink];
  return (
    <div className={note.kind === "free" ? "v2-side-note v2-glass" : "v2-side-note"}>
      <span className="v2-side-note-v">{title}</span>
      <Link href={note.href} className="v2-side-note-link">{link}</Link>
    </div>
  );
}

/** v3: the theme changes with a circle growing from `origin`; v2: at once. */
function useThemeSetter(origin: React.RefObject<HTMLElement | null>) {
  const { theme, setTheme } = useTheme();
  const v3 = useV3();
  const set = React.useCallback((value: string) => (v3 ? sweepTheme(value, setTheme, centerOf(origin.current)) : setTheme(value)), [v3, setTheme, origin]);
  return { theme, set };
}

function ThemeMenu({ c }: { c: (typeof SHELL_COPY)["en"] }) {
  const trigger = React.useRef<HTMLButtonElement>(null);
  const { theme, set: setTheme } = useThemeSetter(trigger);
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button ref={trigger} variant="icon" aria-label={c.me.theme}>
          <Sun aria-hidden="true" className="v2-theme-light" />
          <Moon aria-hidden="true" className="v2-theme-dark" />
        </Button>
      </MenuTrigger>
      <MenuContent>
        <MenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
          <MenuRadioItem value="light">{c.me.light}</MenuRadioItem>
          <MenuRadioItem value="dark">{c.me.dark}</MenuRadioItem>
          <MenuRadioItem value="system">{c.me.system}</MenuRadioItem>
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

type MeProps = {
  c: (typeof SHELL_COPY)["en"];
  base: string;
  user: { name: string; email: string };
  hidden: string[];
  signOut: () => Promise<void>;
  planLabel: string;
  locale: string;
  variant: "side" | "top" | "rail";
};

function AccountMenu({ c, base, user, hidden, signOut, planLabel, locale, variant }: MeProps) {
  const nav = useNavigate();
  // Calendar is not in the phone bottom bar (five items fit at 320 px, six do not): below 900 px it opens from here.
  const extraDestinations = accountMenuDestinations(base, useAppWidth());
  const trigger = React.useRef<HTMLButtonElement>(null);
  const { theme, set: setTheme } = useThemeSetter(trigger);
  const ini = initials(user.name, user.email);
  const go = (p: string) => {
    nav.push(`${base}/${p}`);
  };
  return (
    <Menu>
      <MenuTrigger asChild>
        {variant === "side" ? (
          <button ref={trigger} type="button" className="v2-me">
            <span className="v2-avatar" aria-hidden="true">{ini}</span>
            <span className="v2-me-text">
              <span className="v2-me-name">{user.name || user.email}</span>
              <span className="v2-me-sub">{c.me.sub}</span>
            </span>
            <ChevronsUpDown aria-hidden="true" className="v2-me-chev" />
            <span className="sr-only">{c.me.open}</span>
          </button>
        ) : variant === "rail" ? (
          <button ref={trigger} type="button" className="v2-me-top v3-rail-me">
            <span className="v2-avatar">{ini}</span>
            <span className="sr-only">{c.me.open}</span>
          </button>
        ) : (
          // Name = visible initials + "Account menu" (WCAG 2.5.3 label in name: the visible text is part of the name).
          <button ref={trigger} type="button" className="v2-me-top">
            <span className="v2-avatar">{ini}</span>
            <span className="sr-only">{c.me.open}</span>
          </button>
        )}
      </MenuTrigger>
      <MenuContent align={variant === "top" ? "end" : variant === "rail" ? "end" : "start"} side={variant === "side" ? "top" : variant === "rail" ? "right" : "bottom"} className="v2-me-menu">
        {/* v3: AI credits first (null while off or before the first read). */}
        <CreditsMenuBlock locale={locale} onBuy={() => go("billing")} />
        <MenuLabel>
          <span className="v2-me-menu-name">{user.name || user.email}</span>
          <span className="v2-me-menu-plan">{planLabel}</span>
        </MenuLabel>
        {extraDestinations.map((d) => {
          const Icon = ICONS[d.key];
          return (
            <MenuItem key={d.key} icon={<Icon />} onSelect={() => nav.push(d.href)}>{c.nav[d.key]}</MenuItem>
          );
        })}
        {!hidden.includes("academy") && (
          <MenuItem icon={<GraduationCap />} onSelect={() => go("academy")}>{c.me.academy}</MenuItem>
        )}
        {/* Invites (spec 2026-12-07): only while `app_invites` is on (the layout hides it otherwise). */}
        {!hidden.includes("invites") && (
          <MenuItem icon={<Gift />} onSelect={() => go("referrals")}>{c.me.invites}</MenuItem>
        )}
        <MenuItem icon={<CreditCard />} onSelect={() => go("billing")}>{c.me.billing}</MenuItem>
        <MenuItem icon={<Settings />} onSelect={() => go("settings")}>{c.me.settings}</MenuItem>
        <MenuItem icon={<LifeBuoy />} onSelect={() => go("help")}>{c.me.help}</MenuItem>
        <MenuSeparator />
        <MenuLabel>{c.me.theme}</MenuLabel>
        <MenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
          <MenuRadioItem value="light">{c.me.light}</MenuRadioItem>
          <MenuRadioItem value="dark">{c.me.dark}</MenuRadioItem>
          <MenuRadioItem value="system">{c.me.system}</MenuRadioItem>
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuItem
          icon={<LogOut />}
          onSelect={() => {
            // QA I4: nothing typed for "Criar o meu CV" stays on this device after signing out.
            clearCvDrafts();
            void signOut();
          }}
        >{c.me.signOut}</MenuItem>
      </MenuContent>
    </Menu>
  );
}

type RailV3Props = {
  locale: string;
  base: string;
  pathname: string;
  active: DestinationKey | null;
  collapsed: boolean;
  jobsNew: number;
  applications?: number;
  game: boolean;
  scored: boolean;
  hidden: string[];
  locked: string[];
  planLabel: string;
  note: ShellNote;
  meProps: Omit<MeProps, "variant">;
};

/**
 * App v3 · level C (Pedro, 2026-12-13): OpenBot's shell. A 56 px icon rail (logo, Registar, the destinations with
 * tooltips and badges, the account) and a context column with the views and tools of the destination you are in (Vagas
 * views, Candidaturas stages, Dinheiro and Perfil tools, the account pages). The top bar's panel button hides the
 * column; the rail stays. Desktop only (≥ 900 px): phones keep the v2 top bar, bottom bar and +.
 */
function RailV3({ locale, base, pathname, active, collapsed, jobsNew, applications, game, scored, hidden, locked, planLabel, note, meProps }: RailV3Props) {
  const l = appLocale(locale);
  const c = SHELL_COPY[l];
  const v = SHELL_V3_COPY[l];
  const { openCapture } = useCapture();
  const params = useSearchParams();
  const groups = contextGroups({
    active,
    base,
    pathname,
    search: new URLSearchParams(params?.toString() ?? ""),
    scored,
    hidden,
    locked,
    game,
    labels: {
      groups: v.groups,
      overview: v.overview,
      allApplications: v.allApplications,
      nav: c.nav,
      views: JOBS_COPY[l].v2.bar.views,
      status: APPLICATIONS_COPY[l].status,
      tools: c.palette.tools,
      progress: progressLabel(locale),
      invites: c.me.invites,
      shortcuts: v.keys.link,
    },
  });
  const atProgress = game && pathname.replace(/\/$/, "") === `${base}/progress`;
  const act = useShellActivity();
  // AI rings: preparations work for Vagas, CV with AI for Perfil.
  const working: Partial<Record<DestinationKey, boolean>> = { jobs: (act?.prep.running ?? 0) > 0, profile: (act?.cv.running ?? 0) > 0 };
  return (
    <aside className="v2-side v3-side" aria-label={c.nav.label}>
      <div className="v3-rail">
        <Link href={base} className="v3-rail-logo" aria-label="SOJI">
          <span className="v2-logo" aria-hidden="true"><BrandMark /></span>
        </Link>
        {active && REGISTER_DESTINATIONS.includes(active) && (
          <SideTip label={c.capture.register} show>
            <button type="button" className="v3-rail-add" onClick={() => openCapture()} aria-label={c.capture.register}>
              <Plus aria-hidden="true" />
            </button>
          </SideTip>
        )}
        <nav className="v3-rail-nav" aria-label={c.nav.label}>
          {destinations(base).map((d) => {
            const Icon = ICONS[d.key];
            const count = d.key === "applications" ? applications : undefined;
            return (
              <SideTip key={d.key} label={c.nav[d.key]} show>
                <Link href={d.href} className="v3-rail-item" aria-current={active === d.key && !(d.key === "today" && atProgress) ? "page" : undefined} aria-label={c.nav[d.key]}>
                  <Icon aria-hidden="true" />
                  <AiRing running={!!working[d.key]} />
                  {working[d.key] && <span className="sr-only">{v.dock.working}</span>}
                  {d.key === "jobs" && jobsNew > 0 && (
                    <span className="v3-rail-badge num">
                      <span aria-hidden="true">{jobsNew > 9 ? "9+" : jobsNew}</span>
                      <span className="sr-only">{c.counts.jobsNew[jobsNew === 1 ? 0 : 1].replace("{n}", String(jobsNew))}</span>
                    </span>
                  )}
                  {!!count && <span className="sr-only">{c.counts.applications.replace("{n}", String(count))}</span>}
                </Link>
              </SideTip>
            );
          })}
          {game && (
            <SideTip label={progressLabel(locale)} show>
              <Link href={`${base}/progress`} className="v3-rail-item" aria-current={atProgress ? "page" : undefined} aria-label={progressLabel(locale)}>
                <Trophy aria-hidden="true" />
              </Link>
            </SideTip>
          )}
        </nav>
        <div className="v3-rail-foot">
          {/* Help moved into the account menu (Pedro, 2026-12-13); the rail shows the AI credits instead. */}
          <CreditsCounter locale={locale} base={base} />
          <AccountMenu {...meProps} variant="rail" />
        </div>
      </div>
      <div className="v3-ctx" inert={collapsed || undefined}>
        <div className="v3-ctx-head">
          <span className="v3-ctx-title">{active ? c.nav[active] : v.groups.account}</span>
          <span className="v3-ctx-sub">{planLabel}</span>
        </div>
        <button type="button" className="v3-ctx-search" onClick={() => window.dispatchEvent(new Event("soji:palette"))}>
          <Search aria-hidden="true" />
          <span>{v.search}</span>
          <kbd className="v2-kbd">⌘K</kbd>
        </button>
        <div className="v3-ctx-groups">
          {groups.map((g) => (
            <section key={g.id} className="v3-ctx-group" aria-label={g.title}>
              <h2 className="v3-ctx-group-title">{g.title}</h2>
              <ul>
                {g.links.map((x) => (
                  <li key={x.id}>
                    <Link href={x.href} className="v3-ctx-link" aria-current={x.active ? "page" : undefined}>
                      <span className="v3-ctx-link-label">{x.label}</span>
                      {x.locked && <Lock aria-hidden="true" className="v3-ctx-lock" />}
                      {x.id === "all" && g.id === "stages" && !!applications && <span className="v3-ctx-count num">{applications}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="v3-ctx-foot">
          <SideNote note={note} c={c} />
        </div>
      </div>
    </aside>
  );
}
