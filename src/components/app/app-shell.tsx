"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import {
  CreditCard,
  Files,
  GraduationCap,
  KanbanSquare,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { SectionTabs } from "./section-tabs";
import { NotificationsBell } from "./notifications-bell";
import { CommandPalette, type PaletteItem } from "./command-palette";
import type { APP_COPY } from "@/lib/app/copy";
import type { Feature } from "@/lib/app/entitlements";
import type { Plan } from "@/lib/app/account";
import { PRO_MEMBER_KEY } from "@/lib/pro/gate-storage";

type Copy = (typeof APP_COPY)["en"];

export type ShellProps = {
  locale: string;
  base: string; // "/app" or "/pt/app"
  copy: Copy;
  user: { name: string; email: string };
  plan: Plan;
  paid: boolean;
  /** Offered PRO (APP-136): labelled on its own, never as a subscription. */
  granted?: boolean;
  readOnly: boolean;
  trialDaysLeft: number | null;
  /** Features the account may not even view: shown with a lock (DS5). */
  locked: Feature[];
  /** Menu entries not ready yet (QA B-10: the Academy while it is closed). */
  hidden?: string[];
  signOut: () => Promise<void>;
  children: React.ReactNode;
};

/** `match`: other pages of the same section that keep this entry highlighted. */
type Item = { key: string; href: string; label: string; icon: LucideIcon; feature?: Feature; match?: string[] };

function navGroups(c: Copy, base: string, hidden: string[] = []): { label: string | null; items: Item[] }[] {
  return allGroups(c, base)
    .map((g) => ({ ...g, items: g.items.filter((it) => !hidden.includes(it.key)) }))
    .filter((g) => g.items.length);
}

/**
 * Menu by the person's journey (council 2026-11-18): find → apply → work → get paid. Pages that belong together are one entry
 * with tabs on top (SECTIONS): Jobs = jobs (For you, all, prepared) + scam check; CV = profile + versions + check; Platforms = platforms + work;
 * Money = finance + calculator. Every page keeps its own address.
 */
function allGroups(c: Copy, base: string): { label: string | null; items: Item[] }[] {
  return [
    {
      label: null,
      items: [
        { key: "home", href: base, label: c.nav.today, icon: LayoutDashboard },
      ],
    },
    {
      label: c.nav.groups.search,
      items: [
        { key: "matches", href: `${base}/jobs`, label: c.nav.jobsSection, icon: Sparkles, match: [`${base}/matches`, `${base}/scam-check`] },
        { key: "applications", href: `${base}/applications`, label: c.nav.applications, icon: KanbanSquare, feature: "applications", match: [`${base}/interview`, `${base}/calendar`] },
        { key: "profile", href: `${base}/profile`, label: c.nav.cv, icon: Files, match: [`${base}/cv`, `${base}/cv-check`, `${base}/human-review`] },
      ],
    },
    {
      label: c.nav.groups.work,
      items: [
        // Audit 2026-11-25 (phase 2): one "Money" entry; platforms, hours and work are tabs inside it.
        { key: "finance", href: `${base}/finance`, label: c.nav.money, icon: Wallet, match: [`${base}/platforms`, `${base}/work`, `${base}/calculator`, `${base}/vault`, `${base}/report`, `${base}/year`, `${base}/payouts`] },
      ],
    },
    { label: c.nav.groups.learn, items: [{ key: "academy", href: `${base}/academy`, label: c.nav.academy, icon: GraduationCap, feature: "academy" }] },
    {
      label: c.nav.groups.account,
      items: [
        { key: "billing", href: `${base}/billing`, label: c.nav.billing, icon: CreditCard },
        { key: "settings", href: `${base}/settings`, label: c.nav.settings, icon: Settings },
        { key: "help", href: `${base}/help`, label: c.nav.help, icon: LifeBuoy },
      ],
    },
  ];
}

/** Tabs shown on top of the pages of one menu entry. */
function sections(c: Copy, base: string): { key: string; href: string; label: string }[][] {
  return [
    [
      { key: "jobs", href: `${base}/jobs`, label: c.nav.allJobs },
      { key: "scam-check", href: `${base}/scam-check`, label: c.nav.scamCheck },
    ],
    [
      { key: "applications", href: `${base}/applications`, label: c.nav.applications },
      { key: "calendar", href: `${base}/calendar`, label: c.nav.agenda },
      { key: "interview", href: `${base}/interview`, label: c.nav.interview },
    ],
    [
      { key: "profile", href: `${base}/profile`, label: c.nav.profile },
      { key: "cv", href: `${base}/cv`, label: c.nav.versions },
      { key: "cv-check", href: `${base}/cv-check`, label: c.nav.check },
      { key: "human-review", href: `${base}/human-review`, label: c.nav.humanReview },
    ],
    [
      // "Your year" and "Ways to get paid" are reached from Report and Platforms (audit 2026-11-25, phase 2).
      { key: "finance", href: `${base}/finance`, label: c.nav.finance },
      { key: "platforms", href: `${base}/platforms`, label: c.nav.platforms },
      { key: "work", href: `${base}/work`, label: c.nav.work },
      { key: "vault", href: `${base}/vault`, label: c.nav.vault },
      { key: "report", href: `${base}/report`, label: c.nav.report },
      { key: "calculator", href: `${base}/calculator`, label: c.nav.calculator },
    ],
  ];
}

export function SectionNav({ copy, base, hidden = [] }: Pick<ShellProps, "copy" | "base" | "hidden">) {
  const pathname = usePathname() ?? "";
  for (const tabs of sections(copy, base)) {
    const current = tabs.find((t) => isActive(pathname, t.href, base));
    const shown = tabs.filter((t) => !hidden.includes(t.key));
    if (current && shown.length > 1) return <SectionTabs items={shown} current={current.key} />;
  }
  return null;
}

export function paletteItems(c: Copy, base: string, hidden: string[] = []): PaletteItem[] {
  const seen = new Set(navGroups(c, base, hidden).flatMap((g) => g.items.map((it) => it.key)));
  // Every page is findable by its own name, including the tabs inside a menu entry.
  const tabs = sections(c, base).flat().filter((t) => !seen.has(t.key) && !hidden.includes(t.key));
  const pages = [...navGroups(c, base, hidden).flatMap((g) => g.items), ...tabs].map((it) => ({ id: it.key, label: it.label, group: c.palette.pages, href: it.href }));
  return [
    ...pages,
    { id: "act-new", label: c.palette.newApplication, group: c.palette.actions, href: `${base}/applications`, keywords: "application candidatura" },
    { id: "act-import", label: c.palette.importCv, group: c.palette.actions, href: `${base}/profile`, keywords: "cv upload" },
    // Was labelled with the "add reminder" key (APP-514): it opens the calculator on its "Compare jobs" tab.
    { id: "act-compare", label: c.palette.compareJobs, group: c.palette.actions, href: `${base}/calculator?tab=compare`, keywords: "compare comparar vagas jobs" },
  ];
}

const isActive = (pathname: string, href: string, base: string) => (href === base ? pathname === base || pathname === `${base}/` : pathname === href || pathname.startsWith(`${href}/`));

const initials = (name: string, email: string) =>
  (name.trim() || email)
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

/** 768–1023 px: the sidebar starts as icons so the content keeps its width (UI audit L-01, DS §3). */
const TABLET = "(min-width: 768px) and (max-width: 1023px)";
function useTabletWidth() {
  return useSyncExternalStore(
    (on) => {
      const mq = window.matchMedia(TABLET);
      mq.addEventListener("change", on);
      return () => mq.removeEventListener("change", on);
    },
    () => window.matchMedia(TABLET).matches,
    () => false,
  );
}

export function AppShell(props: ShellProps) {
  const tablet = useTabletWidth();
  // Tells the public site this browser belongs to a paid account, so the SOJI Pro popup on "Apply" stays away (2026-11-26).
  const paidNow = props.paid && !props.readOnly;
  useEffect(() => {
    try {
      if (paidNow) window.localStorage.setItem(PRO_MEMBER_KEY, "1");
      else window.localStorage.removeItem(PRO_MEMBER_KEY);
    } catch {
      /* ignore */
    }
  }, [paidNow]);
  // The person's own toggle wins, but only for the width class it was made in.
  const [choice, setChoice] = useState<{ tablet: boolean; open: boolean } | null>(null);
  const open = choice && choice.tablet === tablet ? choice.open : !tablet;
  return (
    <SidebarProvider open={open} onOpenChange={(o) => setChoice({ tablet, open: o })}>
      <AppSidebar {...props} />
      <a href="#app-main" className="sr-only z-50 rounded-md bg-card px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        {props.copy.top.skip}
      </a>
      <SidebarInset className="min-w-0 bg-background">
        <TopBar {...props} />
        {/* SidebarInset is already the <main> landmark; this is the skip-link target. */}
        <div id="app-main" tabIndex={-1} className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 pt-4 pb-28 outline-none md:px-6 md:pt-6 md:pb-10">
          <SectionNav copy={props.copy} base={props.base} hidden={props.hidden} />
          <div>{props.children}</div>
        </div>
        <TabBar {...props} />
      </SidebarInset>
      <CommandPalette items={paletteItems(props.copy, props.base, props.hidden)} labels={{ ...props.copy.palette }} />
    </SidebarProvider>
  );
}

function AppSidebar({ copy, base, locked, plan, paid, granted, readOnly, trialDaysLeft, hidden }: ShellProps) {
  const pathname = usePathname() ?? "";
  const { setOpenMobile } = useSidebar();
  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="px-3 pt-4">
        <div className="flex items-center gap-2.5 px-1 pb-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-button text-[13px] font-bold text-white">S</span>
          <span className="font-semibold group-data-[collapsible=icon]:hidden">SOJI</span>
          <span className="ml-auto rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand group-data-[collapsible=icon]:hidden">{copy.plan[granted ? "GRANTED" : plan]}</span>
        </div>
      </SidebarHeader>
      <SidebarContent className="px-1 pb-3 [mask-image:linear-gradient(to_bottom,black_calc(100%-24px),transparent)]">
        {navGroups(copy, base, hidden).map((g, i) => (
          <SidebarGroup key={i} className="py-1">
            {g.label && <SidebarGroupLabel>{g.label}</SidebarGroupLabel>}
            <SidebarMenu>
              {g.items.map((it) => {
                const active = isActive(pathname, it.href, base) || !!it.match?.some((m) => isActive(pathname, m, base));
                const isLocked = !!it.feature && locked.includes(it.feature);
                return (
                  <SidebarMenuItem key={it.key}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={it.label}
                      className="h-9 data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground"
                    >
                      <Link href={it.href} onClick={() => setOpenMobile(false)} aria-current={active ? "page" : undefined}>
                        <it.icon />
                        <span>{it.label}</span>
                        {isLocked && <Lock className="ml-auto size-3.5 text-muted-foreground" aria-label={copy.locked} />}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="p-3 group-data-[collapsible=icon]:hidden">
        <SideCard copy={copy} base={base} paid={paid} readOnly={readOnly} plan={plan} trialDaysLeft={trialDaysLeft} />
      </SidebarFooter>
    </Sidebar>
  );
}

/** Contextual card at the bottom of the sidebar (DS6). */
function SideCard({ copy, base, paid, readOnly, plan, trialDaysLeft }: Pick<ShellProps, "copy" | "base" | "paid" | "readOnly" | "plan" | "trialDaysLeft">) {
  const s = copy.side;
  const card = (title: string, body: string, cta?: string) => (
    <div className="rounded-xl border bg-card p-3.5">
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{body}</p>
      {cta && (
        <Button asChild size="sm" className="mt-3 w-full bg-brand-button text-white hover:bg-brand-button/90">
          <Link href={`${base}/billing`}>{cta}</Link>
        </Button>
      )}
    </div>
  );
  if (plan === "TRIAL") return card(s.trialTitle, s.trialBody.replace("{days}", String(trialDaysLeft ?? 0)), s.trialCta);
  if (paid) return card(s.paidTitle, s.paidBody);
  if (readOnly) return card(s.readOnlyTitle, s.readOnlyBody, s.readOnlyCta);
  return card(s.freeTitle, s.freeBody, s.freeCta);
}

function ThemeMenu({ copy }: { copy: Copy }) {
  const { setTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11 md:size-9" aria-label={copy.top.theme}>
          <Sun className="size-4 dark:hidden" />
          <Moon className="hidden size-4 dark:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setTheme("light")}>
          <Sun /> {copy.top.light}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("dark")}>
          <Moon /> {copy.top.dark}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("system")}>
          <Monitor /> {copy.top.system}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function TopBar({ copy, user, base, signOut, locale }: ShellProps) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/70 md:h-16 md:px-6">
      <SidebarTrigger className="hidden md:inline-flex" aria-label={copy.top.collapse} />
      <span className="grid size-7 place-items-center rounded-lg bg-brand-button text-[13px] font-bold text-white md:hidden" aria-hidden>
        S
      </span>
      <Button variant="outline" className="ml-1 hidden h-9 w-64 justify-start gap-2 bg-card font-normal text-muted-foreground lg:flex" onClick={() => window.dispatchEvent(new Event("soji:palette"))}>
        <Search className="size-4" />
        {copy.top.search}
        <kbd className="ml-auto rounded border px-1.5 text-[11px] font-medium">⌘K</kbd>
      </Button>
      <div className="ml-auto flex items-center gap-1">
        <NotificationsBell locale={locale} labels={{ ...copy.bell, open: copy.top.notifications }} />
        <ThemeMenu copy={copy} />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="grid size-11 place-items-center rounded-full border bg-muted text-xs font-semibold md:size-9"
              aria-label={copy.top.account}
            >
              {initials(user.name, user.email)}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="truncate font-normal">
              <span className="block truncate font-medium">{user.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href={`${base}/billing`}>
                <CreditCard /> {copy.nav.billing}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`${base}/settings`}>
                <Settings /> {copy.nav.settings}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void signOut()}>
              <LogOut /> {copy.top.signOut}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

/** Mobile bottom tab bar (council 2026-11-18): Hoje · Vagas · Candidaturas · Plataformas · Mais (opens the full menu sheet). */
function TabBar({ copy, base, locked }: ShellProps) {
  const pathname = usePathname() ?? "";
  const { setOpenMobile } = useSidebar();
  // Audit 2026-11-25 C5: daily tasks only (Today, Jobs, Applications, CV); Platforms and Money are in "More".
  void locked;
  const tabs: { href: string; label: string; icon: LucideIcon; match?: string[] }[] = [
    { href: base, label: copy.nav.today, icon: LayoutDashboard },
    { href: `${base}/jobs`, label: copy.nav.jobsSection, icon: Sparkles, match: [`${base}/matches`, `${base}/scam-check`] },
    { href: `${base}/applications`, label: copy.nav.applications, icon: KanbanSquare, match: [`${base}/interview`] },
    { href: `${base}/profile`, label: copy.nav.cv, icon: Files, match: [`${base}/cv`, `${base}/cv-check`, `${base}/human-review`] },
  ];
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-card px-1 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden"
      aria-label={copy.nav.more}
    >
      {tabs.map((t) => {
        const active = isActive(pathname, t.href, base) || !!t.match?.some((m) => isActive(pathname, m, base));
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] ${active ? "text-brand" : "text-muted-foreground"}`}
          >
            <t.icon className="size-5 shrink-0" />
            <span className="max-w-full truncate">{t.label}</span>
          </Link>
        );
      })}
      <button type="button" onClick={() => setOpenMobile(true)} className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] text-muted-foreground">
        <Menu className="size-5" />
        {copy.nav.more}
      </button>
    </nav>
  );
}
