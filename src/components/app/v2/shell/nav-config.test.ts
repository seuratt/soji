import { describe, expect, it } from "vitest";
import { activeDestination, destinations, pathMatches } from "./nav-config";
import { appWidthFor } from "../hooks/use-app-width";

describe("v2 navigation (APP-511)", () => {
  const base = "/pt/app";

  it("has the five destinations in order", () => {
    expect(destinations(base).map((d) => d.key)).toEqual(["today", "jobs", "applications", "money", "profile"]);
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
    ["/pt/app/calendar", "applications"],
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
