"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlarmClock,
  Banknote,
  Briefcase,
  Calculator,
  CalendarDays,
  Clock,
  CreditCard,
  FileCheck,
  FileText,
  GraduationCap,
  Landmark,
  Layers,
  LifeBuoy,
  ListChecks,
  MessagesSquare,
  Scale,
  Columns3,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  UserRound,
  UserRoundCheck,
  Wallet,
  ArrowLeftRight,
  Lock,
  type LucideIcon,
} from "lucide-react";
import { CommandDialog, commandMatches, type CommandGroup } from "../ui/command-dialog";
import { useCapture } from "../capture/capture-provider";
import { isSearchShortcut, modalLayerOpen } from "../hooks/shortcuts";
import { paletteEntries } from "./palette-items";
import { useUpgrade } from "../trial/trial-dialog";
import { searchApplications } from "@/app/actions/app-search";
import { captureSojiJobs, type CaptureJob } from "@/app/actions/app-capture";
import { SHELL_COPY } from "@/lib/app/copy-shell";
import { appLocale } from "@/lib/app/copy";
import { announceNav } from "@/components/app/v2/hooks/nav-event";

/**
 * ⌘K of the v2 shell (APP-514). Opens with ⌘K / Ctrl+K and the "soji:palette" event (top-bar search and the mobile
 * magnifier). Groups: Go to (the 5 destinations), Actions (quick capture → openCapture), Tools, Jobs (SOJI jobs read once
 * per opening and filtered here) and Applications (server search, 200 ms after typing, from 2 characters).
 */
const ICON: Record<string, LucideIcon> = {
  sun: Sun,
  search: Search,
  layers: Layers,
  wallet: Wallet,
  user: UserRound,
  earning: Banknote,
  hours: Clock,
  application: Briefcase,
  reminder: AlarmClock,
  platforms: Layers,
  work: ListChecks,
  vault: Landmark,
  report: FileText,
  year: Sparkles,
  calculator: Calculator,
  compare: Scale,
  compareJobs: Columns3,
  payouts: ArrowLeftRight,
  statement: FileCheck,
  calendar: CalendarDays,
  interview: MessagesSquare,
  scamCheck: ShieldCheck,
  cvVersions: FileText,
  cvCheck: UserRoundCheck,
  humanReview: UserRoundCheck,
  academy: GraduationCap,
  billing: CreditCard,
  settings: Settings,
  help: LifeBuoy,
};

/** The visible top-bar search button (desktop field or mobile magnifier): focus returns there after ⌘K → trial dialog. */
const paletteTrigger = () =>
  [...document.querySelectorAll<HTMLElement>(".v2-search, .v2-top-search")].find((el) => el.offsetParent !== null) ?? null;

const icon = (k: string) => {
  const I = ICON[k] ?? Search;
  return <I />;
};

export function CommandPaletteV2({ locale, base, hidden = [], locked = [] }: { locale: string; base: string; hidden?: string[]; locked?: string[] }) {
  const c = SHELL_COPY[appLocale(locale)];
  const router = useRouter();
  const { openCapture } = useCapture();
  const upgrade = useUpgrade();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [jobs, setJobs] = React.useState<CaptureJob[] | null>(null);
  const [apps, setApps] = React.useState<{ q: string; rows: { id: string; title: string; company: string | null }[] } | null>(null);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isSearchShortcut(e)) return;
      // Same rule as the N key: never on top of another modal layer (the ⌘K itself can still be closed with ⌘K).
      if (modalLayerOpen(document, ".v2-command")) return;
      e.preventDefault();
      setOpen((o) => !o);
    };
    const onOpen = () => {
      if (!modalLayerOpen(document, ".v2-command")) setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("soji:palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("soji:palette", onOpen);
    };
  }, []);

  // SOJI jobs: read once per opening (titles only), filtered in the browser.
  React.useEffect(() => {
    if (!open || jobs) return;
    let live = true;
    captureSojiJobs(locale)
      .then((rows) => live && setJobs(rows))
      .catch(() => live && setJobs([]));
    return () => {
      live = false;
    };
  }, [open, jobs, locale]);

  // Applications: server search from 2 characters, 200 ms after typing; stale answers are ignored.
  const term = q.trim();
  const searching = term.length >= 2;
  React.useEffect(() => {
    if (!open || !searching) return;
    let live = true;
    const t = setTimeout(() => {
      searchApplications(term)
        .then((rows) => live && setApps({ q: term, rows }))
        .catch(() => live && setApps({ q: term, rows: [] }));
    }, 200);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [open, searching, term]);

  const entries = React.useMemo(() => paletteEntries(c, base, hidden, locked), [c, base, hidden, locked]);

  const groups = React.useMemo<CommandGroup[]>(() => {
    const go = (href: string) => () => {
      announceNav(href);
      router.push(href);
    };
    // Same page: keep its query (Vagas' `cmp`, view and filters), minus open layers (APP-518 QA I1).
    const goKeep = (href: string) => () => {
      if (window.location.pathname !== href) {
        announceNav(href);
        return router.push(href);
      }
      const q = new URLSearchParams(window.location.search);
      q.delete("job");
      q.delete("compare");
      const s = q.toString().replace(/%2C/gi, ",").replace(/%3A/gi, ":");
      announceNav(s ? `${href}?${s}` : href);
      router.push(s ? `${href}?${s}` : href);
    };
    const byGroup = (g: "destinations" | "tools" | "actions") =>
      entries
        .filter((e) => e.group === g)
        .map((e) => ({
          id: e.id,
          label: e.label,
          keywords: e.keywords,
          // A paid tool on a plan that cannot open it: lock + "Pro", and the shared trial dialog (APP-523).
          icon: "locked" in e && e.locked ? <Lock /> : icon(e.icon),
          ...("locked" in e && e.locked ? { description: upgrade.trialAvailable ? c.palette.locked : c.palette.lockedPro } : {}),
          onSelect: "capture" in e ? () => openCapture(e.capture) : "locked" in e && e.locked ? () => upgrade.open({ returnFocus: paletteTrigger }) : e.keepQuery ? goKeep(e.href) : go(e.href),
        }));
    const jobItems = searching
      ? (jobs ?? []).map((j) => ({ id: `j-${j.slug}`, label: j.title, description: j.company, icon: <Briefcase />, onSelect: go(`${base}/jobs?job=${encodeURIComponent(j.slug)}`) }))
      : [];
    const appItems =
      searching && apps?.q === term
        ? apps.rows.map((r) => ({ id: `p-${r.id}`, label: r.title, description: r.company ?? undefined, icon: <Layers />, onSelect: go(`${base}/applications?app=${encodeURIComponent(r.id)}`) }))
        : [];
    return commandMatches(
      [
        { id: "destinations", label: c.palette.groups.destinations, items: byGroup("destinations") },
        { id: "actions", label: c.palette.groups.actions, items: byGroup("actions") },
        { id: "tools", label: c.palette.groups.tools, items: byGroup("tools") },
        { id: "jobs", label: c.palette.groups.jobs, items: jobItems },
        { id: "applications", label: c.palette.groups.applications, items: appItems, filter: false },
      ],
      q,
      { max: term ? 5 : 20 },
    );
  }, [entries, jobs, apps, searching, term, q, base, c, router, openCapture, upgrade]);

  const loading = open && searching && (apps?.q !== term || jobs === null);

  return (
    <CommandDialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQ("");
      }}
      title={c.palette.title}
      placeholder={c.palette.placeholder}
      query={q}
      onQueryChange={setQ}
      groups={groups}
      emptyText={c.palette.empty}
      loading={loading}
      loadingText={c.palette.searching}
    />
  );
}
