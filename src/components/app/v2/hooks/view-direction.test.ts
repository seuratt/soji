import { describe, expect, it } from "vitest";
import { logicalPath, VIEW_PARENT, viewDirection } from "./view-direction";

describe("viewDirection (motion M1)", () => {
  it("deeper is forward, back up is back, siblings have no direction", () => {
    expect(viewDirection("/pt/app/finance", "/pt/app/finance/statement")).toBe("fwd");
    expect(viewDirection("/pt/app/finance/statement", "/pt/app/finance")).toBe("back");
    expect(viewDirection("/pt/app/jobs", "/pt/app/applications")).toBe("none");
    expect(viewDirection(null, "/pt/app")).toBe("none");
    expect(viewDirection("/pt/app", "/pt/app")).toBe("none");
  });

  it("Hoje (the App root) is a sibling of the sections, not their parent", () => {
    for (const s of ["jobs", "applications", "calendar", "finance", "profile", "settings"]) {
      expect(viewDirection("/pt/app", `/pt/app/${s}`)).toBe("none");
      expect(viewDirection(`/pt/app/${s}`, "/pt/app")).toBe("none");
      expect(viewDirection("/en/app/", `/en/app/${s}`)).toBe("none");
    }
  });

  it("flat tool routes are one level below their section", () => {
    for (const tool of ["report", "calculator", "year", "vault", "payouts", "platforms", "work"]) {
      expect(viewDirection("/pt/app/finance", `/pt/app/${tool}`)).toBe("fwd");
      expect(viewDirection(`/pt/app/${tool}`, "/pt/app/finance")).toBe("back");
      expect(viewDirection("/pt/app/jobs", `/pt/app/${tool}`)).toBe("none");
      expect(viewDirection("/pt/app", `/pt/app/${tool}`)).toBe("none");
    }
    expect(viewDirection("/pt/app/report", "/pt/app/year")).toBe("none"); // tool to tool: siblings
    expect(viewDirection("/pt/app/jobs", "/pt/app/matches?x=1")).toBe("fwd");
    expect(viewDirection("/pt/app/applications", "/pt/app/interview/abc")).toBe("fwd");
    expect(viewDirection("/pt/app/interview/abc", "/pt/app/interview")).toBe("back");
    expect(viewDirection("/pt/app/profile", "/pt/app/cv")).toBe("fwd");
    expect(viewDirection("/pt/app", "/pt/app/progress")).toBe("fwd"); // Progresso is reached from Hoje
  });

  it("reads paths as a logical tree", () => {
    expect(logicalPath("/pt/app")).toEqual(["today"]);
    expect(logicalPath("/pt/app/report?tab=x#y")).toEqual(["finance", "report"]);
    expect(logicalPath("/pt/app/help/new")).toEqual(["help", "new"]);
    expect(VIEW_PARENT.payouts).toBe("finance");
    expect(VIEW_PARENT.progress).toBe("today");
  });
});
