import { describe, expect, it } from "vitest";
import { TABBAR_KEYS, accountMenuDestinations, activeDestination, destinations, pathMatches, tabbarDestinations } from "./nav-config";
import { appWidthFor } from "../hooks/use-app-width";

describe("v2 navigation (APP-511)", () => {
  const base = "/pt/app";

  it("has the six destinations in order, Calendar between Candidaturas and Dinheiro", () => {
    expect(destinations(base).map((d) => d.key)).toEqual(["today", "jobs", "applications", "calendar", "money", "profile"]);
    expect(destinations(base).find((d) => d.key === "calendar")?.href).toBe("/pt/app/calendar");
  });

  it("the phone bottom bar keeps five destinations, without Calendar", () => {
    expect(tabbarDestinations(base).map((d) => d.key)).toEqual(["today", "jobs", "applications", "money", "profile"]);
    expect(TABBAR_KEYS).not.toContain("calendar");
    expect(tabbarDestinations(base).every((d) => destinations(base).some((x) => x.key === d.key && x.href === d.href))).toBe(true);
  });

  it("Calendar is its own destination, no longer a sub-route of Candidaturas", () => {
    expect(destinations(base).find((d) => d.key === "applications")?.match).not.toContain("/pt/app/calendar");
    expect(activeDestination("/pt/app/calendar", base)).toBe("calendar");
    expect(activeDestination("/pt/app/calendar/", base)).toBe("calendar");
    expect(activeDestination("/app/calendar", "/app")).toBe("calendar");
    expect(activeDestination("/pt/app/calendarx", base)).toBeNull();
    expect(activeDestination("/pt/app/applications", base)).toBe("applications");
  });

  it("the account menu lists Calendar below 900 px only, so every destination is reachable on phones", () => {
    expect(accountMenuDestinations(base, "wide")).toEqual([]);
    for (const w of ["narrow", "compact"] as const) {
      expect(accountMenuDestinations(base, w).map((d) => d.key)).toEqual(["calendar"]);
      expect(accountMenuDestinations(base, w)[0]?.href).toBe("/pt/app/calendar");
      const phone = [...tabbarDestinations(base), ...accountMenuDestinations(base, w)].map((d) => d.key).sort();
      expect(phone).toEqual(destinations(base).map((d) => d.key).sort());
    }
  });

  it("calendar move: every route outside /calendar keeps the destination it had before", () => {
    // Snapshot of every page under app/(shell) (except /calendar, which moved from applications to calendar).
    const before: Record<string, string | null> = {
      "": "today", progress: "today",
      jobs: "jobs", matches: "jobs", "matches/feedback": "jobs", prepare: "jobs", "scam-check": "jobs",
      applications: "applications", interview: "applications", "interview/abc": "applications",
      finance: "money", "finance/statement": "money", platforms: "money", work: "money", vault: "money", report: "money", year: "money", calculator: "money", payouts: "money",
      profile: "profile", cv: "profile", "cv-check": "profile", "human-review": "profile",
      academy: null, billing: null, settings: null, help: null, "help/new": null, "help/artigo/x": null, kit: null, preview: null,
    };
    for (const [route, key] of Object.entries(before)) {
      const path = route ? `${base}/${route}` : base;
      expect([path, activeDestination(path, base)]).toEqual([path, key]);
    }
    expect(activeDestination("/pt/app/calendar/2026-12", base)).toBe("calendar");
  });

  it("the home matches only itself", () => {
    expect(pathMatches("/pt/app", base, base)).toBe(true);
    expect(pathMatches("/pt/app/", base, base)).toBe(true);
    expect(pathMatches("/pt/app/jobs", base, base)).toBe(false);
  });

  it.each([
    ["/pt/app", "today"],
    ["/pt/app/jobs", "jobs"],
    ["/pt/app/jobs/x", "jobs"],
    ["/pt/app/matches", "jobs"],
    ["/pt/app/scam-check", "jobs"],
    ["/pt/app/applications", "applications"],
    ["/pt/app/calendar", "calendar"],
    ["/pt/app/interview/abc", "applications"],
    ["/pt/app/finance", "money"],
    ["/pt/app/finance/statement", "money"],
    ["/pt/app/platforms", "money"],
    ["/pt/app/vault", "money"],
    ["/pt/app/payouts", "money"],
    ["/pt/app/profile", "profile"],
    ["/pt/app/cv", "profile"],
    ["/pt/app/cv-check", "profile"],
    ["/pt/app/human-review", "profile"],
  ])("%s → %s", (path, key) => {
    expect(activeDestination(path, base)).toBe(key);
  });

  it("account pages have no active destination", () => {
    for (const p of ["/pt/app/billing", "/pt/app/settings", "/pt/app/help", "/pt/app/academy"]) expect(activeDestination(p, base)).toBeNull();
  });

  it("does not match a prefix of another word", () => {
    expect(activeDestination("/pt/app/jobsearch", base)).toBeNull();
  });

  it("works with the English base without a locale prefix", () => {
    expect(activeDestination("/app/finance", "/app")).toBe("money");
    expect(activeDestination("/app", "/app")).toBe("today");
  });

  it("device class breakpoints", () => {
    expect(appWidthFor(390)).toBe("narrow");
    expect(appWidthFor(559)).toBe("narrow");
    expect(appWidthFor(560)).toBe("compact");
    expect(appWidthFor(899)).toBe("compact");
    expect(appWidthFor(900)).toBe("wide");
  });
});
