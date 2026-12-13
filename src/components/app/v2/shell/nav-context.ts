/**
 * App v3 · level C shell: what the context column lists for each destination (OpenBot's list beside the icon rail).
 * Pure data, so the active rules are unit tested. Every link opens a page or a URL view that already exists:
 * Vagas views (`?view=`, jobs-query.ts), Candidaturas stages (`?st=`, applications-view.ts) and the tools of ⌘K.
 */
import type { DestinationKey } from "./nav-config";
import type { JobsView } from "@/lib/app/jobs-query";
import { FUNNEL_CHIPS } from "@/lib/app/applications-view";

export type CtxLink = { id: string; label: string; href: string; active: boolean; locked?: boolean };
export type CtxGroup = { id: string; title: string; links: CtxLink[] };

export type CtxLabels = {
  groups: { views: string; stages: string; tools: string; account: string; day: string };
  overview: string;
  allApplications: string;
  nav: Record<DestinationKey, string>;
  views: Record<JobsView, string>;
  status: Record<string, string>;
  tools: Record<string, string>;
  progress: string;
  invites: string;
  /** Atalhos page link (account group). */
  shortcuts?: string;
};

export type CtxInput = {
  /** Active destination, or null on account pages (Plano, Definições, Ajuda…). */
  active: DestinationKey | null;
  base: string;
  pathname: string;
  search: URLSearchParams;
  labels: CtxLabels;
  /** Paid plan (Pro or trial): "Para ti" exists (jobsViews). */
  scored: boolean;
  /** Account-menu keys switched off for this account (academy, invites, interview, human-review). */
  hidden: string[];
  /** Tools the plan cannot open: shown with a lock (the page itself offers the upgrade). */
  locked: string[];
  game: boolean;
};

const strip = (s: string) => (s.length > 1 && s.endsWith("/") ? s.slice(0, -1) : s);

export function contextGroups(i: CtxInput): CtxGroup[] {
  const path = strip(i.pathname);
  const at = (p: string) => path === strip(`${i.base}/${p}`) || path.startsWith(`${i.base}/${p}/`);
  const l = i.labels;
  const tool = (key: string, p: string, hide?: string): CtxLink | null =>
    hide && i.hidden.includes(hide) ? null : { id: key, label: l.tools[key] ?? key, href: `${i.base}/${p}`, active: at(p.split("?")[0]!), ...(i.locked.includes(key) ? { locked: true } : {}) };
  const only = (links: (CtxLink | null)[]) => links.filter((x): x is CtxLink => !!x);

  switch (i.active) {
    case "today": {
      const home = path === strip(i.base);
      return [
        { id: "day", title: l.groups.day, links: only([
          { id: "overview", label: l.overview, href: i.base, active: home },
          i.game ? { id: "progress", label: l.progress, href: `${i.base}/progress`, active: at("progress") } : null,
          { id: "calendar", label: l.nav.calendar, href: `${i.base}/calendar`, active: false },
        ]) },
      ];
    }
    case "jobs": {
      // Distill 2026-12-13 (Pedro): three views. Vagas IA and Remotas are toggles in the Vagas bar (old `?view=ai|remote`
      // links show Todas with that toggle on); Preparadas moved to Candidaturas (`?view=prepared` redirects there).
      const views: JobsView[] = i.scored ? ["foryou", "all", "saved"] : ["all", "saved"];
      const onList = path === strip(`${i.base}/jobs`);
      const asked = i.search.get("view") as JobsView | null;
      const current = asked === "ai" || asked === "remote" ? "all" : (asked ?? views[0]);
      return [
        { id: "views", title: l.groups.views, links: views.map((v, n) => ({
          id: v,
          label: l.views[v],
          // The first view is the default and is never written in the URL (jobs-query.ts).
          href: n === 0 ? `${i.base}/jobs` : `${i.base}/jobs?view=${v}`,
          active: onList && current === v,
        })) },
        { id: "tools", title: l.groups.tools, links: only([tool("scamCheck", "scam-check")]) },
      ];
    }
    case "applications": {
      const onList = path === strip(`${i.base}/applications`);
      const st = i.search.get("st");
      return [
        { id: "stages", title: l.groups.stages, links: [
          { id: "all", label: l.allApplications, href: `${i.base}/applications`, active: onList && !st },
          ...FUNNEL_CHIPS.map((s) => ({ id: s, label: l.status[s] ?? s, href: `${i.base}/applications?st=${s}`, active: onList && st === s })),
        ] },
        { id: "tools", title: l.groups.tools, links: only([tool("interview", "interview", "interview"), { id: "calendar", label: l.nav.calendar, href: `${i.base}/calendar`, active: false }]) },
      ];
    }
    case "money":
      return [
        { id: "money", title: l.nav.money, links: only([
          { id: "overview", label: l.overview, href: `${i.base}/finance`, active: path === strip(`${i.base}/finance`) },
          tool("statement", "finance/statement"),
          tool("platforms", "platforms"),
          tool("work", "work"),
          tool("payouts", "payouts"),
        ]) },
        { id: "tools", title: l.groups.tools, links: only([tool("vault", "vault"), tool("report", "report"), tool("year", "year"), tool("calculator", "calculator")]) },
      ];
    case "profile":
      return [
        { id: "profile", title: l.nav.profile, links: only([
          { id: "overview", label: l.overview, href: `${i.base}/profile`, active: path === strip(`${i.base}/profile`) },
          tool("cvVersions", "cv"),
          tool("cvCheck", "cv-check"),
          tool("humanReview", "human-review", "human-review"),
        ]) },
      ];
    case "calendar":
      return [{ id: "day", title: l.groups.day, links: [
        { id: "calendar", label: l.nav.calendar, href: `${i.base}/calendar`, active: at("calendar") },
        { id: "today", label: l.nav.today, href: i.base, active: false },
      ] }];
    default:
      return [
        { id: "account", title: l.groups.account, links: only([
          tool("billing", "billing"),
          tool("settings", "settings"),
          tool("help", "help"),
          tool("academy", "academy", "academy"),
          i.hidden.includes("invites") ? null : { id: "invites", label: l.invites, href: `${i.base}/referrals`, active: at("referrals") },
          l.shortcuts ? { id: "shortcuts", label: l.shortcuts, href: `${i.base}/shortcuts`, active: at("shortcuts") } : null,
        ]) },
      ];
  }
}
