import { describe, expect, it } from "vitest";
import { contextGroups, type CtxInput } from "./nav-context";

const labels: CtxInput["labels"] = {
  groups: { views: "Views", stages: "Stages", tools: "Tools", account: "Account", day: "Day" },
  overview: "Overview",
  allApplications: "All",
  nav: { today: "Today", jobs: "Jobs", applications: "Applications", calendar: "Calendar", money: "Money", profile: "Profile" },
  views: { foryou: "For you", all: "All", ai: "AI", remote: "Remote", saved: "Saved", prepared: "Prepared" },
  status: { SAVED: "Saved", APPLIED: "Applied" },
  tools: { scamCheck: "Scam", interview: "Interview", billing: "Plan", settings: "Settings", help: "Help", academy: "Academy", platforms: "Platforms" },
  progress: "Progress",
  invites: "Invites",
};
const base = "/pt/app";
const run = (o: Partial<CtxInput>) =>
  contextGroups({ active: null, base, pathname: base, search: new URLSearchParams(), labels, scored: true, hidden: [], locked: [], game: false, ...o });
const active = (g: ReturnType<typeof run>) => g.flatMap((x) => x.links).filter((l) => l.active).map((l) => l.id);

describe("v3 context column", () => {
  it("Vagas: the first view is active without ?view=, and its link never writes the default", () => {
    const g = run({ active: "jobs", pathname: `${base}/jobs` });
    expect(active(g)).toEqual(["foryou"]);
    expect(g[0]!.links[0]!.href).toBe(`${base}/jobs`);
    expect(g[0]!.links[1]!.href).toBe(`${base}/jobs?view=all`);
  });
  it("Vagas: three views (distill 2026-12-13); free plans get no Para ti", () => {
    const g = run({ active: "jobs", pathname: `${base}/jobs` });
    expect(g[0]!.links.map((l) => l.id)).toEqual(["foryou", "all", "saved"]);
    expect(active(run({ active: "jobs", pathname: `${base}/jobs`, search: new URLSearchParams("view=saved") }))).toEqual(["saved"]);
    const free = run({ active: "jobs", pathname: `${base}/jobs`, scored: false });
    expect(free[0]!.links.map((l) => l.id)).toEqual(["all", "saved"]);
    expect(active(free)).toEqual(["all"]);
  });
  it("Vagas: old ?view=ai / ?view=remote links mark Todas (the toggle is on in the bar)", () => {
    expect(active(run({ active: "jobs", pathname: `${base}/jobs`, search: new URLSearchParams("view=remote") }))).toEqual(["all"]);
    expect(active(run({ active: "jobs", pathname: `${base}/jobs`, search: new URLSearchParams("view=ai") }))).toEqual(["all"]);
  });
  it("Candidaturas: ?st= marks the stage; no stage marks All", () => {
    expect(active(run({ active: "applications", pathname: `${base}/applications` }))).toEqual(["all"]);
    expect(active(run({ active: "applications", pathname: `${base}/applications`, search: new URLSearchParams("st=APPLIED") }))).toEqual(["APPLIED"]);
  });
  it("hidden tools are left out and locked tools carry the lock", () => {
    const g = run({ active: "applications", pathname: `${base}/applications`, hidden: ["interview"] });
    expect(g[1]!.links.map((l) => l.id)).toEqual(["calendar"]);
    const m = run({ active: "money", pathname: `${base}/platforms`, locked: ["platforms"] });
    const p = m.flatMap((x) => x.links).find((l) => l.id === "platforms")!;
    expect(p.locked).toBe(true);
    expect(p.active).toBe(true);
  });
  it("account pages list the account links, without invites when hidden", () => {
    const g = run({ active: null, pathname: `${base}/settings`, hidden: ["invites", "academy"] });
    expect(g[0]!.links.map((l) => l.id)).toEqual(["billing", "settings", "help"]);
    expect(active(g)).toEqual(["settings"]);
  });
});
